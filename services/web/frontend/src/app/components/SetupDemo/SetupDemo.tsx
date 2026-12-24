import "./SetupDemo.css";
import type { CSSProperties } from "react";
import { useLocale } from "../../hooks/useLocale";
import { useSequence } from "../../hooks/useSequence";
import { EldonMark } from "../EldonMark/EldonMark";

/** One entry per thing that shows up on screen, in order. */
const BEATS = [
  { step: 0, ms: 2300 },
  { step: 1, ms: 2100 },
  { step: 1, ms: 1900 },
  { step: 2, ms: 1300 },
  { step: 2, ms: 1700 },
  { step: 2, ms: 1200 },
  { step: 2, ms: 0 },
];
const DURATIONS = BEATS.map(({ ms }) => ms);

/** The setup steps beside a terminal and a chat that play them out. */
export function SetupDemo() {
  const { copy } = useLocale();
  const { setup } = copy.home;
  const [stage, beat] = useSequence<HTMLDivElement>(DURATIONS, { loop: false });

  const terminal = [
    { text: "git clone https://github.com/pedrolgr/eldon.ai", isCommand: true },
    { text: "npm install && npm run setup", isCommand: true },
    { text: `${setup.missing} DISCORD_TOKEN, GROQ_API_KEY`, isCommand: false },
    { text: "npm run dev", isCommand: true },
    { text: setup.running, isCommand: false },
  ];
  const seen = (at: number) => (beat >= at ? "is-seen" : "");

  return (
    <div ref={stage} className="setup-body">
      <ol className="setup-steps">
        {setup.steps.map((step, index) => (
          <li key={step.name} className={index <= BEATS[beat].step ? "is-reached" : ""}>
            <span className="setup-number" aria-hidden="true">{index + 1}</span>
            <div>
              <h3>{step.name}</h3>
              <p>{step.text}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="setup-screens">
        <div className="setup-terminal">
          {terminal.map(({ text, isCommand }, index) => (
            <p key={index} className={`${isCommand ? "is-command" : ""} ${seen(index)}`}>
              <code style={{ "--chars": text.length } as CSSProperties}>{text}</code>
            </p>
          ))}
        </div>
        <div className="setup-chat">
          <p className={seen(5)}>
            <span className="setup-chat-avatar" aria-hidden="true" />
            <span>
              <strong>{setup.chatUser}</strong>
              <code>/eldon entrar</code>
            </span>
          </p>
          <p className={seen(6)}>
            <EldonMark size={40} />
            <span>
              <strong>Eldon.AI</strong>
              <span lang="pt-BR">{setup.chatReply}</span>
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
