import "./CallSimulation.css";
import { useEffect, useRef } from "react";
import { useLocale } from "../../hooks/useLocale";
import { EldonMark } from "../EldonMark/EldonMark";
import { HillScene } from "../HillScene/HillScene";
import { Icon } from "../Icon/Icon";
import { Wave } from "../Wave/Wave";
import { DiscordCall } from "./DiscordCall";
import { FLAGGED_LINE, useCallSimulation } from "./useCallSimulation";

/**
 * The page's opening scene. On the left, a Discord call; on the hill, outside
 * of Discord, Eldon goes through each clip and files the ones that crossed the line.
 */
export function CallSimulation() {
  const { copy } = useLocale();
  const demo = copy.home.demo;
  const { beat, isPlaying, isRunning, setIsVisible, togglePlay } = useCallSimulation();
  const { analysis } = beat;
  const isReported = beat.reported ?? false;
  const isFlagged = analysis?.line === FLAGGED_LINE;
  const isJudged = analysis?.step === "judged";
  const isAlert = isFlagged && isJudged;

  const stage = useRef<HTMLElement>(null);
  const clip = useRef<HTMLDivElement>(null);
  const flight = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!stage.current) return;
    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, [setIsVisible]);

  // The clip leaves the speaker's tile and lands on the hill.
  const analysedLine = analysis?.line;
  useEffect(() => {
    if (analysedLine === undefined || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tile = stage.current?.querySelector(`[data-person="${demo.lines[analysedLine].who}"]`);
    if (!tile || !stage.current || !clip.current || !flight.current) return;

    const origin = stage.current.getBoundingClientRect();
    const centre = (element: Element) => {
      const box = element.getBoundingClientRect();
      return { x: box.left - origin.left + box.width / 2, y: box.top - origin.top + box.height / 2 };
    };
    const from = centre(tile);
    const to = centre(clip.current);
    const top = Math.min(from.y, to.y) - 46;
    const at = (x: number, y: number, scale: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`;

    const travel = flight.current.animate(
      [
        { transform: at(from.x, from.y, 0.5), opacity: 0 },
        { transform: at(from.x, from.y, 1), opacity: 1, offset: 0.18, easing: "cubic-bezier(0.5, 0, 0.7, 0.6)" },
        { transform: at((from.x + to.x) / 2, top, 1), opacity: 1, offset: 0.58, easing: "cubic-bezier(0.3, 0.4, 0.5, 1)" },
        { transform: at(to.x, to.y, 1.15), opacity: 1, offset: 0.94 },
        { transform: at(to.x, to.y, 1.4), opacity: 0 },
      ],
      { duration: 850 },
    );
    return () => travel.cancel();
  }, [analysedLine, demo.lines]);

  const analysed = analysis ? demo.lines[analysis.line] : null;
  const showTranscript = analysed !== null && analysis?.step !== "received";
  const mood = isAlert ? "alert" : analysis && !isJudged ? "analyzing" : "listening";

  return (
    <figure
      ref={stage}
      className={`simulation ${isRunning ? "" : "is-paused"} ${isReported ? "is-reported" : ""}`}
    >
      <figcaption className="visually-hidden">{demo.description}</figcaption>

      <div className="simulation-call" aria-hidden="true">
        <DiscordCall line={beat.line} talking={beat.talking} />
      </div>

      <div className="simulation-eldon" aria-hidden="true">
        <div className="simulation-hill">
          <HillScene mood={isRunning ? mood : isAlert ? "alert" : "calm"} />
        </div>

        <div className={`analysis ${isAlert ? "is-flagged" : ""}`}>
          <p className="analysis-title">{demo.analysis.title}</p>
          <div ref={clip} key={analysedLine} className={`analysis-clip ${analysed ? "is-loaded" : ""}`}>
            {analysed ? (
              <>
                <strong>{demo.people[analysed.who]}</strong>
                <Wave />
              </>
            ) : (
              <span>{demo.analysis.idle}</span>
            )}
          </div>
          <dl className="analysis-steps">
            <div className={showTranscript ? "is-done" : ""}>
              <dt>{demo.analysis.transcript}</dt>
              <dd key={`${analysedLine}-${showTranscript}`}>
                {showTranscript ? (
                  <MarkedText text={analysed.text} offensive={isJudged ? analysed.offensive : undefined} />
                ) : null}
              </dd>
            </div>
            <div className={isJudged ? "is-done" : ""}>
              <dt>{demo.analysis.verdict}</dt>
              <dd key={`${analysedLine}-${isJudged}`}>
                {isJudged ? (isFlagged ? demo.analysis.flagged : demo.analysis.fine) : null}
              </dd>
            </div>
          </dl>
        </div>

        <div className="report">
          <div className="report-head">
            <EldonMark size={26} />
            <strong>{demo.report.title}</strong>
            <span>{copy.server.flagged.count(isReported ? 1 : 0)}</span>
          </div>
          {isReported ? (
            <div className="report-card">
              <p className="report-who">
                <strong>{demo.people[demo.lines[FLAGGED_LINE].who]}</strong>
                <span><Icon name="voice" size={16} />{demo.channel}</span>
                <span className="report-when">{demo.report.when}</span>
              </p>
              <p className="report-text">
                <MarkedText {...demo.lines[FLAGGED_LINE]} />
              </p>
              <p className="report-reason">
                <strong>{copy.server.flagged.reason}:</strong> {demo.report.reason}
              </p>
              <div className="report-player">
                <span className="report-play"><Icon name="play" size={16} /></span>
                <Wave />
                <span>0:03</span>
              </div>
            </div>
          ) : (
            <p className="report-empty">{copy.server.flagged.emptyTitle}</p>
          )}
        </div>
      </div>

      <span ref={flight} className="simulation-flight" aria-hidden="true"><Wave /></span>

      <div className="simulation-note">
        <button type="button" onClick={togglePlay} aria-label={isPlaying ? demo.pause : demo.play}>
          <Icon name={isPlaying ? "pause" : "play"} size={16} />
        </button>
        {demo.note}
      </div>
    </figure>
  );
}

function MarkedText({ text, offensive }: { text: string; offensive?: string }) {
  if (!offensive) return text;
  const [before, after] = text.split(offensive);
  return (
    <>
      {before}
      <mark>{offensive}</mark>
      {after}
    </>
  );
}
