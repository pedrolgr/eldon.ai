import "./HomePage.css";
import { CallSimulation } from "../../components/CallSimulation/CallSimulation";
import { TextChannel } from "../../components/CallSimulation/TextChannel";
import { GitHubLink } from "../../components/GitHubLink/GitHubLink";
import { HillWatch } from "../../components/HillWatch/HillWatch";
import { NightRidge } from "../../components/NightRidge/NightRidge";
import { PhraseStream } from "../../components/PhraseStream/PhraseStream";
import { PhraseTrail } from "../../components/PhraseTrail/PhraseTrail";
import { SetupDemo } from "../../components/SetupDemo/SetupDemo";
import { TopBar } from "../../components/TopBar/TopBar";
import { useLocale } from "../../hooks/useLocale";

export function HomePage() {
  const { copy } = useLocale();
  const { home } = copy;

  const guide = (
    <GitHubLink toGuide className="button button-primary button-large">{home.guide}</GitHubLink>
  );

  return (
    <>
      <div className="hero">
        <TopBar>
          <GitHubLink className="button button-quiet">GitHub</GitHubLink>
        </TopBar>
        <section className="page hero-inner">
          <div className="hero-text">
            <h1>{home.title}</h1>
            <p>{home.subtitle}</p>
            {guide}
          </div>
          <CallSimulation />
        </section>
      </div>

      <main>
        <section className="people">
          <div className="page people-inner">
            <h2 className="rise">{home.people.title}</h2>
            {home.people.groups.map((group) => (
              <div key={group.name} className="rise">
                <h3>{group.name}</h3>
                <p>{group.text}</p>
              </div>
            ))}
          </div>
          <PhraseStream />
        </section>

        <section className="day day-trail">
          <PhraseTrail />
        </section>

        <section className="evidence">
          <div className="page evidence-inner">
            <div className="evidence-text rise">
              <h2>{home.record.title}</h2>
              <p>{home.record.text}</p>
            </div>
            <div className="evidence-chat">
              <TextChannel />
            </div>
            <ul className="evidence-points">
              {home.record.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>
        </section>

        <NightRidge />

        <section className="day">
          <div className="page setup">
            <div className="setup-head rise">
              <h2>{home.setup.title}</h2>
              <p>{home.setup.text}</p>
            </div>
            <SetupDemo />
            {guide}
          </div>
          <div className="page questions">
            <h2>{home.questions.title}</h2>
            <dl>
              {home.questions.items.map((item) => (
                <div key={item.question}>
                  <dt>{item.question}</dt>
                  <dd>{item.answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <section className="closing">
        <HillWatch />
        <div className="page closing-inner">
          <h2>{home.closing.title}</h2>
          <p>{home.closing.text}</p>
          {guide}
        </div>
        <footer className="page footer">
          <span>Eldon. {home.footer}</span>
          <GitHubLink className="source-link">{home.source}</GitHubLink>
        </footer>
      </section>
    </>
  );
}
