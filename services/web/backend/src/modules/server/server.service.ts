import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { ManagedServer } from '../discord/discord.service';
import { CreateServerDto } from './dto/create-server.dto';
import { OrchestrateAudioDto } from './dto/orchestrate-audio.dto';
import { SyncServerChannelsDto } from './dto/sync-server-channels.dto';
import { UpdateServerSettingsDto } from './dto/update-server-settings.dto';
import { ModerationService } from './moderation.service';

@Injectable()
export class ServerService {
  private readonly logger = new Logger(ServerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly moderation: ModerationService,
  ) {}

  create({ discordServerId, name, botAddedAt }: CreateServerDto) {
    const data = { name, botAddedAt, botActive: true };

    return this.prisma.server.upsert({
      where: { discordServerId },
      update: data,
      create: { discordServerId, ...data },
    });
  }

  async withBotStatus(servers: ManagedServer[]) {
    const activeIds = new Set(await this.findActiveIds());
    return servers.map((server) => ({
      ...server,
      isBotActive: activeIds.has(server.id),
    }));
  }

  async findActiveIds(): Promise<string[]> {
    const servers = await this.prisma.server.findMany({
      where: { botActive: true },
      select: { discordServerId: true },
    });
    return servers.map((server) => server.discordServerId);
  }

  bulkDeactivate(discordServerIds: string[]) {
    return this.prisma.server.updateMany({
      where: { discordServerId: { in: discordServerIds } },
      data: { botActive: false },
    });
  }

  async syncChannels({
    discordServerId,
    name,
    channels,
  }: SyncServerChannelsDto) {
    const { id: serverId } = await this.prisma.server.upsert({
      where: { discordServerId },
      update: { name, botActive: true },
      create: { discordServerId, name, botActive: true },
    });

    await this.prisma.$transaction([
      this.prisma.serverChannel.deleteMany({ where: { serverId } }),
      this.prisma.serverChannel.createMany({
        data: channels.map(({ id, ...channel }) => ({
          serverId,
          discordChannelId: id,
          ...channel,
        })),
        skipDuplicates: true,
      }),
    ]);

    return { ok: true, total: channels.length };
  }

  async orchestrateAudio(
    dto: OrchestrateAudioDto,
    audio: Buffer,
    filename: string,
  ) {
    const startedAt = performance.now();
    const transcription = await this.moderation.transcribe(audio, filename);
    const transcribedAt = performance.now();
    const decision = await this.moderation.classify(transcription);

    this.logger.log(
      `Whisper ${Math.round(transcribedAt - startedAt)}ms, ` +
        `LLM ${Math.round(performance.now() - transcribedAt)}ms`,
    );

    // O banco só é acessado quando há algo a registrar.
    if (decision.isInappropriate) {
      const { discordServerId, ...message } = dto;

      await this.prisma.flaggedMessage.create({
        data: {
          ...message,
          originalText: transcription,
          reason: decision.reason,
          audio: new Uint8Array(audio),
          server: {
            connectOrCreate: {
              where: { discordServerId },
              create: {
                discordServerId,
                name: `Servidor ${discordServerId}`,
                botActive: true,
              },
            },
          },
        },
        select: { id: true },
      });
    }

    return { transcription, ...decision };
  }

  async findChannels(discordServerId: string) {
    const channels = await this.prisma.serverChannel.findMany({
      where: { server: { discordServerId } },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
    });

    return channels.map(
      ({ discordChannelId, name, type, position, parentId }) => ({
        id: discordChannelId,
        name,
        type,
        position,
        parentId,
      }),
    );
  }

  findFlaggedMessages(discordServerId: string) {
    return this.prisma.flaggedMessage.findMany({
      where: { server: { discordServerId } },
      orderBy: { createdAt: 'desc' },
      omit: { audio: true, serverId: true, reviewedById: true },
    });
  }

  async findFlaggedMessageAudio(
    discordServerId: string,
    id: string,
  ): Promise<Buffer> {
    const message = await this.prisma.flaggedMessage.findFirst({
      where: { id, server: { discordServerId } },
      select: { audio: true },
    });

    if (!message) {
      throw new NotFoundException(
        'Áudio da mensagem sinalizada não encontrado.',
      );
    }

    return Buffer.from(message.audio);
  }

  findOne(discordServerId: string) {
    return this.prisma.server.findUnique({ where: { discordServerId } });
  }

  async updateSettings(discordServerId: string, dto: UpdateServerSettingsDto) {
    const name = dto.name?.trim() || undefined;
    const discordChannelId = dto.discordChannelId?.trim() || null;
    let discordChannelName: string | null = null;

    if (discordChannelId) {
      const channel = await this.prisma.serverChannel.findFirst({
        where: { discordChannelId, server: { discordServerId } },
      });

      if (!channel) {
        throw new BadRequestException(
          'Selecione um canal de voz válido para este servidor.',
        );
      }

      discordChannelName = channel.name;
    }

    return this.prisma.server.upsert({
      where: { discordServerId },
      update: { name, discordChannelId, discordChannelName },
      create: {
        discordServerId,
        name: name ?? `Servidor ${discordServerId}`,
        discordChannelId,
        discordChannelName,
      },
    });
  }
}
