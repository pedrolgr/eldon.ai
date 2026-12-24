import "./RulesPanel.css";
import { useState, type CSSProperties } from "react";
import { useLocale } from "../../hooks/useLocale";
import { ApiError, request } from "../../services/api";
import {
  findStepsIssue,
  MAX_STEPS,
  MODERATION_MODES,
  newStep,
  OFFENSE_CATEGORIES,
  toDraft,
  toStep,
  type Rules,
  type RulesInfo,
  type StepDraft,
} from "../../services/moderation";
import { Icon } from "../Icon/Icon";
import { MissingPermission } from "../MissingPermission/MissingPermission";
import { Select } from "../Select/Select";
import { StepFields } from "../StepFields/StepFields";

interface RulesPanelProps {
  serverId: string;
  info: RulesInfo;
  onSaved: (info: RulesInfo) => void;
  textChannels: { id: string; name: string }[];
}

type SaveStatus = "idle" | "dirty" | "saving" | "saved" | "error";

const DEFAULT_RESET_DAYS = "30";

function toggle<T>(list: T[], item: T) {
  return list.includes(item) ? list.filter((other) => other !== item) : [...list, item];
}

export function RulesPanel({ serverId, info, onSaved, textChannels }: RulesPanelProps) {
  const { copy } = useLocale();
  const t = copy.server.rules;

  const [rules, setRules] = useState(info.rules);
  const [steps, setSteps] = useState(() => info.rules.steps.map(toDraft));
  const [resetDays, setResetDays] = useState(String(info.rules.resetAfterDays ?? DEFAULT_RESET_DAYS));
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState("");

  const change = (fields: Partial<Rules>) => {
    setRules({ ...rules, ...fields });
    setStatus("dirty");
  };
  const changeSteps = (next: StepDraft[]) => {
    setSteps(next);
    setStatus("dirty");
  };

  const isPunishing = rules.mode === "PUNISH";
  const nextSteps = steps.map(toStep);
  const stepsIssue = isPunishing ? findStepsIssue(nextSteps) : null;
  const lastAction = nextSteps.at(-1)?.action;

  const forgets = rules.resetAfterDays !== null;
  const days = Number(resetDays);
  const isResetValid = !forgets || (Number.isInteger(days) && days >= 1 && days <= 365);

  const alerts = rules.mode === "ALERT" || (isPunishing && nextSteps.some(({ action }) => action === "ALERT"));
  const alertsNobody = alerts && !rules.notifyInCall && !rules.notifyInDm;
  const countsNothing = rules.mode !== "LOG" && rules.categories.length === 0;
  const isValid = !stepsIssue && isResetValid && !alertsNobody && !countsNothing;

  const save = async () => {
    setStatus("saving");
    try {
      const saved = await request<RulesInfo>(`/server/${serverId}/rules`, "PUT", {
        ...rules,
        // Fora do modo de punir as etapas não aparecem, então ficam como estavam.
        steps: isPunishing ? nextSteps : info.rules.steps,
        resetAfterDays: !forgets ? null : isResetValid ? days : info.rules.resetAfterDays,
      });
      onSaved(saved);
      setRules(saved.rules);
      setSteps(saved.rules.steps.map(toDraft));
      setStatus("saved");
    } catch (cause) {
      setError(cause instanceof ApiError && cause.status === 403 ? t.issues.forbidden : t.saveError);
      setStatus("error");
    }
  };

  const feedback = { idle: "", dirty: t.unsaved, saving: "", saved: t.saved, error }[status];

  return (
    <div className="rules">
      <section className="rules-section">
        <h2 id="rules-mode">{t.title}</h2>
        <div className="rules-modes" role="radiogroup" aria-labelledby="rules-mode">
          {MODERATION_MODES.map((mode) => (
            <label key={mode} className="rules-mode">
              <input
                type="radio"
                name="mode"
                checked={rules.mode === mode}
                onChange={() => change({ mode })}
              />
              <strong>{t.modes[mode].name}</strong>
              <span>{t.modes[mode].text}</span>
            </label>
          ))}
        </div>
      </section>

      {isPunishing ? (
        <section className="rules-section">
          <h2>{t.steps.title}</h2>
          <p>{t.steps.text}</p>
          <ol>
            {steps.map((step, index) => (
              <li
                key={index}
                className="rules-step"
                style={{ "--heat": `${(index / Math.max(steps.length - 1, 1)) * 100}%` } as CSSProperties}
              >
                <span className="rules-step-number">{t.steps.nth(index + 1)}</span>
                <StepFields
                  value={step}
                  onChange={(next) => changeSteps(steps.map((other, i) => (i === index ? next : other)))}
                  allowedActions={info.allowedActions}
                />
                <button
                  type="button"
                  className="rules-step-remove"
                  aria-label={t.steps.remove(index + 1)}
                  onClick={() => changeSteps(steps.filter((_, i) => i !== index))}
                >
                  <Icon name="close" />
                </button>
              </li>
            ))}
          </ol>
          <div className="rules-steps-end">
            <button
              type="button"
              className="button button-quiet"
              disabled={steps.length >= MAX_STEPS || lastAction === "BAN"}
              onClick={() => changeSteps([...steps, newStep("VOICE_MUTE")])}
            >
              {t.steps.add}
            </button>
            {lastAction && lastAction !== "BAN" ? (
              <p>{lastAction === "KICK" ? t.steps.restarts : t.steps.repeats}</p>
            ) : null}
          </div>
          {stepsIssue ? (
            <p className="is-error" role="alert">
              {stepsIssue.type === "duration" ? t.issues.duration(stepsIssue.maxDays) : t.issues[stepsIssue.type]}
            </p>
          ) : null}
          <MissingPermission
            serverId={serverId}
            actions={nextSteps.map(({ action }) => action)}
            botActions={info.botActions}
          />
          <div className="rules-line">
            <label className="rules-check">
              <input
                type="checkbox"
                checked={forgets}
                onChange={() => change({ resetAfterDays: forgets ? null : Number(DEFAULT_RESET_DAYS) })}
              />
              <span id="rules-reset">{t.steps.forget}</span>
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={365}
              step={1}
              className="number-input"
              aria-labelledby="rules-reset rules-reset-unit"
              aria-invalid={!isResetValid}
              disabled={!forgets}
              value={resetDays}
              onChange={(event) => {
                setResetDays(event.target.value);
                setStatus("dirty");
              }}
            />
            <span id="rules-reset-unit">{t.steps.forgetUnit}</span>
          </div>
          {isResetValid ? null : <p className="is-error" role="alert">{t.issues.reset}</p>}
        </section>
      ) : null}

      {rules.mode === "LOG" ? null : (
        <>
          <section className="rules-section">
            <h2>{t.categories.title}</h2>
            <p>{t.categories.text}</p>
            <div className="rules-checks">
              {OFFENSE_CATEGORIES.map((category) => (
                <label key={category} className="rules-check">
                  <input
                    type="checkbox"
                    checked={rules.categories.includes(category)}
                    onChange={() => change({ categories: toggle(rules.categories, category) })}
                  />
                  <span>{copy.server.categories[category]}</span>
                </label>
              ))}
            </div>
            {countsNothing ? <p className="is-error" role="alert">{t.issues.noCategory}</p> : null}
          </section>

          <section className="rules-section">
            <h2>{t.exempt.title}</h2>
            <p>{info.roles.length > 0 ? t.exempt.text : t.exempt.noRoles}</p>
            {info.roles.length > 0 ? (
              <div className="rules-checks rules-roles">
                {info.roles.map((role) => (
                  <label key={role.id} className="rules-check">
                    <input
                      type="checkbox"
                      checked={rules.exemptRoleIds.includes(role.id)}
                      onChange={() => change({ exemptRoleIds: toggle(rules.exemptRoleIds, role.id) })}
                    />
                    <span>{role.name}</span>
                  </label>
                ))}
              </div>
            ) : null}
          </section>
        </>
      )}

      <section className="rules-section">
        <h2>{t.notices.title}</h2>
        <p>{t.notices.text}</p>
        <div className="rules-checks">
          <label className="rules-check">
            <input
              type="checkbox"
              checked={rules.notifyInCall}
              onChange={() => change({ notifyInCall: !rules.notifyInCall })}
            />
            <span>{t.notices.inCall}</span>
          </label>
          <label className="rules-check">
            <input
              type="checkbox"
              checked={rules.notifyInDm}
              onChange={() => change({ notifyInDm: !rules.notifyInDm })}
            />
            <span>{t.notices.inDm}</span>
          </label>
        </div>
        {alertsNobody ? <p className="is-error" role="alert">{t.issues.alertsNobody}</p> : null}
        <div className="rules-log">
          <label htmlFor="rules-log">{t.notices.log}</label>
          <Select
            id="rules-log"
            icon="text"
            value={rules.logChannelId ?? ""}
            onChange={(event) => change({ logChannelId: event.target.value || null })}
            aria-describedby="rules-log-hint"
          >
            <option value="">{t.notices.noLog}</option>
            {textChannels.map((channel) => (
              <option key={channel.id} value={channel.id}>
                {channel.name}
              </option>
            ))}
          </Select>
          <p id="rules-log-hint">{t.notices.logHint}</p>
        </div>
      </section>

      <div className="rules-save">
        <button
          type="button"
          className="button button-primary"
          onClick={save}
          disabled={!isValid || status === "saving"}
        >
          {status === "saving" ? t.saving : t.save}
        </button>
        <p className={status === "error" ? "is-error" : ""} role="status">
          {feedback}
        </p>
      </div>
    </div>
  );
}
