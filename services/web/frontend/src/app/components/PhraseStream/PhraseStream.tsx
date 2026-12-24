import "./PhraseStream.css";
import { useState } from "react";
import { useLocale } from "../../hooks/useLocale";
import { Icon } from "../Icon/Icon";

/**
 * What people say on a call, drifting under the beacon. The same stream is drawn
 * twice, before and after Eldon's verdict, and each half of the screen shows one,
 * so a sentence changes exactly as it crosses the light.
 */
export function PhraseStream() {
  const { copy } = useLocale();
  const { stream } = copy.home.people;
  const [isPlaying, setIsPlaying] = useState(true);
  const half = Math.ceil(stream.phrases.length / 2);
  const rows = [stream.phrases.slice(0, half), stream.phrases.slice(half)];

  const renderLayer = (name: "heard" | "judged") => (
    <div className={`stream-layer stream-${name}`}>
      {rows.map((phrases, row) => (
        <ul key={row}>
          {[0, 1].map((copyIndex) =>
            phrases.map(({ text, flag }) => (
              <li key={`${copyIndex}-${text}`} className={flag ? "is-flagged" : ""}>
                <span>{text}</span>
                {flag ? <small>{flag}</small> : null}
              </li>
            )),
          )}
        </ul>
      ))}
    </div>
  );

  return (
    <div className={`stream ${isPlaying ? "" : "is-paused"}`}>
      <p className="visually-hidden">{stream.description}</p>
      <div className="stream-window" aria-hidden="true">
        <span className="stream-beacon" />
        {renderLayer("heard")}
        {renderLayer("judged")}
      </div>
      <div className="page stream-foot">
        <h3>{stream.title}</h3>
        <ul>
          {stream.categories.map((category) => <li key={category}>{category}</li>)}
        </ul>
        <p className="stream-note">
          <button type="button" onClick={() => setIsPlaying(!isPlaying)} aria-label={isPlaying ? stream.pause : stream.play}>
            <Icon name={isPlaying ? "pause" : "play"} size={16} />
          </button>
          {stream.note}
        </p>
      </div>
    </div>
  );
}
