import { useEffect, useState } from "react";
import { prefersReducedMotion } from "../../hooks/useSequence";

type AnalysisStep = "received" | "transcribed" | "judged";

interface Beat {
  /** Index in `home.demo.lines` of the sentence on screen in the call. */
  line: number;
  /** Whether that sentence is still being spoken. */
  talking: boolean;
  /** What Eldon is working on, always one sentence behind the call. */
  analysis?: { line: number; step: AnalysisStep };
  reported?: boolean;
  ms: number;
}

/** The sentence that crosses the line. */
export const FLAGGED_LINE = 2;

// The call never stops for Eldon: people keep talking while a clip is analysed.
const BEATS: Beat[] = [
  { line: 0, talking: true, ms: 2600 },
  { line: 1, talking: true, analysis: { line: 0, step: "received" }, ms: 1100 },
  { line: 1, talking: true, analysis: { line: 0, step: "transcribed" }, ms: 1000 },
  { line: 1, talking: false, analysis: { line: 0, step: "judged" }, ms: 1300 },
  { line: 2, talking: true, analysis: { line: 1, step: "received" }, ms: 1000 },
  { line: 2, talking: true, analysis: { line: 1, step: "transcribed" }, ms: 900 },
  { line: 2, talking: true, analysis: { line: 1, step: "judged" }, ms: 1300 },
  { line: 2, talking: false, analysis: { line: 2, step: "received" }, ms: 1500 },
  { line: 3, talking: true, analysis: { line: 2, step: "transcribed" }, ms: 2400 },
  { line: 3, talking: false, analysis: { line: 2, step: "judged" }, ms: 2200 },
  { line: 4, talking: true, analysis: { line: 2, step: "judged" }, reported: true, ms: 2800 },
  { line: 4, talking: false, analysis: { line: 2, step: "judged" }, reported: true, ms: 3600 },
];

export function useCallSimulation() {
  const [isPlaying, setIsPlaying] = useState(() => !prefersReducedMotion());
  const [isVisible, setIsVisible] = useState(false);
  // Without motion the page rests on the last beat, which shows the whole story.
  const [index, setIndex] = useState(() => (prefersReducedMotion() ? BEATS.length - 1 : 0));
  const beat = BEATS[index];
  const isRunning = isPlaying && isVisible;

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setTimeout(() => setIndex((current) => (current + 1) % BEATS.length), beat.ms);
    return () => window.clearTimeout(timer);
  }, [beat, isRunning]);

  return {
    beat,
    isPlaying,
    isRunning,
    setIsVisible,
    togglePlay: () => setIsPlaying((playing) => !playing),
  };
}

export type CallSimulationState = ReturnType<typeof useCallSimulation>;
