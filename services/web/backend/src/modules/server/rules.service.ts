import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { isDeepStrictEqual } from 'node:util';
import { PrismaService } from '../../prisma/prisma.service';
import type { ManagedServer } from '../discord/discord.service';
import { ChannelType } from './channel-type';
import type { UpdateRulesDto } from './dto/update-rules.dto';
import { findAllowedActions } from './permissions';
import { DEFAULT_RULES, findStepsError, type Step } from './rules';

@Injectable()
export class RulesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Regras salvas e o que a tela precisa para montar as opções. */
  async find({ id, permissions }: ManagedServer) {
    const server = await this.prisma.server.findUnique({
      where: { discordServerId: id },
      include: {
        moderationRules: {
          omit: { serverId: true, countSince: true, updatedAt: true },
        },
        channels: {
          where: { type: ChannelType.TEXT },
          select: { discordChannelId: true },
        },
      },
    });
    const rules = server?.moderationRules ?? DEFAULT_RULES;
    // O canal dos avisos pode ter sido apagado no Discord depois de salvo.
    const hasLogChannel = server?.channels.some(
      ({ discordChannelId }) => discordChannelId === rules.logChannelId,
    );

    return {
      rules: {
        ...rules,
        logChannelId: hasLogChannel ? rules.logChannelId : null,
      },
      roles: server?.roles ?? [],
      allowedActions: findAllowedActions(permissions),
      // Nulo enquanto o bot não informou as permissões que tem.
      botActions: server?.botPermissions
        ? findAllowedActions(server.botPermissions)
        : null,
    };
  }

  async update(managed: ManagedServer, dto: UpdateRulesDto) {
    const steps: Step[] = dto.steps.map(({ action, durationSeconds }) => ({
      action,
      durationSeconds: durationSeconds ?? null,
    }));
    this.assertValid(dto, steps);

    const server = await this.prisma.server.upsert({
      where: { discordServerId: managed.id },
      update: {},
      create: { discordServerId: managed.id, name: managed.name },
      include: { moderationRules: true },
    });
    const saved = server.moderationRules;
    // Fora do modo de punir a escada fica só guardada.
    if (dto.mode === 'PUNISH') this.assertAllowed(managed, steps, saved);

    if (dto.logChannelId) {
      const channel = await this.prisma.serverChannel.findFirst({
        where: {
          serverId: server.id,
          discordChannelId: dto.logChannelId,
          type: ChannelType.TEXT,
        },
      });
      if (!channel) {
        throw new BadRequestException(
          'Selecione um canal de texto válido para os avisos.',
        );
      }
    }

    const data = {
      ...dto,
      steps: steps as object[],
      // Quem acumulou avisos não cai direto na punição mais pesada.
      ...(saved?.mode !== dto.mode && { countSince: new Date() }),
    };
    await this.prisma.moderationRules.upsert({
      where: { serverId: server.id },
      update: data,
      create: { serverId: server.id, ...data },
    });
    return this.find(managed);
  }

  private assertValid(dto: UpdateRulesDto, steps: Step[]) {
    const stepsError = findStepsError(steps);
    if (stepsError) throw new BadRequestException(stepsError);
    if (dto.mode === 'LOG') return;

    if (dto.mode === 'PUNISH' && steps.length === 0) {
      throw new BadRequestException('Adicione pelo menos uma etapa.');
    }
    if (dto.categories.length === 0) {
      throw new BadRequestException('Escolha pelo menos um tipo de fala.');
    }
    const alerts =
      dto.mode === 'ALERT' || steps.some(({ action }) => action === 'ALERT');
    if (alerts && !dto.notifyInCall && !dto.notifyInDm) {
      throw new BadRequestException(
        'Para alertar, escolha onde a pessoa recebe o aviso.',
      );
    }
  }

  /** O bot não pode virar atalho para um poder que a pessoa não tem no Discord. */
  private assertAllowed(
    { permissions }: ManagedServer,
    steps: Step[],
    saved: { mode: string; steps: unknown } | null,
  ) {
    const isUnchanged =
      saved?.mode === 'PUNISH' && isDeepStrictEqual(saved.steps, steps);
    const allowed = findAllowedActions(permissions);

    if (!isUnchanged && steps.some(({ action }) => !allowed.includes(action))) {
      throw new ForbiddenException(
        'Você não tem no Discord a permissão exigida por uma das etapas.',
      );
    }
  }
}
