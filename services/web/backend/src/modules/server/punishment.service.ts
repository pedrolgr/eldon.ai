import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma, PunishmentAction, PunishmentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { ManagedServer } from '../discord/discord.service';
import { BotLink, type PunishmentCommand } from './bot-link.service';
import type { OrchestrateAudioDto } from './dto/orchestrate-audio.dto';
import type { ReportPunishmentDto } from './dto/report-punishment.dto';
import type { ModerationDecision } from './moderation.service';
import { findAllowedActions } from './permissions';
import { DEFAULT_RULES, findDurationError, pickStep, type Step } from './rules';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Uma discussão vira vários áudios seguidos; dentro deste tempo vale uma ocorrência. */
const SAME_OFFENSE_MS = 30_000;
/** Punição que esperou mais que isso com o bot desligado não faz mais sentido. */
const STALE_MS = 5 * 60 * 1000;

const REVERTIBLE: PunishmentAction[] = [
  'VOICE_MUTE',
  'TIMEOUT',
  'TEMP_BAN',
  'BAN',
];
/** O castigo o próprio Discord encerra; estas duas dependem do bot. */
const LIFTED_BY_BOT: PunishmentAction[] = ['VOICE_MUTE', 'TEMP_BAN'];
/** Uma punição nova encerra a anterior do mesmo tipo. */
const REPLACES: Partial<Record<PunishmentAction, PunishmentAction[]>> = {
  VOICE_MUTE: ['VOICE_MUTE'],
  TIMEOUT: ['TIMEOUT'],
  TEMP_BAN: ['TEMP_BAN', 'BAN'],
  BAN: ['TEMP_BAN', 'BAN'],
};

const WITH_CONTEXT = {
  flaggedMessage: {
    omit: { audio: true },
    include: { server: { include: { moderationRules: true } } },
  },
} satisfies Prisma.PunishmentInclude;

type PunishmentWithContext = Prisma.PunishmentGetPayload<{
  include: typeof WITH_CONTEXT;
}>;

function toCommand(punishment: PunishmentWithContext): PunishmentCommand {
  const { server, ...message } = punishment.flaggedMessage;
  const rules = server.moderationRules ?? DEFAULT_RULES;
  const steps = rules.steps as unknown as Step[];
  const climbs =
    punishment.automatic && rules.mode === 'PUNISH' && steps.length > 0;

  return {
    id: punishment.id,
    status: punishment.status,
    action: punishment.action,
    durationSeconds: punishment.durationSeconds,
    expiresAt: punishment.expiresAt,
    automatic: punishment.automatic,
    discordServerId: server.discordServerId,
    discordUserId: message.discordUserId,
    discordUsername: message.discordUsername,
    discordChannelId: message.discordChannelId,
    originalText: message.originalText,
    reason: message.reason,
    offenseNumber: message.offenseNumber,
    nextStep:
      climbs && message.offenseNumber
        ? pickStep(steps, message.offenseNumber + 1)
        : null,
    notifyInCall: rules.notifyInCall,
    notifyInDm: rules.notifyInDm,
    logChannelId: rules.logChannelId,
  };
}

@Injectable()
export class PunishmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bot: BotLink,
  ) {}

  /** Registra a fala imprópria e, se as regras mandarem, já pune. */
  async recordOffense(
    { discordServerId, roleIds, isProtected, ...message }: OrchestrateAudioDto,
    { category, reason }: ModerationDecision,
    originalText: string,
    audio: Buffer,
  ) {
    const punishment = await this.prisma.$transaction(async (tx) => {
      const { id: serverId, moderationRules: rules } = await tx.server.upsert({
        where: { discordServerId },
        update: {},
        create: {
          discordServerId,
          name: `Servidor ${discordServerId}`,
          botActive: true,
        },
        include: { moderationRules: true },
      });

      const { discordUserId } = message;
      const counts =
        rules &&
        rules.mode !== 'LOG' &&
        category &&
        rules.categories.includes(category) &&
        !isProtected &&
        !roleIds.some((id) => rules.exemptRoleIds.includes(id));

      const offenseNumber = counts
        ? await this.nextOffenseNumber(tx, serverId, discordUserId, rules)
        : null;

      const { id: flaggedMessageId } = await tx.flaggedMessage.create({
        data: {
          ...message,
          serverId,
          originalText,
          reason,
          category,
          offenseNumber,
          audio: new Uint8Array(audio),
        },
        select: { id: true },
      });
      if (!counts || !offenseNumber) return null;

      const steps = rules.steps as unknown as Step[];
      let step: Step = { action: 'ALERT', durationSeconds: null };
      if (rules.mode === 'PUNISH') {
        step = pickStep(steps, offenseNumber);
        // A contagem pode ter zerado desde a última expulsão.
        if (
          step.action === 'KICK' &&
          (await this.wasJustKicked(tx, serverId, discordUserId))
        ) {
          step = pickStep(steps, offenseNumber + 1);
        }
      }

      return tx.punishment.create({
        data: { flaggedMessageId, automatic: true, ...step },
        include: WITH_CONTEXT,
      });
    });

    if (punishment) this.bot.send(toCommand(punishment));
  }

  /** Punição escolhida por uma pessoa na tela de registros. */
  async punish(server: ManagedServer, flaggedMessageId: string, step: Step) {
    this.assertAllowed(server, step.action);
    const durationError = findDurationError(step);
    if (durationError) throw new BadRequestException(durationError);

    const message = await this.prisma.flaggedMessage.findFirst({
      where: {
        id: flaggedMessageId,
        server: { discordServerId: server.id },
      },
      select: { serverId: true, discordUserId: true },
    });
    if (!message) throw new NotFoundException('Registro não encontrado.');

    if (
      step.action === 'KICK' &&
      (await this.wasJustKicked(
        this.prisma,
        message.serverId,
        message.discordUserId,
      ))
    ) {
      throw new ConflictException(
        'A última punição desta pessoa já foi uma expulsão. Escolha outra, como expulsar por um tempo.',
      );
    }
    if (!this.bot.isConnected) {
      throw new ServiceUnavailableException(
        'O Eldon está desligado. Ligue o bot e tente de novo.',
      );
    }

    const punishment = await this.prisma.punishment.create({
      data: { flaggedMessageId, automatic: false, ...step },
      include: WITH_CONTEXT,
    });
    await this.bot.sendAndWait(toCommand(punishment));
    return this.findOne(punishment.id);
  }

  async undo(server: ManagedServer, id: string) {
    const punishment = await this.prisma.punishment.findFirst({
      where: {
        id,
        flaggedMessage: { server: { discordServerId: server.id } },
      },
    });
    if (!punishment) throw new NotFoundException('Punição não encontrada.');
    this.assertAllowed(server, punishment.action);

    // Condição no próprio update: dois cliques não desfazem duas vezes.
    const { count } = await this.prisma.punishment.updateMany({
      where: { id, ...this.activeFilter() },
      data: { status: 'REVERTING', failure: null },
    });
    if (count === 0) {
      throw new ConflictException('Esta punição não está mais valendo.');
    }

    const command = toCommand(
      await this.prisma.punishment.findUniqueOrThrow({
        where: { id },
        include: WITH_CONTEXT,
      }),
    );
    // Com o bot desligado, ele desfaz assim que voltar.
    if (this.bot.isConnected) await this.bot.sendAndWait(command);
    return this.findOne(id);
  }

  /** "Foi engano": tira da contagem e desfaz o que ainda estiver valendo. */
  async setFalsePositive(
    server: ManagedServer,
    flaggedMessageId: string,
    falsePositive: boolean,
  ) {
    const { count } = await this.prisma.flaggedMessage.updateMany({
      where: {
        id: flaggedMessageId,
        server: { discordServerId: server.id },
      },
      data: { falsePositive, reviewed: true, reviewedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('Registro não encontrado.');

    if (falsePositive) {
      const active = await this.prisma.punishment.findMany({
        where: { flaggedMessageId, ...this.activeFilter() },
        select: { id: true, action: true },
      });
      const allowed = findAllowedActions(server.permissions);
      await Promise.all(
        active
          .filter(({ action }) => allowed.includes(action))
          .map(({ id }) => this.undo(server, id)),
      );
    }

    return this.prisma.flaggedMessage.findUniqueOrThrow({
      where: { id: flaggedMessageId },
      omit: { audio: true, serverId: true, reviewedById: true },
      include: { punishments: { orderBy: { createdAt: 'asc' } } },
    });
  }

  /** O bot conta o que aconteceu com a punição. */
  async report(id: string, { status, failure, at }: ReportPunishmentDto) {
    const punishment = await this.prisma.punishment.findUnique({
      where: { id },
      include: {
        flaggedMessage: { select: { serverId: true, discordUserId: true } },
      },
    });
    if (!punishment) throw new NotFoundException('Punição não encontrada.');

    const { action, durationSeconds, flaggedMessage } = punishment;
    const wasApplied = status === 'APPLIED' && !punishment.appliedAt;
    const hasEnded = status === 'REVERTED' || status === 'EXPIRED';

    await this.prisma.punishment.update({
      where: { id },
      data: {
        status,
        failure: failure ?? null,
        ...(wasApplied && {
          appliedAt: at,
          expiresAt: durationSeconds
            ? new Date(at.getTime() + durationSeconds * 1000)
            : null,
        }),
        ...(hasEnded && { endedAt: at }),
      },
    });
    if (wasApplied) {
      await this.prisma.punishment.updateMany({
        where: {
          id: { not: id },
          status: { in: ['APPLIED', 'REVERTING'] },
          action: { in: REPLACES[action] ?? [] },
          flaggedMessage,
        },
        data: { status: 'EXPIRED', endedAt: at },
      });
    }

    this.bot.answered(id);
  }

  /** Conexão do bot: primeiro o que ficou aberto, depois cada punição nova. */
  connectBot() {
    return this.bot.connect(async () => {
      await this.prisma.punishment.updateMany({
        where: {
          status: 'PENDING',
          createdAt: { lt: new Date(Date.now() - STALE_MS) },
        },
        data: { status: 'FAILED', failure: 'BOT_OFFLINE' },
      });
      const open = await this.prisma.punishment.findMany({
        where: {
          OR: [
            { status: { in: ['PENDING', 'REVERTING'] } },
            { status: 'APPLIED', action: { in: LIFTED_BY_BOT } },
          ],
        },
        orderBy: { createdAt: 'asc' },
        include: WITH_CONTEXT,
      });
      return open.map(toCommand);
    });
  }

  private activeFilter() {
    return {
      status: PunishmentStatus.APPLIED,
      action: { in: REVERTIBLE },
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    } satisfies Prisma.PunishmentWhereInput;
  }

  private findOne(id: string) {
    return this.prisma.punishment.findUniqueOrThrow({ where: { id } });
  }

  /** Ninguém pune pelo painel com um poder que não tem no Discord. */
  private assertAllowed(server: ManagedServer, action: PunishmentAction) {
    if (!findAllowedActions(server.permissions).includes(action)) {
      throw new ForbiddenException(
        'Você não tem permissão no Discord para esta punição.',
      );
    }
  }

  /** Número desta ocorrência, ou nulo quando ela é continuação da anterior. */
  private async nextOffenseNumber(
    tx: Prisma.TransactionClient,
    serverId: string,
    discordUserId: string,
    {
      countSince,
      resetAfterDays,
    }: { countSince: Date; resetAfterDays: number | null },
  ) {
    // Duas falas processadas juntas não podem receber o mesmo número.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${serverId + discordUserId}))`;

    const now = Date.now();
    const windowStart = resetAfterDays ? now - resetAfterDays * DAY_MS : 0;
    const offenses = await tx.flaggedMessage.findMany({
      where: {
        serverId,
        discordUserId,
        falsePositive: false,
        offenseNumber: { not: null },
        createdAt: {
          gte: new Date(Math.max(countSince.getTime(), windowStart)),
        },
      },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });

    const isSameOffense =
      offenses.length > 0 &&
      now - offenses[0].createdAt.getTime() < SAME_OFFENSE_MS;
    return isSameOffense ? null : offenses.length + 1;
  }

  private async wasJustKicked(
    tx: Prisma.TransactionClient,
    serverId: string,
    discordUserId: string,
  ) {
    const last = await tx.punishment.findFirst({
      where: {
        status: { not: 'FAILED' },
        flaggedMessage: { serverId, discordUserId },
      },
      orderBy: { createdAt: 'desc' },
      select: { action: true },
    });
    return last?.action === 'KICK';
  }
}
