import "./FlaggedRecord.css";
import type { ReactNode } from "react";
import { useLocale } from "../../hooks/useLocale";
import { Icon } from "../Icon/Icon";
import { markOffensiveWords } from "./markOffensiveWords";

interface FlaggedRecordProps {
  user: string;
  userId?: string;
  channel: string;
  when?: ReactNode;
  text: string;
  reason: string | null;
  reviewed?: boolean;
  children?: ReactNode;
}

export function FlaggedRecord({ user, userId, channel, when, text, reason, reviewed, children }: FlaggedRecordProps) {
  const { copy } = useLocale();
  const labels = copy.server.flagged;

  return (
    <article className="record">
      <header className="record-head">
        <h3 className="record-user" title={userId}>{user}</h3>
        <span className="record-channel">
          <Icon name="voice" size={17} />
          {channel}
        </span>
        {reviewed ? <span className="record-reviewed">{labels.reviewed}</span> : null}
        {when ? <span className="record-when">{when}</span> : null}
      </header>
      {text ? (
        <blockquote className="record-text" lang="pt-BR">
          {markOffensiveWords(text).map((part, index) =>
            part.offensive ? <mark key={index}>{part.text}</mark> : part.text,
          )}
        </blockquote>
      ) : (
        <p className="record-text record-text-empty">{labels.noText}</p>
      )}
      <p className="record-reason">
        <strong>{labels.reason}:</strong> {reason ?? labels.noReason}
      </p>
      {children}
    </article>
  );
}
