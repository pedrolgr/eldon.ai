import "./PunishmentControls.css";
import { useState } from "react";
import { useLocale } from "../../hooks/useLocale";
import { ApiError, request } from "../../services/api";
import {
  findDurationIssue,
  isTimed,
  isUndoable,
  newStep,
  splitDuration,
  toStep,
  type FlaggedMessage,
  type Punishment,
  type RulesInfo,
} from "../../services/moderation";
import { MissingPermission } from "../MissingPermission/MissingPermission";
import { StepFields } from "../StepFields/StepFields";

interface PunishmentControlsProps {
  serverId: string;
  message: FlaggedMessage;
  /** Nulo enquanto as permissões não carregam. */
  info: RulesInfo | null;
  /** Hora em que os registros foram buscados. */
  now: number;
  onChange: (message: FlaggedMessage) => void;
  formatDateTime: (value: string) => string;
}

export function PunishmentControls({ serverId, message, info, now, onChange, formatDateTime }: PunishmentControlsProps) {
  const { locale, copy } = useLocale();
  const t = copy.server.punishments;

  const [draft, setDraft] = useState(() => newStep("VOICE_MUTE"));
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");

  const allowedActions = info?.allowedActions ?? [];
  const step = toStep(draft);
  const durationIssue = findDurationIssue(step);
  const messagePath = `/server/${serverId}/flagged-messages/${message.id}`;

  const run = async (task: () => Promise<void>, conflict: string = t.errors.other) => {
    setIsBusy(true);
    setError("");
    try {
      await task();
    } catch (cause) {
      const status = cause instanceof ApiError ? cause.status : 0;
      setError({ 403: t.errors.forbidden, 409: conflict, 503: t.errors.offline }[status] ?? t.errors.other);
    }
    setIsBusy(false);
  };

  const punish = () =>
    run(async () => {
      const punishment = await request<Punishment>(`${messagePath}/punishments`, "POST", step);
      onChange({ ...message, punishments: [...message.punishments, punishment] });
      setIsOpen(false);
    }, t.errors.kickedTwice);

  const undo = (id: string) =>
    run(async () => {
      const undone = await request<Punishment>(`/server/${serverId}/punishments/${id}/undo`, "POST");
      onChange({
        ...message,
        punishments: message.punishments.map((punishment) => (punishment.id === id ? undone : punishment)),
      });
    }, t.errors.alreadyOver);

  const toggleFalsePositive = () =>
    run(async () => {
      onChange(await request<FlaggedMessage>(messagePath, "PATCH", { falsePositive: !message.falsePositive }));
      setIsOpen(false);
    });

  const formatDuration = (seconds: number) => {
    const { amount, unit } = splitDuration(seconds);
    return new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "long" }).format(amount);
  };

  const describeStatus = ({ action, status, failure, appliedAt, expiresAt, endedAt }: Punishment) => {
    const reason = failure ? t.failures[failure] : "";
    const isVoiceMute = action === "VOICE_MUTE";

    switch (status) {
      case "PENDING":
        return t.status.pending;
      case "FAILED":
        return t.status.failed(reason);
      case "REVERTING":
        return isVoiceMute ? t.status.revertingVoice : t.status.reverting;
      case "REVERTED":
        return t.status.reverted(endedAt ? formatDateTime(endedAt) : "");
      case "EXPIRED":
        return t.status.expired(endedAt ? formatDateTime(endedAt) : "");
      case "APPLIED": {
        if (failure) return t.status.stuck(reason);
        if (action === "BAN") return t.status.permanent;
        if (!expiresAt) return t.status.applied(appliedAt ? formatDateTime(appliedAt) : "");
        if (Date.parse(expiresAt) > now) return t.status.until(formatDateTime(expiresAt));
        // O castigo o Discord encerra sozinho; os outros dependem do Eldon.
        if (action === "TIMEOUT") return t.status.expired(formatDateTime(expiresAt));
        return isVoiceMute ? t.status.waitingReturn : t.status.waitingEldon;
      }
    }
  };

  return (
    <>
      {message.punishments.length > 0 ? (
        <ul className="punishments">
          {message.punishments.map((punishment) => {
            const { id, action, durationSeconds, automatic, status, failure } = punishment;
            const canUndo = isUndoable(punishment, now);
            const isPending = status === "PENDING" || status === "REVERTING";
            const tone = failure ? "is-failed" : canUndo || isPending ? "" : "is-over";

            return (
              <li key={id} className={`punishment ${tone}`}>
                <strong>
                  {t.actions[action].name}
                  {isTimed(action) && durationSeconds ? ` (${formatDuration(durationSeconds)})` : ""}
                </strong>
                <span>{describeStatus(punishment)}</span>
                <span>{automatic ? t.byEldon : t.byPanel}</span>
                {canUndo && allowedActions.includes(action) ? (
                  <button type="button" className="text-button" onClick={() => undo(id)} disabled={isBusy}>
                    {t.undo}
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      {isOpen ? (
        <form
          className="punish-form"
          onSubmit={(event) => {
            event.preventDefault();
            void punish();
          }}
        >
          <StepFields value={draft} onChange={setDraft} allowedActions={allowedActions} />
          {durationIssue?.type === "duration" ? (
            <p className="is-error" role="alert">{copy.server.rules.issues.duration(durationIssue.maxDays)}</p>
          ) : null}
          <MissingPermission serverId={serverId} actions={[draft.action]} botActions={info?.botActions ?? null} />
          <div className="punish-actions">
            <button
              type="submit"
              className="button button-primary"
              disabled={isBusy || durationIssue !== null || !allowedActions.includes(draft.action)}
            >
              {isBusy ? t.applying : t.apply(message.discordUsername)}
            </button>
            <button type="button" className="text-button" onClick={() => setIsOpen(false)} disabled={isBusy}>
              {t.cancel}
            </button>
          </div>
        </form>
      ) : (
        <div className="punish-actions">
          {message.falsePositive ? null : (
            <button type="button" className="button button-quiet" onClick={() => setIsOpen(true)} disabled={!info}>
              {t.punish}
            </button>
          )}
          <button type="button" className="text-button" onClick={toggleFalsePositive} disabled={isBusy}>
            {message.falsePositive ? t.notMistake : t.mistake}
          </button>
        </div>
      )}
      {error ? <p className="is-error" role="alert">{error}</p> : null}
    </>
  );
}
