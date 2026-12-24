import "./HillWatch.css";
import { useCallback, useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { useLocale } from "../../hooks/useLocale";
import { prefersReducedMotion, useSequence } from "../../hooks/useSequence";
import { HillScene } from "../HillScene/HillScene";
import { Wave } from "../Wave/Wave";

/** Where each house stands along the village and how big it is. */
const HOUSES = [
  { at: 5, size: 1 },
  { at: 20, size: 0.8 },
  { at: 34, size: 1.1 },
  { at: 50, size: 0.85 },
  { at: 78, size: 1 },
  { at: 93, size: 0.8 },
];

interface Moment {
  /** House someone is talking from. */
  house?: number;
  flagged?: boolean;
  /** Eldon has understood what was said. */
  alert?: boolean;
  ms: number;
}

const NIGHT: Moment[] = [
  { ms: 1600 },
  { house: 1, ms: 2400 },
  { house: 4, ms: 2400 },
  { ms: 900 },
  { house: 2, flagged: true, ms: 1300 },
  { house: 2, flagged: true, alert: true, ms: 3400 },
  { ms: 1800 },
  { house: 5, ms: 2400 },
  { house: 3, ms: 2400 },
  { ms: 900 },
  { house: 0, ms: 2600 },
];
const DURATIONS = NIGHT.map(({ ms }) => ms);

const EYES_BELOW_BEACON = 236;
const POINTER_REST_MS = 2000;

/** The village asleep, the kids still on the call, and Eldon awake on the hill. */
export function HillWatch() {
  const { copy } = useLocale();
  const [stage, index, isRunning] = useSequence<HTMLDivElement>(DURATIONS, { threshold: 0.2 });
  const moment = NIGHT[index];
  const lastPointerAt = useRef(0);

  const lookAt = useCallback((x: number, y: number) => {
    const scene = stage.current?.querySelector(".hill-scene");
    if (!stage.current || !scene) return;
    // The scene is a 1px box on the beacon, so its width is also its scale.
    const box = scene.getBoundingClientRect();
    const dx = x - box.left;
    const dy = y - (box.top + EYES_BELOW_BEACON * box.width);
    const distance = Math.hypot(dx, dy) || 1;
    const pull = Math.min(1, distance / 260);
    stage.current.style.setProperty("--look-x", `${(dx / distance) * pull * 34}px`);
    stage.current.style.setProperty("--look-y", `${(dy / distance) * pull * 22}px`);
    stage.current.style.setProperty("--lean", `${(dx / distance) * pull * 2}deg`);
  }, [stage]);

  /** The light swells from the beacon outwards. */
  const flare = useCallback(() => {
    if (prefersReducedMotion()) return;
    const rings = [...(stage.current?.querySelectorAll(".hill-rings circle") ?? [])].reverse();
    rings.forEach((ring, order) =>
      ring.animate([{ transform: "scale(1)" }, { transform: "scale(1.16)" }, { transform: "scale(1)" }], {
        duration: 900,
        delay: order * 80,
        easing: "ease-in-out",
      }),
    );
  }, [stage]);

  const hop = () => {
    flare();
    if (prefersReducedMotion()) return;
    stage.current?.querySelector(".hill-eldon")?.animate(
      [
        { transform: "none", easing: "ease-out" },
        { transform: "scale(1.05, 0.93)", easing: "ease-out" },
        { transform: "translateY(-46px) scale(0.97, 1.05)", easing: "ease-in" },
        { transform: "scale(1.04, 0.95)", easing: "ease-out" },
        { transform: "none" },
      ],
      { duration: 760 },
    );
  };

  // His eyes follow the visitor, and go back to the village once the pointer rests.
  useEffect(() => {
    if (!isRunning) return;
    const follow = (event: PointerEvent) => {
      lastPointerAt.current = performance.now();
      lookAt(event.clientX, event.clientY);
    };
    window.addEventListener("pointermove", follow);
    return () => window.removeEventListener("pointermove", follow);
  }, [isRunning, lookAt]);

  useEffect(() => {
    const isBusy = lastPointerAt.current > 0 && performance.now() - lastPointerAt.current < POINTER_REST_MS;
    if (moment.house === undefined || (isBusy && !moment.flagged)) return;
    const house = stage.current?.querySelectorAll(".village-house")[moment.house].getBoundingClientRect();
    // Narrow screens hide some of the houses.
    if (house?.width) lookAt(house.left + house.width / 2, house.top);
  }, [lookAt, moment, stage]);

  useEffect(() => {
    if (moment.alert) flare();
  }, [flare, moment]);

  return (
    <div ref={stage} className={`hill-watch ${isRunning ? "is-awake" : ""}`}>
      <div className="hill-watch-beacon">
        <HillScene mood={moment.alert ? "alert" : "calm"} />
        <button type="button" className="hill-watch-poke" aria-label={copy.home.closing.poke} onClick={hop} />
      </div>

      <div className="village" aria-hidden="true">
        {HOUSES.map(({ at, size }, house) => {
          const isTalking = moment.house === house;
          const isFlagged = isTalking && moment.flagged;
          return (
            <div
              key={at}
              className={`village-house ${isTalking ? "is-talking" : ""} ${isFlagged ? "is-flagged" : ""}`}
              style={{ "--at": `${at}%`, "--size": size } as CSSProperties}
            >
              {isTalking ? <span className="village-voice"><Wave bars={9} /></span> : null}
              <svg viewBox="0 0 100 130">
                <path className="house-wall" d="M14 130V50H86V130Z" />
                <path className="house-roof" d="M2 56 50 12 98 56Z" />
                <rect className="house-window" x="31" y="64" width="38" height="38" rx="5" />
                <g className="house-kid">
                  <path d="M37 102c0-9 5-13 13-13s13 4 13 13Z" />
                  <circle cx="50" cy="82" r="8.500" />
                  <path className="house-headset" d="M40 84v-3a10 10 0 0 1 20 0v3" />
                </g>
              </svg>
            </div>
          );
        })}
        <svg className="village-ground" viewBox="0 0 1200 200" preserveAspectRatio="none">
          <path d="M0 34C160 4 300 14 460 30S760 44 900 24 1110 8 1200 26V200H0Z" />
        </svg>
      </div>
    </div>
  );
}
