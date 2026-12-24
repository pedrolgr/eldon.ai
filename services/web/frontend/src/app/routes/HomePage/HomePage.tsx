import "./HomePage.css";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { CallDemo } from "../../components/CallDemo/CallDemo";
import DiscordButtonAuth from "../../components/DiscordButtonAuth/DiscordButtonAuth";
import { EldonMark } from "../../components/EldonMark/EldonMark";
import { FlaggedRecord } from "../../components/FlaggedRecord/FlaggedRecord";
import { HillScene } from "../../components/HillScene/HillScene";
import { TopBar } from "../../components/TopBar/TopBar";
import { useAuth } from "../../hooks/useAuth";
import { useLocale } from "../../hooks/useLocale";
import { inviteUrl } from "../../services/api";

const LINE_DURATION_MS = 2600;
const FLAGGED_DURATION_MS = 4200;
const FLAGGED_LINE = 2;

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function HomePage() {
  const { isLogged } = useAuth();
  const { copy } = useLocale();
  const { home } = copy;

  const [isPlaying, setIsPlaying] = useState(() => !prefersReducedMotion());
  const [activeLine, setActiveLine] = useState(() => (prefersReducedMotion() ? FLAGGED_LINE : 0));
  const isAlert = home.demo.lines[activeLine].flagged;
  const lineCount = home.demo.lines.length;

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setTimeout(
      () => setActiveLine((line) => (line + 1) % lineCount),
      isAlert ? FLAGGED_DURATION_MS : LINE_DURATION_MS,
    );
    return () => window.clearTimeout(timer);
  }, [activeLine, isAlert, isPlaying, lineCount]);

  const renderAction = (large: boolean) =>
    isLogged ? (
      <Link to="/dashboard" className={`button button-primary ${large ? "button-large" : ""}`}>
        {copy.common.dashboard}
      </Link>
    ) : (
      <DiscordButtonAuth large={large} />
    );

  return (
    <>
      <div className="hero">
        <div className="hero-beacon">
          <HillScene mood={isAlert ? "alert" : isPlaying ? "listening" : "calm"} />
        </div>
        <TopBar />
        <section className="page hero-inner">
          <div className="hero-text">
            <h1>{home.title}</h1>
            <p>{home.subtitle}</p>
            {renderAction(true)}
          </div>
          <div className="hero-demo">
            <CallDemo
              activeLine={activeLine}
              isPlaying={isPlaying}
              onTogglePlay={() => setIsPlaying((playing) => !playing)}
            />
          </div>
        </section>
      </div>

      <main>
        <section className="day day-trail">
          <div className="page trail">
            <h2>{home.trail.title}</h2>
            <span className="trail-beacon" aria-hidden="true" />
            <svg className="trail-ground" viewBox="0 0 1180 400" preserveAspectRatio="none" aria-hidden="true">
              <path d="M-3000 240H0C120 240 160 176 295 170S470 112 590 104 770 48 885 40 1060 0 1180 0H4200V20000H-3000Z" />
            </svg>
            <ol className="trail-steps">
              {home.trail.steps.map((step) => (
                <li key={step.name}>
                  <h3>{step.name}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="evidence">
          <div className="page evidence-inner">
            <div className="evidence-text">
              <h2>{home.record.title}</h2>
              <p>{home.record.text}</p>
            </div>
            <div className="evidence-record">
              <FlaggedRecord
                user={home.record.sample.user}
                channel={home.record.sample.channel}
                text={home.record.sample.text}
                reason={home.record.sample.reason}
              />
            </div>
            <ul className="evidence-points">
              {home.record.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="day">
          <div className="page setup">
            <h2>{home.setup.title}</h2>
            <ol className="setup-steps">
              {home.setup.steps.map((step, index) => (
                <li key={step.name}>
                  <span className="setup-number" aria-hidden="true">{index + 1}</span>
                  <div>
                    <h3>{step.name}</h3>
                    <p>{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="setup-chat">
              <p>
                <span className="setup-chat-avatar" aria-hidden="true" />
                <span>
                  <strong>{home.setup.chatUser}</strong>
                  <code>!start</code>
                </span>
              </p>
              <p>
                <EldonMark size={40} />
                <span>
                  <strong>Eldon</strong>
                  <span lang="pt-BR">{home.setup.chatReply}</span>
                </span>
              </p>
            </div>
          </div>
        </section>
      </main>

      <section className="closing">
        <div className="closing-beacon">
          <HillScene />
        </div>
        <div className="page closing-inner">
          <h2>{home.closing.title}</h2>
          <p>{home.closing.text}</p>
          {isLogged ? (
            renderAction(true)
          ) : (
            <a className="button button-primary button-large" href={inviteUrl()} target="_blank" rel="noreferrer">
              {home.closing.cta}
            </a>
          )}
        </div>
        <footer className="page footer">
          <span>Eldon. {home.footer}</span>
          <a href="https://github.com/pedrolgr/eldon.ai">{home.source}</a>
        </footer>
      </section>
    </>
  );
}
