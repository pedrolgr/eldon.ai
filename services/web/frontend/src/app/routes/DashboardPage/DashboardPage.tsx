import "./DashboardPage.css";
import { Link } from "react-router";
import DiscordButtonAuth from "../../components/DiscordButtonAuth/DiscordButtonAuth";
import { EldonMark } from "../../components/EldonMark/EldonMark";
import { ServerAvatar } from "../../components/ServerAvatar/ServerAvatar";
import { TopBar } from "../../components/TopBar/TopBar";
import { useAuth } from "../../hooks/useAuth";
import { useLocale } from "../../hooks/useLocale";
import { inviteUrl } from "../../services/api";

export function DashboardPage() {
  const { servers, serversLoading, isLogged, logout } = useAuth();
  const { copy } = useLocale();
  const t = copy.dashboard;

  const watched = servers.filter((server) => server.isBotActive);
  const unwatched = servers.filter((server) => !server.isBotActive);

  const renderList = (title: string, list: typeof servers) =>
    list.length === 0 ? null : (
      <section className="server-group">
        <h2>{title}</h2>
        <ul>
          {list.map((server) => (
            <li key={server.id} className="server-row">
              <ServerAvatar name={server.name} iconUrl={server.icon_url} muted={!server.isBotActive} />
              <div className="server-row-text">
                <h3>{server.name}</h3>
                <p>{server.owner ? t.owner : t.manager}</p>
              </div>
              <div className="server-row-actions">
                {server.isBotActive ? (
                  <Link to={`/dashboard/${server.id}`} className="button button-primary" aria-label={`${t.open} ${server.name}`}>
                    {t.open}
                  </Link>
                ) : (
                  <>
                    <Link to={`/dashboard/${server.id}`} className="server-row-link" aria-label={`${t.settings}: ${server.name}`}>
                      {t.settings}
                    </Link>
                    <a href={inviteUrl(server.id)} target="_blank" rel="noreferrer" className="button button-quiet">
                      {t.add}
                    </a>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    );

  const renderContent = () => {
    if (serversLoading) {
      return (
        <div role="status">
          <span className="visually-hidden">{t.loading}</span>
          <div className="server-skeleton" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
      );
    }

    if (servers.length === 0) {
      return (
        <div className="notice">
          <EldonMark size={96} />
          <h2>{isLogged ? t.emptyTitle : t.signedOutTitle}</h2>
          <p>{isLogged ? t.emptyText : t.signedOutText}</p>
          {isLogged ? null : <DiscordButtonAuth />}
        </div>
      );
    }

    return (
      <>
        {renderList(t.watchedTitle, watched)}
        {renderList(t.unwatchedTitle, unwatched)}
      </>
    );
  };

  return (
    <>
      <TopBar>
        {isLogged ? (
          <button type="button" className="button button-quiet" onClick={logout}>
            {copy.common.logout}
          </button>
        ) : null}
      </TopBar>
      <main className="page dashboard">
        <header className="dashboard-head">
          <div>
            <h1>{t.title}</h1>
            {servers.length > 0 ? (
              <p className="dashboard-counts">
                <span className="is-watched">{t.watched(watched.length)}</span>
                <span>{t.unwatched(unwatched.length)}</span>
              </p>
            ) : null}
          </div>
          {servers.length > 0 ? (
            <a className="button button-quiet" href={inviteUrl()} target="_blank" rel="noreferrer">
              {copy.common.invite}
            </a>
          ) : null}
        </header>
        {renderContent()}
      </main>
    </>
  );
}
