import "./Wave.css";
import type { CSSProperties } from "react";

const LEVELS = [30, 52, 40, 74, 96, 62, 84, 48, 70, 100, 78, 44, 60, 88, 54, 72, 36, 58, 80, 46, 66, 34, 50, 28];

/** A clip of someone's voice. Decorative. */
export function Wave({ bars = LEVELS.length }: { bars?: number }) {
  return (
    <span className="wave">
      {LEVELS.slice(0, bars).map((level, index) => (
        <i key={index} style={{ "--level": `${level}%`, "--bar": index } as CSSProperties} />
      ))}
    </span>
  );
}
