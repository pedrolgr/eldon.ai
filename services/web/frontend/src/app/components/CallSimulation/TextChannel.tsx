import "./DiscordCall.css";
import { useLocale } from "../../hooks/useLocale";
import { useSequence } from "../../hooks/useSequence";
import { DiscordIcon } from "./DiscordIcon";
import { PersonAvatar } from "./PersonAvatar";

/** One message arrives at the end of each beat; the last beat is the full conversation. */
const ARRIVALS = [1300, 1700, 1700, 0];

/** The morning after the call: all a text channel can tell a moderator. */
export function TextChannel() {
  const { copy } = useLocale();
  const { demo, record } = copy.home;
  const [channel, arrived] = useSequence<HTMLDivElement>(ARRIVALS, { loop: false });
  const next = record.chat[arrived];

  return (
    <div ref={channel} className="text-channel">
      <p className="text-channel-head">
        <DiscordIcon name="hash" size={20} />
        {demo.textChannels[0]}
      </p>
      <ul>
        {record.chat.map((message, index) => (
          <li key={message.text} className={index < arrived ? "is-here" : ""}>
            <span className="text-channel-avatar" aria-hidden="true"><PersonAvatar person={message.who} /></span>
            <div>
              <strong className={`text-channel-name-${message.who}`}>{demo.people[message.who]}</strong>
              <p>{message.text}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className={`text-channel-typing ${next ? "" : "is-quiet"}`} aria-hidden="true">
        <span><i /><i /><i /></span>
        {next ? record.typing(demo.people[next.who]) : null}
      </p>
    </div>
  );
}
