import "./ClipPlayer.css";
import { useRef, useState } from "react";
import { useLocale } from "../../hooks/useLocale";
import { Icon } from "../Icon/Icon";

function formatSeconds(value: number) {
  const total = Number.isFinite(value) ? Math.floor(value) : 0;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function ClipPlayer({ src }: { src: string }) {
  const { copy } = useLocale();
  const labels = copy.server.flagged;
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);

  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    try {
      setFailed(false);
      await audio.play();
    } catch (error) {
      // Pausing before playback starts rejects play() too; that isn't a failure.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setFailed(true);
    }
  };

  const seek = (value: number) => {
    if (audioRef.current) audioRef.current.currentTime = value;
    setTime(value);
  };

  return (
    <div className="clip-player">
      <audio
        ref={audioRef}
        src={src}
        preload="none"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onDurationChange={(event) => setDuration(event.currentTarget.duration)}
      />
      <button
        type="button"
        className="clip-toggle"
        onClick={toggle}
        aria-label={isPlaying ? labels.pause : labels.play}
      >
        <Icon name={isPlaying ? "pause" : "play"} size={18} />
      </button>
      {failed ? (
        <span className="clip-error" role="alert">{labels.audioError}</span>
      ) : duration > 0 && Number.isFinite(duration) ? (
        <>
          <input
            type="range"
            className="clip-range"
            min={0}
            max={duration}
            step={0.05}
            value={Math.min(time, duration)}
            onChange={(event) => seek(Number(event.target.value))}
            aria-label={labels.seek}
            style={{ "--progress": `${(time / duration) * 100}%` } as React.CSSProperties}
          />
          <span className="clip-time">{formatSeconds(time)} / {formatSeconds(duration)}</span>
        </>
      ) : (
        <button type="button" className="clip-label" onClick={toggle} tabIndex={-1} aria-hidden="true">
          {labels.play}
        </button>
      )}
    </div>
  );
}
