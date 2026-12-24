import "./NightRidge.css";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useLocale } from "../../hooks/useLocale";
import { FlaggedRecord } from "../FlaggedRecord/FlaggedRecord";

const BAR_COUNT = 120;
/** Bars that stand for the clips in `home.night.clips`, in the same order. */
const FLAGGED_BARS = [42, 74, 108];
const SETTLE_DELAY_MS = 3200;

// A call has quiet and loud stretches; drawn as bars they make a line of hills.
const HILLS = [
  { centre: 16, width: 11, height: 0.4 },
  { centre: 43, width: 13, height: 0.78 },
  { centre: 73, width: 12, height: 0.95 },
  { centre: 103, width: 15, height: 0.6 },
];

const bars = Array.from({ length: BAR_COUNT }, (_, index) => {
  const ridge = Math.max(...HILLS.map(({ centre, width, height }) => height * Math.exp(-(((index - centre) / width) ** 2))));
  const voice = 0.72 + 0.28 * Math.abs(Math.sin(index * 2.4) * Math.cos(index * 0.9));
  return Math.max(0.05, ridge * voice);
});

// A label clears the bars it hangs over, not just its own.
const labelHeights = FLAGGED_BARS.map((bar) => Math.max(...bars.slice(bar - 4, bar + 5)));

/** A whole night of voice chat, and the little that is kept from it. */
export function NightRidge() {
  const { copy } = useLocale();
  const { night, demo } = copy.home;
  const [hasArrived, setHasArrived] = useState(false);
  const [showsSaved, setShowsSaved] = useState(false);
  const [selected, setSelected] = useState(1);
  const ridge = useRef<HTMLDivElement>(null);
  const wasTouched = useRef(false);
  const clip = night.clips[selected];

  // The hills rise when they come into view, then the change plays once on its own, unless the visitor got to the switch first.
  useEffect(() => {
    if (!ridge.current) return;
    let timer = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        setHasArrived(true);
        timer = window.setTimeout(() => {
          if (!wasTouched.current) setShowsSaved(true);
        }, SETTLE_DELAY_MS);
      },
      { threshold: 0.4 },
    );
    observer.observe(ridge.current);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  const show = (saved: boolean) => {
    wasTouched.current = true;
    setShowsSaved(saved);
  };

  return (
    <section className={`night ${hasArrived ? "" : "is-waiting"} ${showsSaved ? "shows-saved" : ""}`}>
      <div className="page night-head">
        <h2>{night.title}</h2>
        <div className="night-intro">
          <p>{night.text}</p>
          <div className="night-switch" role="group" aria-label={night.switchLabel}>
            <button type="button" aria-pressed={!showsSaved} onClick={() => show(false)}>{night.everything}</button>
            <button type="button" aria-pressed={showsSaved} onClick={() => show(true)}>{night.saved}</button>
          </div>
        </div>
      </div>

      <div ref={ridge} className="night-ridge">
        {bars.map((height, index) => (
          <i
            key={index}
            className={FLAGGED_BARS.includes(index) ? "is-flagged" : ""}
            style={{ "--height": height, "--bar": index } as CSSProperties}
          />
        ))}
        {FLAGGED_BARS.map((bar, index) => (
          <button
            key={bar}
            type="button"
            aria-pressed={index === selected}
            aria-label={`${night.clips[index].when}, ${night.clips[index].user}`}
            style={{ "--at": (bar + 0.5) / BAR_COUNT, "--height": showsSaved ? bars[bar] : labelHeights[index] } as CSSProperties}
            onClick={() => setSelected(index)}
          >
            {night.clips[index].when}
          </button>
        ))}
      </div>

      <div className="night-ground">
        <div className="page night-hours" aria-hidden="true">
          {night.hours.map((hour) => <span key={hour}>{hour}</span>)}
        </div>
        <div className="page night-clip" aria-live="polite">
          <FlaggedRecord key={selected} user={clip.user} channel={demo.channel} when={clip.when} text={clip.text} reason={clip.reason} />
          <p className="night-note">{night.note}</p>
        </div>
      </div>
    </section>
  );
}
