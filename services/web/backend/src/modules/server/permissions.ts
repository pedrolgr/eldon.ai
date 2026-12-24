import { PunishmentAction } from '@prisma/client';

const ADMINISTRATOR = 1n << 3n;

/** Permissão do Discord que cada punição exige; alertar não exige nenhuma. */
const REQUIRED: Record<PunishmentAction, bigint> = {
  ALERT: 0n,
  VOICE_MUTE: 1n << 22n,
  VOICE_DISCONNECT: 1n << 24n,
  TIMEOUT: 1n << 40n,
  KICK: 1n << 1n,
  TEMP_BAN: 1n << 2n,
  BAN: 1n << 2n,
};

export const PUNISHMENT_PERMISSIONS = Object.values(REQUIRED).reduce(
  (all, permission) => all | permission,
  0n,
);

export function findAllowedActions(permissions: string): PunishmentAction[] {
  const granted = BigInt(permissions);
  return Object.values(PunishmentAction).filter(
    (action) =>
      (granted & ADMINISTRATOR) !== 0n ||
      (granted & REQUIRED[action]) === REQUIRED[action],
  );
}
