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
import { BotController } from './bot.controller';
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
    server: { findMany: jest.fn(), upsert: jest.fn() },
    serverChannel: { findFirst: jest.fn() },
    flaggedMessage: { create: jest.fn(), findFirst: jest.fn() },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    fetchMock = jest.spyOn(global, 'fetch');
    process.env.JWT_SECRET = 'segredo';
    process.env.BOT_API_KEY = 'chave-do-bot';
    process.env.CLIENT_ID = '42';
    process.env.API_URL = 'http://localhost:3000';
    process.env.FRONTEND_URL = 'http://localhost:5173';

    const module = await Test.createTestingModule({
      imports: [AuthModule, DiscordModule],
      controllers: [BotController, ServerController],
      providers: [
        ServerService,
        ModerationService,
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
      .mockResolvedValueOnce(
        llmAnswer({ isInappropriate: false, reason: null }),
      );

    const response = await sendAudio();

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      transcription: 'Bom dia',
      isInappropriate: false,
      reason: null,
    });
    expect(prisma.flaggedMessage.create).not.toHaveBeenCalled();
    expect(prisma.server.upsert).not.toHaveBeenCalled();
  });

  it('salva a fala imprópria com áudio e motivo', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ text: 'frase imprópria' }))
      .mockResolvedValueOnce(
        llmAnswer({ isInappropriate: true, reason: 'ofensa' }),
      );

    const response = await sendAudio();

    expect(response.body).toMatchObject({
      isInappropriate: true,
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
    });
    expect(Buffer.from(data.audio as Uint8Array).toString()).toBe('OggS-audio');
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
      'https://discord.com/oauth2/authorize?client_id=42&scope=bot&permissions=1117184&guild_id=s1',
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
});
