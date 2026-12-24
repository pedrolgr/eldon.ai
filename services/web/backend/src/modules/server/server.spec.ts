import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../../prisma/prisma.service';
import { ModerationService } from './moderation.service';
import { ServerController } from './server.controller';
import { ServerService } from './server.service';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

const llmAnswer = (decision: object) =>
  json({ choices: [{ message: { content: JSON.stringify(decision) } }] });

describe('Server API', () => {
  let app: INestApplication<App>;
  let fetchMock: jest.SpyInstance;
  const prisma = {
    server: { findMany: jest.fn(), upsert: jest.fn() },
    serverChannel: { findFirst: jest.fn() },
    flaggedMessage: { create: jest.fn(), findFirst: jest.fn() },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    fetchMock = jest.spyOn(global, 'fetch');

    const module = await Test.createTestingModule({
      controllers: [ServerController],
      providers: [
        ServerService,
        ModerationService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });

  afterEach(async () => {
    fetchMock.mockRestore();
    await app.close();
  });

  const sendAudio = () =>
    request(app.getHttpServer())
      .post('/server/audio/orchestrate')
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
      request(app.getHttpServer()).post('/server/audio/orchestrate');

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

  it('busca somente os servidores enviados pelo front-end', async () => {
    prisma.server.findMany.mockResolvedValue([]);
    const search = (body: object) =>
      request(app.getHttpServer()).post('/server/search').send(body);

    await search(['s1', 's2']).expect(201);
    await search([]).expect(201);
    await search({ ids: 1 }).expect(400);

    expect(prisma.server.findMany).toHaveBeenNthCalledWith(1, {
      where: { discordServerId: { in: ['s1', 's2'] } },
    });
  });

  it.each([
    ['OggS....', 'audio/ogg'],
    ['ID3.....', 'audio/mpeg'],
  ])('serve o áudio %s como %s', async (content, type) => {
    prisma.flaggedMessage.findFirst.mockResolvedValue({
      audio: new Uint8Array(Buffer.from(content)),
    });

    await request(app.getHttpServer())
      .get('/server/s1/flagged-messages/m1/audio')
      .expect(200)
      .expect('Content-Type', type);
  });

  it('serve só o trecho do áudio pedido em Range', async () => {
    prisma.flaggedMessage.findFirst.mockResolvedValue({
      audio: new Uint8Array(Buffer.from('OggS123456')),
    });

    const res = await request(app.getHttpServer())
      .get('/server/s1/flagged-messages/m1/audio')
      .set('Range', 'bytes=4-6')
      .expect(206)
      .expect('Content-Range', 'bytes 4-6/10')
      .expect('Content-Type', 'audio/ogg');
    expect(Buffer.from(res.body as Uint8Array).toString()).toBe('123');
  });

  it('rejeita canal que não pertence ao servidor', async () => {
    prisma.serverChannel.findFirst.mockResolvedValue(null);

    await request(app.getHttpServer())
      .patch('/server/s1/settings')
      .send({ name: 'Meu servidor', discordChannelId: 'x' })
      .expect(400);
    expect(prisma.server.upsert).not.toHaveBeenCalled();
  });
});
