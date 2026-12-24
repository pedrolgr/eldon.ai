import "./CallDemo.css";
import { useLocale } from "../../hooks/useLocale";
import { Icon } from "../Icon/Icon";

interface CallDemoProps {
  activeLine: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
}

export function CallDemo({ activeLine, isPlaying, onTogglePlay }: CallDemoProps) {
  const { copy } = useLocale();
  const demo = copy.home.demo;
  const active = demo.lines[activeLine];

  return (
    <figure className={`call-demo ${active.flagged ? "is-alert" : ""}`} aria-label={demo.label}>
      <figcaption className="call-head">
        <span className="call-channel">
          <Icon name="voice" size={19} />
          {demo.channel}
        </span>
        <span className="call-status">{active.flagged ? demo.flagged : demo.listening}</span>
        <button
          type="button"
          className="call-toggle"
          onClick={onTogglePlay}
          aria-label={isPlaying ? demo.pause : demo.play}
        >
          <Icon name={isPlaying ? "pause" : "play"} size={16} />
        </button>
      </figcaption>
      <ol className="call-lines">
        {demo.lines.map((line, index) => (
          <li
            key={index}
            className={[
              "call-line",
              index === activeLine ? "is-active" : "",
              index > activeLine ? "is-waiting" : "",
              line.flagged ? "is-flagged" : "",
            ].join(" ")}
          >
            <span className="call-who">{line.who}</span>
            <span className="call-text">
              {line.flagged ? (
                <span className="call-redacted">
                  <span className="visually-hidden">[{demo.redacted}]</span>
                </span>
              ) : null}
              {line.text}
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
