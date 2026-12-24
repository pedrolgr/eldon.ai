import "./HillScene.css";

type Mood = "calm" | "listening" | "analyzing" | "alert";

const ringRadii = [1040, 800, 600, 430, 290, 175, 84];

/**
 * Eldon at full size. Everything is drawn in pixels around the beacon, which
 * sits at the element's top-left corner, so a layout only has to place that point.
 */
export function HillScene({ mood = "calm" }: { mood?: Mood }) {
  return (
    <svg className={`hill-scene hill-scene-${mood}`} width="1" height="1" aria-hidden="true">
      <g className="hill-rings">
        {ringRadii.map((radius) => (
          <circle key={radius} r={radius} />
        ))}
      </g>
      <path className="hill-far" d="M-1500 640C-1150 560-900 330-640 330S-200 620 160 620 520 400 800 400s420 200 800 260V2400H-1500Z" />
      <g className="hill-eldon">
        <path className="hill-body" d="M-1500 1130C-1180 1090-1010 995-860 960-420 860-260 62-6 62S300 640 900 900V2400H-1500Z" />
        <g className="hill-eyes">
          <rect x="-84" y="172" width="54" height="128" rx="27" />
          <rect x="28" y="204" width="54" height="96" rx="27" />
        </g>
      </g>
    </svg>
  );
}
