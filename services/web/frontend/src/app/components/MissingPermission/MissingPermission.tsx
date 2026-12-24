import { useLocale } from "../../hooks/useLocale";
import { inviteUrl } from "../../services/api";
import type { PunishmentAction } from "../../services/moderation";

interface MissingPermissionProps {
  serverId: string;
  actions: PunishmentAction[];
  botActions: PunishmentAction[] | null;
}

/** Avisa quando o Eldon ainda não pode fazer no Discord o que foi escolhido. */
export function MissingPermission({ serverId, actions, botActions }: MissingPermissionProps) {
  const { locale, copy } = useLocale();
  const t = copy.server.punishments;

  const missing = botActions ? [...new Set(actions)].filter((action) => !botActions.includes(action)) : [];
  if (missing.length === 0) return null;

  const names = new Intl.ListFormat(locale).format(missing.map((action) => t.actions[action].name));
  return (
    <p className="is-error" role="status">
      {t.missingPermission(names)} <a href={inviteUrl(serverId)}>{t.updatePermission}</a>
    </p>
  );
}
