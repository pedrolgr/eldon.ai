import "./ServerPage.css";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { Link, useParams } from "react-router";
import { ClipPlayer } from "../../components/ClipPlayer/ClipPlayer";
import { EldonMark } from "../../components/EldonMark/EldonMark";
import { FlaggedRecord } from "../../components/FlaggedRecord/FlaggedRecord";
import { Icon } from "../../components/Icon/Icon";
import { ServerAvatar } from "../../components/ServerAvatar/ServerAvatar";
import { TopBar } from "../../components/TopBar/TopBar";
import { useAuth } from "../../hooks/useAuth";
import { useLocale } from "../../hooks/useLocale";

interface ServerChannel {
  id: string;
  name: string;
  type: number;
  position?: number | null;
  parentId?: string | null;
}

interface ServerFormState {
  name: string;
  discordServerId: string;
  discordChannelId: string;
  discordChannelName: string;
  botActive: boolean;
}

interface PersistedServerSettings {
  id: string;
  name: string;
  discordServerId: string;
  discordChannelId: string | null;
  discordChannelName: string | null;
  botActive: boolean;
  botAddedAt: string | null;
  updatedAt: string;
}

interface FlaggedMessage {
  id: string;
  discordUserId: string;
  discordUsername: string;
  discordChannelId: string;
  originalText: string;
  reason: string | null;
  reviewed: boolean;
  reviewedAt: string | null;
  createdAt: string;
}

type SaveStatus = "idle" | "saving" | "success" | "error";

export function ServerPage() {
  const { serverId } = useParams();
  const { servers, serversLoading } = useAuth();
  const { locale, copy } = useLocale();
  const t = copy.server;
  const baseURL = import.meta.env.VITE_API_URL;

  const server = useMemo(() => {
    if (!serverId) return null;
    return servers.find((item) => item.id === serverId) ?? null;
  }, [serverId, servers]);

  const [formState, setFormState] = useState<ServerFormState>({
    name: "",
    discordServerId: "",
    discordChannelId: "",
    discordChannelName: "",
    botActive: false,
  });

  const [channels, setChannels] = useState<ServerChannel[]>([]);
  const [channelsLoading, setChannelsLoading] = useState(false);
  const [channelsError, setChannelsError] = useState(false);
  const [savedSettings, setSavedSettings] = useState<PersistedServerSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsError, setSettingsError] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [flaggedMessages, setFlaggedMessages] = useState<FlaggedMessage[]>([]);
  const [flaggedLoading, setFlaggedLoading] = useState(false);
  const [flaggedError, setFlaggedError] = useState(false);
  const [flaggedRefreshToken, setFlaggedRefreshToken] = useState(0);

  useEffect(() => {
    if (!server) return;
    setFormState({
      name: server.name,
      discordServerId: server.id,
      discordChannelId: "",
      discordChannelName: "",
      botActive: server.isBotActive,
    });
  }, [server]);

  useEffect(() => {
    if (!serverId || !baseURL || !server) return;
    let isActive = true;

    const fetchServerSettings = async () => {
      setSettingsLoading(true);
      setSettingsError(false);

      try {
        const response = await fetch(`${baseURL}/api/server/${serverId}`, {
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error("Failed to fetch server settings");
        }

        const data = (await response.json()) as PersistedServerSettings | null;
        if (!isActive) return;

        setSavedSettings(data);
        setFormState({
          name: data?.name ?? server.name,
          discordServerId: data?.discordServerId ?? server.id,
          discordChannelId: data?.discordChannelId ?? "",
          discordChannelName: data?.discordChannelName ?? "",
          botActive: data?.botActive ?? server.isBotActive,
        });
      } catch (error) {
        if (!isActive) return;

        console.error("Failed to fetch server settings:", error);
        setSavedSettings(null);
        setSettingsError(true);
      } finally {
        if (isActive) {
          setSettingsLoading(false);
        }
      }
    };

    fetchServerSettings();

    return () => {
      isActive = false;
    };
  }, [baseURL, server, serverId]);

  useEffect(() => {
    if (!serverId || !baseURL) return;
    let isActive = true;

    const fetchChannels = async () => {
      setChannelsLoading(true);
      setChannelsError(false);
      try {
        const response = await fetch(`${baseURL}/api/server/${serverId}/channels`, {
          credentials: "include",
        });
        if (!response.ok) {
          throw new Error("Failed to fetch channels");
        }
        const data = await response.json();
        if (!isActive) return;
        setChannels(Array.isArray(data) ? data : []);
      } catch (error) {
        if (!isActive) return;
        console.error("Failed to fetch channels:", error);
        setChannels([]);
        setChannelsError(true);
      } finally {
        if (isActive) {
          setChannelsLoading(false);
        }
      }
    };

    fetchChannels();

    return () => {
      isActive = false;
    };
  }, [baseURL, serverId]);

  useEffect(() => {
    if (!serverId || !baseURL) return;
    let isActive = true;

    const fetchFlaggedMessages = async () => {
      setFlaggedLoading(true);
      setFlaggedError(false);

      try {
        const response = await fetch(`${baseURL}/api/server/${serverId}/flagged-messages`, {
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error("Failed to fetch flagged messages");
        }

        const data = await response.json();

        if (!isActive) {
          return;
        }

        setFlaggedMessages(Array.isArray(data) ? data : []);
      } catch (error) {
        if (!isActive) {
          return;
        }

        console.error("Failed to fetch flagged messages:", error);
        setFlaggedMessages([]);
        setFlaggedError(true);
      } finally {
        if (isActive) {
          setFlaggedLoading(false);
        }
      }
    };

    fetchFlaggedMessages();

    return () => {
      isActive = false;
    };
  }, [baseURL, flaggedRefreshToken, serverId]);

  const handleChannelSelect = (event: ChangeEvent<HTMLSelectElement>) => {
    const channelId = event.target.value;
    const selected = channels.find((channel) => channel.id === channelId);
    setSaveStatus("idle");
    setSaveMessage(null);
    setFormState((prev) => ({
      ...prev,
      discordChannelId: channelId,
      discordChannelName: selected?.name ?? "",
    }));
  };

  const handleSaveSettings = async () => {
    if (!serverId || !baseURL) {
      setSaveStatus("error");
      setSaveMessage(t.post.noApi);
      return;
    }

    setSaveStatus("saving");
    setSaveMessage(null);

    try {
      const response = await fetch(`${baseURL}/api/server/${serverId}/settings`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          name: formState.name,
          discordChannelId: formState.discordChannelId || null,
          discordChannelName: formState.discordChannelName || null,
        }),
      });

      const data = (await response.json().catch(() => null)) as PersistedServerSettings | { message?: string } | null;

      if (!response.ok) {
        const message = data && typeof data === "object" && "message" in data && typeof data.message === "string"
          ? data.message
          : t.post.saveError;

        throw new Error(message);
      }

      const nextSettings = data as PersistedServerSettings;

      setSavedSettings(nextSettings);
      setSettingsError(false);
      setFormState((prev) => ({
        ...prev,
        name: nextSettings.name ?? prev.name,
        discordServerId: nextSettings.discordServerId ?? prev.discordServerId,
        discordChannelId: nextSettings.discordChannelId ?? "",
        discordChannelName: nextSettings.discordChannelName ?? "",
        botActive: nextSettings.botActive,
      }));
      setSaveStatus("success");
      setSaveMessage(
        nextSettings.discordChannelId
          ? t.post.saved
          : t.post.cleared,
      );
    } catch (error) {
      console.error("Failed to save server settings:", error);
      setSaveStatus("error");
      setSaveMessage(
        error instanceof Error
          ? error.message
          : t.post.saveError,
      );
    }
  };

  const renderNotice = (title: string, text?: string) => (
    <>
      <TopBar />
      <main className="page server">
        <section className="notice">
          <EldonMark size={96} />
          <h1>{title}</h1>
          {text ? <p>{text}</p> : null}
          <Link to="/dashboard" className="button button-quiet">
            {t.backToDashboard}
          </Link>
        </section>
      </main>
    </>
  );

  if (!serverId) return renderNotice(t.invalidTitle, t.invalidText);
  if (serversLoading) return renderNotice(t.loadingTitle);
  if (!server) return renderNotice(t.notFoundTitle, t.notFoundText);

  const formatDateTime = (value: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(new Date(value));

  const getChannelName = (channelId: string) =>
    channels.find((channel) => channel.id === channelId)?.name ?? channelId;

  const isSaving = saveStatus === "saving";
  const channelPlaceholder = channelsLoading
    ? t.post.loadingChannels
    : channels.length === 0
      ? t.post.noChannels
      : t.post.placeholder;
  const channelHint = channelsError
    ? t.post.channelsError
    : !channelsLoading && channels.length === 0
      ? t.post.noChannelsHint
      : t.post.hint;
  const feedback = saveMessage ?? (settingsError ? t.post.settingsError : null);
  const feedbackIsError = saveStatus === "error" || (settingsError && !saveMessage);

  const details = [
    { label: t.details.addedAt, value: savedSettings?.botAddedAt ? formatDateTime(savedSettings.botAddedAt) : null },
    { label: t.details.updatedAt, value: savedSettings?.updatedAt ? formatDateTime(savedSettings.updatedAt) : null },
    { label: t.details.serverId, value: formState.discordServerId, isId: true },
    { label: t.details.channelId, value: formState.discordChannelId, isId: true },
    { label: t.details.internalId, value: savedSettings?.id, isId: true },
  ];

  const renderFlagged = () => {
    if (flaggedLoading && flaggedMessages.length === 0) {
      return <p className="flagged-note" role="status">{t.flagged.loading}</p>;
    }

    if (flaggedError) {
      return <p className="flagged-note is-error" role="alert">{t.flagged.error}</p>;
    }

    if (flaggedMessages.length === 0) {
      return (
        <div className="flagged-empty">
          <EldonMark size={88} />
          <div>
            <h3>{t.flagged.emptyTitle}</h3>
            <p>{t.flagged.emptyText}</p>
          </div>
        </div>
      );
    }

    return (
      <ul className="flagged-list" aria-busy={flaggedLoading}>
        {flaggedMessages.map((message) => (
          <li key={message.id}>
            <FlaggedRecord
              user={message.discordUsername}
              userId={message.discordUserId}
              channel={getChannelName(message.discordChannelId)}
              when={<time dateTime={message.createdAt}>{formatDateTime(message.createdAt)}</time>}
              text={message.originalText}
              reason={message.reason}
              reviewed={message.reviewed}
            >
              <ClipPlayer src={`${baseURL}/api/server/${serverId}/flagged-messages/${message.id}/audio`} />
            </FlaggedRecord>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <>
      <TopBar />
      <main className="page server">
        <Link to="/dashboard" className="server-back">
          <Icon name="back" size={18} />
          {t.back}
        </Link>

        <header className="server-head">
          <ServerAvatar name={server.name} iconUrl={server.icon_url} size={72} />
          <div>
            <h1>{server.name}</h1>
            <p className={`server-status ${formState.botActive ? "is-active" : ""}`}>
              {formState.botActive ? t.active : t.inactive}
            </p>
          </div>
        </header>

        <div className="server-layout">
          <section className="flagged">
            <header className="flagged-head">
              <h2>{t.flagged.title}</h2>
              {flaggedMessages.length > 0 ? <span>{t.flagged.count(flaggedMessages.length)}</span> : null}
              <button
                type="button"
                className="button button-quiet"
                onClick={() => setFlaggedRefreshToken((previous) => previous + 1)}
                disabled={flaggedLoading || !baseURL}
              >
                <Icon name="refresh" size={18} />
                {flaggedLoading ? t.flagged.refreshing : t.flagged.refresh}
              </button>
            </header>
            {renderFlagged()}
          </section>

          <aside className="post">
            <h2>{t.post.title}</h2>
            <label htmlFor="server-channel">{t.post.channel}</label>
            <div className="post-select">
              <Icon name="voice" />
              <select
                id="server-channel"
                value={formState.discordChannelId}
                onChange={handleChannelSelect}
                disabled={channelsLoading || settingsLoading || channels.length === 0}
                aria-describedby="server-channel-hint"
              >
                <option value="">{channelPlaceholder}</option>
                {channels.map((channel) => (
                  <option key={channel.id} value={channel.id}>
                    {channel.name}
                  </option>
                ))}
              </select>
              <Icon name="chevron" />
            </div>
            <p id="server-channel-hint" className={`post-hint ${channelsError ? "is-error" : ""}`}>
              {channelHint}
            </p>
            <button
              type="button"
              className="button button-primary"
              onClick={handleSaveSettings}
              disabled={isSaving || settingsLoading || channelsLoading}
            >
              {isSaving ? t.post.saving : t.post.save}
            </button>
            <p className={`post-feedback ${feedbackIsError ? "is-error" : ""}`} role="status">
              {feedback}
            </p>

            <details className="post-details">
              <summary>{t.details.title}</summary>
              <dl>
                {details.map(({ label, value, isId }) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd className={isId && value ? "is-id" : ""}>{value || t.details.none}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </aside>
        </div>
      </main>
    </>
  );
}
