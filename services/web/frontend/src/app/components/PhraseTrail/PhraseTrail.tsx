import "./PhraseTrail.css";
import { useEffect, useRef } from "react";
import { useLocale } from "../../hooks/useLocale";
import { prefersReducedMotion, useSequence } from "../../hooks/useSequence";
import { Wave } from "../Wave/Wave";

type Point = [x: number, y: number];

const WIDTH = 1180;
const HEIGHT = 400;

/** The hillside as cubic curves. It draws the ground and guides the sentence up. */
const SLOPE: [Point, Point, Point, Point][] = [
  [[0, 240], [120, 240], [160, 176], [295, 170]],
  [[295, 170], [430, 164], [470, 112], [590, 104]],
  [[590, 104], [710, 96], [770, 48], [885, 40]],
  [[885, 40], [1000, 32], [1060, 0], [1180, 0]],
];

const slopePath = `M-3000 240H0${SLOPE.map(([, ...points]) => `C${points.join(" ")}`).join("")}H4200V20000H-3000Z`;

const slopePoints = SLOPE.flatMap(([a, b, c, d]) =>
  Array.from({ length: 24 }, (_, index) => {
    const t = index / 24;
    const at = (axis: 0 | 1) =>
      (1 - t) ** 3 * a[axis] + 3 * (1 - t) ** 2 * t * b[axis] + 3 * (1 - t) * t ** 2 * c[axis] + t ** 3 * d[axis];
    return { x: at(0) / WIDTH, y: at(1) / HEIGHT };
  }),
);

const percent = (value: number) => `${value * 100}%`;
const placeAt = (x: number) => {
  const point = slopePoints.find((candidate) => candidate.x >= x) ?? slopePoints[slopePoints.length - 1];
  return { left: percent(point.x), top: percent(point.y) };
};

/** How far along the hill the sentence is at each step. The last one is the beacon. */
const STOPS = [0.14, 0.38, 0.63, 0.9];
const STEP_MS = [2200, 2600, 2600, 4200];

/** The path of a sentence: each step stands higher, up to the beacon. */
export function PhraseTrail() {
  const { copy } = useLocale();
  const { trail, demo } = copy.home;
  const [section, step] = useSequence<HTMLDivElement>(STEP_MS, { threshold: 0.35 });
  const phrase = useRef<HTMLSpanElement>(null);
  const isLit = step === STOPS.length - 1;

  useEffect(() => {
    if (step === 0 || !phrase.current || prefersReducedMotion()) return;
    const from = STOPS[step - 1];
    const climb = Array.from({ length: 13 }, (_, index) => placeAt(from + ((STOPS[step] - from) * index) / 12));
    const travel = phrase.current.animate(climb, { duration: 1000, easing: "cubic-bezier(0.5, 0, 0.3, 1)" });
    return () => travel.cancel();
  }, [step]);

  return (
    <div ref={section} className={`page trail ${isLit ? "is-lit" : ""}`}>
      <h2>{trail.title}</h2>
      <span className="trail-beacon" aria-hidden="true" />
      <div className="trail-ground" aria-hidden="true">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none">
          <path d={slopePath} />
        </svg>
        <span ref={phrase} className={`trail-phrase trail-phrase-${step}`} style={placeAt(STOPS[step])}>
          {step === 0 ? <Wave bars={12} /> : demo.lines[2].text.split(",")[0]}
        </span>
      </div>
      <ol className="trail-steps">
        {trail.steps.map((item, index) => (
          <li key={item.name} className={index === step ? "is-active" : ""}>
            <h3>{item.name}</h3>
            <p>{item.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
