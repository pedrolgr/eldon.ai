import {
  ModerationMode,
  OffenseCategory,
  PunishmentAction,
} from '@prisma/client';

export interface Step {
  action: PunishmentAction;
  durationSeconds: number | null;
}

export const MAX_STEPS = 10;

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

/** Ações com prazo e o máximo de cada uma. O castigo do Discord vai até 28 dias. */
const MAX_DURATION: Partial<Record<PunishmentAction, number>> = {
  VOICE_MUTE: 28 * DAY,
  TIMEOUT: 28 * DAY,
  TEMP_BAN: 365 * DAY,
};

export const DEFAULT_RULES = {
  mode: 'LOG' as ModerationMode,
  steps: [
    { action: 'ALERT', durationSeconds: null },
    { action: 'VOICE_MUTE', durationSeconds: 10 * MINUTE },
    { action: 'TIMEOUT', durationSeconds: 60 * MINUTE },
  ] as Step[],
  categories: Object.values(OffenseCategory),
  exemptRoleIds: [] as string[],
  resetAfterDays: 30 as number | null,
  notifyInCall: true,
  notifyInDm: true,
  logChannelId: null as string | null,
};

export function findDurationError({ action, durationSeconds }: Step) {
  const max = MAX_DURATION[action];
  if (!max) {
    return durationSeconds === null ? null : 'Esta punição não tem duração.';
  }
  if (!durationSeconds || durationSeconds < MINUTE || durationSeconds > max) {
    return `A duração deve ficar entre 1 minuto e ${max / DAY} dias.`;
  }
  return null;
}

/** Depois da última etapa ela se repete; se for uma expulsão, a escada recomeça. */
export function pickStep(steps: Step[], offenseNumber: number): Step {
  const last = steps.length - 1;
  const index =
    steps[last].action === 'KICK'
      ? (offenseNumber - 1) % steps.length
      : Math.min(offenseNumber - 1, last);
  return steps[index];
}

export function findStepsError(steps: Step[]): string | null {
  for (const [index, step] of steps.entries()) {
    const durationError = findDurationError(step);
    if (durationError) return durationError;

    const next = steps[index + 1];
    if (next && step.action === 'BAN') {
      return 'O banimento só pode ser a última etapa.';
    }
    if (
      next?.action === 'TEMP_BAN' &&
      step.action === 'TEMP_BAN' &&
      next.durationSeconds! <= step.durationSeconds!
    ) {
      return 'A segunda expulsão por tempo precisa durar mais que a primeira.';
    }
    // pickStep também cobre a volta da última etapa para a primeira.
    if (
      step.action === 'KICK' &&
      pickStep(steps, index + 2).action === 'KICK'
    ) {
      return 'Não dá para expulsar duas vezes seguidas. Use a expulsão por tempo.';
    }
  }
  return null;
}
