import "./StepFields.css";
import { useLocale } from "../../hooks/useLocale";
import {
  findDurationIssue,
  isTimed,
  newStep,
  PUNISHMENT_ACTIONS,
  toStep,
  UNITS,
  type PunishmentAction,
  type StepDraft,
  type Unit,
} from "../../services/moderation";
import { Select } from "../Select/Select";

interface StepFieldsProps {
  value: StepDraft;
  onChange: (value: StepDraft) => void;
  allowedActions: PunishmentAction[];
}

/** Punição e, nas que têm prazo, a duração digitada. */
export function StepFields({ value, onChange, allowedActions }: StepFieldsProps) {
  const { copy } = useLocale();
  const t = copy.server.punishments;

  return (
    <div className="step-fields">
      <Select
        aria-label={t.action}
        value={value.action}
        onChange={(event) => onChange(newStep(event.target.value as PunishmentAction))}
      >
        {PUNISHMENT_ACTIONS.map((action) => (
          <option key={action} value={action} disabled={!allowedActions.includes(action)}>
            {t.actions[action].name}
          </option>
        ))}
      </Select>
      {isTimed(value.action) ? (
        <div className="step-duration">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            className="number-input"
            aria-label={t.duration}
            aria-invalid={findDurationIssue(toStep(value)) !== null}
            value={value.amount}
            onChange={(event) => onChange({ ...value, amount: event.target.value })}
          />
          <Select
            aria-label={t.unit}
            value={value.unit}
            onChange={(event) => onChange({ ...value, unit: event.target.value as Unit })}
          >
            {UNITS.map(({ name }) => (
              <option key={name} value={name}>
                {t.units[name][value.amount === "1" ? 0 : 1]}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
      <p className="step-hint">{t.actions[value.action].hint}</p>
    </div>
  );
}
