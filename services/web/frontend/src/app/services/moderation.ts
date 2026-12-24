export const PUNISHMENT_ACTIONS = [
  "ALERT",
  "VOICE_MUTE",
  "VOICE_DISCONNECT",
  "TIMEOUT",
  "KICK",
  "TEMP_BAN",
  "BAN",
] as const;
export type PunishmentAction = (typeof PUNISHMENT_ACTIONS)[number];

export const OFFENSE_CATEGORIES = ["PROFANITY", "INSULT", "HATE", "THREAT", "SEXUAL", "DRUGS"] as const;
export type OffenseCategory = (typeof OFFENSE_CATEGORIES)[number];

export const MODERATION_MODES = ["LOG", "ALERT", "PUNISH"] as const;
export type ModerationMode = (typeof MODERATION_MODES)[number];

export type PunishmentFailure =
  | "NOT_IN_SERVER"
  | "NOT_IN_VOICE"
  | "MISSING_PERMISSION"
  | "ROLE_TOO_HIGH"
  | "ALREADY_PUNISHED"
  | "NOT_DELIVERED"
  | "BOT_OFFLINE"
  | "DISCORD_ERROR";

export interface Step {
  action: PunishmentAction;
  durationSeconds: number | null;
}

export interface Rules {
  mode: ModerationMode;
  steps: Step[];
  categories: OffenseCategory[];
  exemptRoleIds: string[];
  resetAfterDays: number | null;
  notifyInCall: boolean;
  notifyInDm: boolean;
  logChannelId: string | null;
}

export interface RulesInfo {
  rules: Rules;
  roles: { id: string; name: string }[];
  /** O que a pessoa logada pode fazer no Discord. */
  allowedActions: PunishmentAction[];
  /** O que o Eldon pode fazer; nulo enquanto ele não entrou no servidor. */
  botActions: PunishmentAction[] | null;
}

export interface Punishment extends Step {
  id: string;
  automatic: boolean;
  status: "PENDING" | "APPLIED" | "FAILED" | "REVERTING" | "REVERTED" | "EXPIRED";
  failure: PunishmentFailure | null;
  appliedAt: string | null;
  expiresAt: string | null;
  endedAt: string | null;
}

export interface FlaggedMessage {
  id: string;
  discordUserId: string;
  discordUsername: string;
  discordChannelId: string;
  originalText: string;
  reason: string | null;
  category: OffenseCategory | null;
  offenseNumber: number | null;
  falsePositive: boolean;
  reviewed: boolean;
  createdAt: string;
  punishments: Punishment[];
}

export const MAX_STEPS = 10;

const DAY = 86400;
export const UNITS = [
  { name: "minute", seconds: 60 },
  { name: "hour", seconds: 3600 },
  { name: "day", seconds: DAY },
] as const;
export type Unit = (typeof UNITS)[number]["name"];

/** Limites da API; o castigo do Discord vai até 28 dias. */
const TIMED: Partial<Record<PunishmentAction, { maxDays: number; amount: string; unit: Unit }>> = {
  VOICE_MUTE: { maxDays: 28, amount: "10", unit: "minute" },
  TIMEOUT: { maxDays: 28, amount: "1", unit: "hour" },
  TEMP_BAN: { maxDays: 365, amount: "7", unit: "day" },
};

/** Etapa como está no formulário: a duração é o que a pessoa digitou. */
export interface StepDraft {
  action: PunishmentAction;
  amount: string;
  unit: Unit;
}

export const isTimed = (action: PunishmentAction) => action in TIMED;

export const newStep = (action: PunishmentAction): StepDraft => ({
  action,
  amount: TIMED[action]?.amount ?? "",
  unit: TIMED[action]?.unit ?? "minute",
});

/** A maior unidade que não deixa resto: 90 minutos continuam 90 minutos. */
export function splitDuration(durationSeconds: number) {
  const { name, seconds } = [...UNITS].reverse().find((unit) => durationSeconds % unit.seconds === 0) ?? UNITS[0];
  return { amount: durationSeconds / seconds, unit: name };
}

export function toDraft({ action, durationSeconds }: Step): StepDraft {
  if (durationSeconds === null) return newStep(action);
  const { amount, unit } = splitDuration(durationSeconds);
  return { action, amount: String(amount), unit };
}

export function toStep({ action, amount, unit }: StepDraft): Step {
  const { seconds } = UNITS.find(({ name }) => name === unit) ?? UNITS[0];
  return { action, durationSeconds: isTimed(action) ? Number(amount) * seconds : null };
}

export type StepIssue =
  | { type: "duration"; maxDays: number }
  | { type: "empty" | "banNotLast" | "shorterTempBan" | "kickTwice" };

export function findDurationIssue({ action, durationSeconds }: Step): StepIssue | null {
  const maxDays = TIMED[action]?.maxDays;
  if (!maxDays) return null;

  const seconds = durationSeconds ?? 0;
  const isValid = Number.isInteger(seconds) && seconds >= 60 && seconds <= maxDays * DAY;
  return isValid ? null : { type: "duration", maxDays };
}

/** As mesmas regras da API, para avisar antes de salvar. */
export function findStepsIssue(steps: Step[]): StepIssue | null {
  if (steps.length === 0) return { type: "empty" };

  for (const [index, step] of steps.entries()) {
    const durationIssue = findDurationIssue(step);
    if (durationIssue) return durationIssue;

    const next = steps[index + 1];
    if (next && step.action === "BAN") return { type: "banNotLast" };
    if (
      step.action === "TEMP_BAN" &&
      next?.action === "TEMP_BAN" &&
      (next.durationSeconds ?? 0) <= (step.durationSeconds ?? 0)
    ) {
      return { type: "shorterTempBan" };
    }
    // Depois de uma expulsão na última etapa, a pessoa volta para a primeira.
    if (step.action === "KICK" && (next ?? steps[0]).action === "KICK") return { type: "kickTwice" };
  }
  return null;
}

/** Ainda vale e pode ser desfeita. `now` é a hora em que os registros foram buscados. */
export const isUndoable = ({ action, status, expiresAt }: Punishment, now: number) =>
  status === "APPLIED" && (isTimed(action) || action === "BAN") && (!expiresAt || Date.parse(expiresAt) > now);
