import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../../prisma/prisma.service';
import { ModerationService } from './moderation.service';
import { DiscordModule } from '../discord/discord.module';
import { AuthModule } from '../auth/auth.module';
import { JWTService } from '../auth/jwt.service';
import { BotLink } from './bot-link.service';
import { BotController } from './bot.controller';
import { PunishmentService } from './punishment.service';
import { RulesService } from './rules.service';
import { ServerController } from './server.controller';
import { ServerService } from './server.service';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

const llmAnswer = (decision: object) =>
  json({ choices: [{ message: { content: JSON.stringify(decision) } }] });

describe('Server API', () => {
  let app: INestApplication<App>;
  let fetchMock: jest.SpyInstance;
  let session: string;
  const prisma = {
    server: { findMany: jest.fn(), findUnique: jest.fn(), upsert: jest.fn() },
    serverChannel: { findFirst: jest.fn() },
    flaggedMessage: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    moderationRules: { upsert: jest.fn() },
    punishment: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
    $executeRaw: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    fetchMock = jest.spyOn(global, 'fetch');
    prisma.$transaction.mockImplementation((task: (tx: unknown) => unknown) =>
      task(prisma),
    );
    prisma.server.upsert.mockResolvedValue({
      id: 'db1',
      moderationRules: null,
    });
    prisma.flaggedMessage.create.mockResolvedValue({ id: 'm1' });
    process.env.JWT_SECRET = 'segredo';
    process.env.BOT_API_KEY = 'chave-do-bot';
    process.env.CLIENT_ID = '42';
    process.env.VOICE_LANGUAGE = 'pt';
    process.env.API_URL = 'http://localhost:3000';
    process.env.FRONTEND_URL = 'http://localhost:5173';

    const module = await Test.createTestingModule({
      imports: [AuthModule, DiscordModule],
      controllers: [BotController, ServerController],
      providers: [
        ServerService,
        ModerationService,
        RulesService,
        PunishmentService,
        BotLink,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    session = `jwt_token=${module.get(JWTService, { strict: false }).sign('token-discord', 60)}`;
    app = module.createNestApplication({ logger: false });
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });

  afterEach(async () => {
    fetchMock.mockRestore();
    await app.close();
  });

  // A pessoa logada é dona de s1, gerencia s2 e só participa de s3.
  const mockGuilds = () =>
    fetchMock.mockResolvedValueOnce(
      json([
        { id: 's1', name: 'Um', icon: null, owner: true, permissions: '0' },
        { id: 's2', name: 'Dois', icon: 'i', owner: false, permissions: '32' },
        { id: 's3', name: 'Três', icon: null, owner: false, permissions: '1' },
      ]),
    );

  const asBot = { Authorization: 'Bearer chave-do-bot' };

  const sendAudio = () =>
    request(app.getHttpServer())
      .post('/bot/audio')
      .set(asBot)
      .field({
        discordServerId: 's1',
        discordChannelId: 'c1',
        discordUserId: 'u1',
        discordUsername: 'Ana',
      })
      .attach('audio', Buffer.from('OggS-audio'), 'audio.ogg');

  it('não toca no banco quando a fala é adequada', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ text: ' Bom dia ' }))
      .mockResolvedValueOnce(llmAnswer({ category: 'NONE', reason: null }));

    const response = await sendAudio();

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      transcription: 'Bom dia',
      category: null,
      reason: null,
    });
    expect(prisma.flaggedMessage.create).not.toHaveBeenCalled();
    expect(prisma.server.upsert).not.toHaveBeenCalled();
  });

  it('salva a fala imprópria com áudio e motivo', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ text: 'frase imprópria' }))
      .mockResolvedValueOnce(
        llmAnswer({ category: 'INSULT', reason: 'ofensa' }),
      );

    const response = await sendAudio();

    expect(response.body).toMatchObject({
      category: 'INSULT',
      reason: 'ofensa',
    });
    const [[{ data }]] = prisma.flaggedMessage.create.mock.calls as [
      [{ data: Record<string, unknown> }],
    ];
    expect(data).toMatchObject({
      discordUserId: 'u1',
      discordUsername: 'Ana',
      originalText: 'frase imprópria',
      reason: 'ofensa',
      category: 'INSULT',
      offenseNumber: null,
    });
    expect(Buffer.from(data.audio as Uint8Array).toString()).toBe('OggS-audio');
    // Sem regras configuradas o Eldon só registra.
    expect(prisma.punishment.create).not.toHaveBeenCalled();
  });

  it.each([
    ['pt', 'pt'],
    ['en', 'en'],
    ['auto', null],
  ])('com VOICE_LANGUAGE=%s envia o idioma %s', async (setting, language) => {
    process.env.VOICE_LANGUAGE = setting;
    fetchMock.mockResolvedValueOnce(json({ text: '' }));

    await sendAudio().expect(201);

    const [[, { body }]] = fetchMock.mock.calls as [
      [string, { body: FormData }],
    ];
    expect(body.get('language')).toBe(language);
  });

  it.each([
    ['Portuguese', 'em português'],
    ['English', 'in English'],
  ])('avalia fala em %s com o prompt do idioma', async (language, prompt) => {
    fetchMock
      .mockResolvedValueOnce(json({ text: 'fala', language }))
      .mockResolvedValueOnce(llmAnswer({ category: 'NONE', reason: null }));

    await sendAudio().expect(201);

    const [, [, { body }]] = fetchMock.mock.calls as [
      unknown,
      [string, { body: string }],
    ];
    expect(body).toContain(prompt);
  });

  it('não chama a LLM quando a transcrição é vazia', async () => {
    fetchMock.mockResolvedValueOnce(json({ text: '' }));

    await sendAudio().expect(201);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('responde 502 quando a Groq falha', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: 'rate limit' }, 429));

    await sendAudio().expect(502);
  });

  it('rejeita envio sem áudio ou sem identificação', async () => {
    const post = () =>
      request(app.getHttpServer()).post('/bot/audio').set(asBot);

    await post().field('discordServerId', 's1').expect(400);
    await post()
      .field({
        discordServerId: 's1',
        discordChannelId: 'c1',
        discordUserId: 'u1',
        discordUsername: 'Ana',
      })
      .expect(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('exige a chave do bot nas rotas do bot', async () => {
    const active = () =>
      request(app.getHttpServer()).get('/bot/servers/active');

    await active().expect(401);
    await active().set('Authorization', 'Bearer chave-errada').expect(401);
    await active().set('Cookie', session).expect(401);

    delete process.env.BOT_API_KEY;
    await active().set('Authorization', 'Bearer undefined').expect(401);
    expect(prisma.server.findMany).not.toHaveBeenCalled();
  });

  it.each([
    '/server',
    '/server/s1',
    '/server/s1/channels',
    '/server/s1/flagged-messages',
    '/server/s1/flagged-messages/m1/audio',
  ])('exige login em %s', async (path) => {
    await request(app.getHttpServer()).get(path).expect(401);
    await request(app.getHttpServer()).get(path).set(asBot).expect(401);
    await request(app.getHttpServer())
      .get(path)
      .set('Cookie', 'jwt_token=falso')
      .expect(401);
  });

  it('nega servidores que a pessoa não gerencia', async () => {
    mockGuilds();
    const http = request(app.getHttpServer());

    await http
      .get('/server/s3/flagged-messages')
      .set('Cookie', session)
      .expect(403);
    await http.get('/server/outro/channels').set('Cookie', session).expect(403);
    await http
      .patch('/server/s3/settings')
      .set('Cookie', session)
      .send({ discordChannelId: null })
      .expect(403);
    expect(prisma.server.upsert).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('lista os servidores gerenciados e se o bot está ativo', async () => {
    mockGuilds();
    prisma.server.findMany.mockResolvedValue([{ discordServerId: 's2' }]);

    const response = await request(app.getHttpServer())
      .get('/server')
      .set('Cookie', session)
      .expect(200);

    expect(response.body).toMatchObject([
      { id: 's1', isBotActive: false },
      { id: 's2', isBotActive: true },
    ]);
  });

  it('só conclui o login com o state criado neste navegador', async () => {
    const http = request(app.getHttpServer());
    const login = await http.get('/auth/discord/login').expect(302);
    const [cookie] = login.headers['set-cookie'][0].split(';');
    const state = new URL(login.headers.location).searchParams.get('state');
    const finish = (query: string) =>
      http.get(`/auth/discord/redirect?code=c&state=${query}`);

    const forged = await finish('outro').set('Cookie', cookie).expect(302);
    expect(String(forged.headers['set-cookie'])).not.toContain('jwt_token');
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce(
      json({ access_token: 'a', expires_in: 60 }),
    );
    const valid = await finish(state!).set('Cookie', cookie).expect(302);
    expect(String(valid.headers['set-cookie'])).toMatch(/jwt_token=.+HttpOnly/);
    expect(valid.headers.location).toBe('http://localhost:5173/dashboard');
  });

  it('monta o convite do bot com o CLIENT_ID da instalação', async () => {
    const { headers } = await request(app.getHttpServer())
      .get('/discord/invite?serverId=s1')
      .expect(302);

    expect(headers.location).toBe(
      'https://discord.com/oauth2/authorize?client_id=42&scope=bot+applications.commands&permissions=1099533716486&guild_id=s1',
    );
  });

  it.each([
    ['OggS....', 'audio/ogg'],
    ['ID3.....', 'audio/mpeg'],
  ])('serve o áudio %s como %s', async (content, type) => {
    mockGuilds();
    prisma.flaggedMessage.findFirst.mockResolvedValue({
      audio: new Uint8Array(Buffer.from(content)),
    });

    await request(app.getHttpServer())
      .get('/server/s1/flagged-messages/m1/audio')
      .set('Cookie', session)
      .expect(200)
      .expect('Content-Type', type);
  });

  it('serve só o trecho do áudio pedido em Range', async () => {
    mockGuilds();
    prisma.flaggedMessage.findFirst.mockResolvedValue({
      audio: new Uint8Array(Buffer.from('OggS123456')),
    });

    const res = await request(app.getHttpServer())
      .get('/server/s1/flagged-messages/m1/audio')
      .set('Cookie', session)
      .set('Range', 'bytes=4-6')
      .expect(206)
      .expect('Content-Range', 'bytes 4-6/10')
      .expect('Content-Type', 'audio/ogg');
    expect(Buffer.from(res.body as Uint8Array).toString()).toBe('123');
  });

  it('rejeita canal que não pertence ao servidor', async () => {
    mockGuilds();
    prisma.serverChannel.findFirst.mockResolvedValue(null);

    await request(app.getHttpServer())
      .patch('/server/s1/settings')
      .set('Cookie', session)
      .send({ name: 'Meu servidor', discordChannelId: 'x' })
      .expect(400);
    expect(prisma.server.upsert).not.toHaveBeenCalled();
  });

  describe('punições', () => {
    const SECONDS = 1000;
    const RULES = {
      mode: 'PUNISH',
      steps: [
        { action: 'ALERT', durationSeconds: null },
        { action: 'VOICE_MUTE', durationSeconds: 420 },
        { action: 'KICK', durationSeconds: null },
      ],
      categories: ['INSULT'],
      exemptRoleIds: ['r-mod'],
      resetAfterDays: 30,
      countSince: new Date(0),
      notifyInCall: true,
      notifyInDm: false,
      logChannelId: null,
    };
    const withContext = (punishment: object) => ({
      id: 'p1',
      status: 'PENDING',
      durationSeconds: null,
      expiresAt: null,
      ...punishment,
      flaggedMessage: {
        discordUserId: 'u1',
        offenseNumber: 1,
        server: { discordServerId: 's1', moderationRules: RULES },
      },
    });

    /** Ocorrências anteriores da pessoa, em milissegundos atrás. */
    const insult = async (
      agesMs: number[],
      { rules = {}, category = 'INSULT', fields = {} } = {},
    ) => {
      prisma.server.upsert.mockResolvedValue({
        id: 'db1',
        moderationRules: { ...RULES, ...rules },
      });
      prisma.flaggedMessage.findMany.mockResolvedValue(
        agesMs.map((age) => ({ createdAt: new Date(Date.now() - age) })),
      );
      prisma.punishment.create.mockImplementation(
        ({ data }: { data: object }) => withContext(data),
      );
      fetchMock
        .mockResolvedValueOnce(json({ text: 'seu isso e aquilo' }))
        .mockResolvedValueOnce(llmAnswer({ category, reason: 'ofensa' }));

      await sendAudio().field(fields).expect(201);

      const message = prisma.flaggedMessage.create.mock.calls[0] as [
        { data: { offenseNumber: number | null } },
      ];
      const punishment = prisma.punishment.create.mock.calls[0] as
        | [{ data: object }]
        | undefined;
      return {
        offenseNumber: message[0].data.offenseNumber,
        punishment: punishment?.[0].data,
      };
    };

    const connectBot = () => {
      const received: { data: object }[] = [];
      prisma.punishment.findMany.mockResolvedValueOnce([]);
      const subscription = app
        .get(PunishmentService)
        .connectBot()
        .subscribe((event) => received.push(event as { data: object }));
      return { received, disconnect: () => subscription.unsubscribe() };
    };

    it('sobe um degrau a cada ocorrência e avisa o bot na hora', async () => {
      const bot = connectBot();

      const { offenseNumber, punishment } = await insult([60 * SECONDS]);
      bot.disconnect();

      expect(offenseNumber).toBe(2);
      expect(punishment).toEqual({
        flaggedMessageId: 'm1',
        automatic: true,
        action: 'VOICE_MUTE',
        durationSeconds: 420,
      });
      expect(bot.received).toHaveLength(1);
      expect(bot.received[0].data).toMatchObject({
        id: 'p1',
        action: 'VOICE_MUTE',
        durationSeconds: 420,
        discordServerId: 's1',
        discordUserId: 'u1',
      });
    });

    it('conta uma discussão em vários áudios como uma ocorrência', async () => {
      expect(await insult([10 * SECONDS])).toEqual({
        offenseNumber: null,
        punishment: undefined,
      });
    });

    it.each([
      ['a categoria está desligada', { category: 'PROFANITY' }],
      ['a pessoa tem um cargo isento', { fields: { roleIds: 'r1,r-mod' } }],
      ['é dono ou administrador', { fields: { isProtected: 'true' } }],
      ['o modo é só registrar', { rules: { mode: 'LOG' } }],
    ])('registra sem punir quando %s', async (_, options) => {
      const { punishment } = await insult([], options);

      expect(punishment).toBeUndefined();
      expect(prisma.flaggedMessage.create).toHaveBeenCalled();
    });

    it('só alerta no modo de alertar, sem subir a escada', async () => {
      const { punishment } = await insult([60 * SECONDS, 90 * SECONDS], {
        rules: { mode: 'ALERT' },
      });

      expect(punishment).toMatchObject({
        action: 'ALERT',
        durationSeconds: null,
      });
    });

    it('pula a expulsão quando a última punição já foi uma', async () => {
      prisma.punishment.findFirst.mockResolvedValue({ action: 'KICK' });

      const { punishment } = await insult([60 * SECONDS, 90 * SECONDS]);

      expect(punishment).toMatchObject({ action: 'ALERT' });
    });

    const punish = (server: string, body: object) =>
      request(app.getHttpServer())
        .post(`/server/${server}/flagged-messages/m1/punishments`)
        .set('Cookie', session)
        .send(body);

    it('pune pelo painel e devolve o resultado informado pelo bot', async () => {
      mockGuilds();
      prisma.flaggedMessage.findFirst.mockResolvedValue({
        serverId: 'db1',
        discordUserId: 'u1',
      });
      prisma.punishment.create.mockImplementation(
        ({ data }: { data: object }) => withContext(data),
      );
      prisma.punishment.findUnique.mockResolvedValue({
        ...withContext({ action: 'TIMEOUT', durationSeconds: 5400 }),
        appliedAt: null,
      });
      prisma.punishment.findUniqueOrThrow.mockResolvedValue({ id: 'p1' });
      const punishments = app.get(PunishmentService);
      const at = new Date('2026-01-01T12:00:00Z');
      prisma.punishment.findMany.mockResolvedValueOnce([]);
      const bot = punishments.connectBot().subscribe(() => {
        void punishments.report('p1', { status: 'APPLIED', at });
      });

      await punish('s1', { action: 'TIMEOUT', durationSeconds: 5400 })
        .expect(201)
        .expect({ id: 'p1' });
      bot.unsubscribe();

      expect(prisma.punishment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            flaggedMessageId: 'm1',
            automatic: false,
            action: 'TIMEOUT',
            durationSeconds: 5400,
          },
        }),
      );
      expect(prisma.punishment.update).toHaveBeenCalledWith({
        where: { id: 'p1' },
        data: {
          status: 'APPLIED',
          failure: null,
          appliedAt: at,
          expiresAt: new Date('2026-01-01T13:30:00Z'),
        },
      });
    });

    it('recusa punição manual inválida antes de gravar', async () => {
      mockGuilds();
      prisma.flaggedMessage.findFirst.mockResolvedValue({
        serverId: 'db1',
        discordUserId: 'u1',
      });

      // Gerencia s2, mas não tem permissão de expulsar no Discord.
      await punish('s2', { action: 'KICK' }).expect(403);
      await punish('s1', { action: 'VOICE_MUTE' }).expect(400);
      await punish('s1', { action: 'EXPLODE' }).expect(400);
      await punish('s3', { action: 'KICK' }).expect(403);
      // Bot desligado.
      await punish('s1', { action: 'KICK' }).expect(503);
      prisma.punishment.findFirst.mockResolvedValue({ action: 'KICK' });
      await punish('s1', { action: 'KICK' }).expect(409);

      expect(prisma.punishment.create).not.toHaveBeenCalled();
    });

    it('só desfaz o que ainda vale', async () => {
      mockGuilds();
      const undo = () =>
        request(app.getHttpServer())
          .post('/server/s1/punishments/p1/undo')
          .set('Cookie', session);

      prisma.punishment.findFirst.mockResolvedValue(null);
      await undo().expect(404);

      prisma.punishment.findFirst.mockResolvedValue({ action: 'BAN' });
      prisma.punishment.updateMany.mockResolvedValue({ count: 0 });
      await undo().expect(409);

      prisma.punishment.updateMany.mockResolvedValue({ count: 1 });
      prisma.punishment.findUniqueOrThrow.mockResolvedValue(
        withContext({ action: 'BAN', status: 'REVERTING' }),
      );
      await undo().expect(201);
    });

    const saveRules = (server: string, rules: object) =>
      request(app.getHttpServer())
        .put(`/server/${server}/rules`)
        .set('Cookie', session)
        .send({
          ...RULES,
          countSince: undefined,
          steps: [{ action: 'ALERT' }, { action: 'KICK' }],
          ...rules,
        });

    it('salva as regras e reinicia a contagem quando o modo muda', async () => {
      mockGuilds();

      await saveRules('s1', {}).expect(200);

      expect(prisma.moderationRules.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({
            mode: 'PUNISH',
            steps: [
              { action: 'ALERT', durationSeconds: null },
              { action: 'KICK', durationSeconds: null },
            ],
            countSince: expect.any(Date) as Date,
          }) as object,
        }),
      );
    });

    it('recusa regras inválidas ou além do poder de quem configura', async () => {
      mockGuilds();

      await saveRules('s1', { steps: [{ action: 'KICK' }] }).expect(400);
      await saveRules('s1', { steps: [] }).expect(400);
      await saveRules('s1', { categories: [] }).expect(400);
      await saveRules('s1', { categories: ['OUTRA'] }).expect(400);
      await saveRules('s1', { resetAfterDays: 0 }).expect(400);
      await saveRules('s1', { notifyInCall: false }).expect(400);
      await saveRules('s2', {}).expect(403);
      // Canal que não existe no servidor.
      await saveRules('s1', { logChannelId: 'x' }).expect(400);

      expect(prisma.moderationRules.upsert).not.toHaveBeenCalled();
    });

    it('diz o que a pessoa e o bot podem fazer', async () => {
      mockGuilds();
      prisma.server.findUnique.mockResolvedValue({
        roles: [{ id: 'r1', name: 'Moderação' }],
        botPermissions: '2',
        channels: [],
        moderationRules: null,
      });

      const response = await request(app.getHttpServer())
        .get('/server/s2/rules')
        .set('Cookie', session)
        .expect(200);

      expect(response.body).toMatchObject({
        rules: { mode: 'LOG' },
        roles: [{ id: 'r1', name: 'Moderação' }],
        allowedActions: ['ALERT'],
        botActions: ['ALERT', 'KICK'],
      });
    });

    it('esquece o canal de avisos que foi apagado no Discord', async () => {
      mockGuilds();
      const findLogChannel = async (channels: object[]) => {
        prisma.server.findUnique.mockResolvedValue({
          channels,
          moderationRules: { ...RULES, logChannelId: 'c1' },
        });
        const response = await request(app.getHttpServer())
          .get('/server/s1/rules')
          .set('Cookie', session)
          .expect(200);
        return (response.body as { rules: { logChannelId: string | null } })
          .rules.logChannelId;
      };

      expect(await findLogChannel([{ discordChannelId: 'c1' }])).toBe('c1');
      expect(await findLogChannel([])).toBeNull();
    });
  });
});
