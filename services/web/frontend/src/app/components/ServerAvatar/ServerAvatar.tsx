import "./ServerAvatar.css";

interface ServerAvatarProps {
  name: string;
  iconUrl: string | null;
  size?: number;
  muted?: boolean;
}

function getInitials(name: string) {
  // Short connectors ("do", "of") say little about the server.
  const words = name.trim().split(/\s+/).filter((word) => !/^(d[aeo]s?|e|of|the)$/i.test(word));
  return words.slice(0, 2).map((word) => Array.from(word)[0]).join("").toUpperCase() || "?";
}

export function ServerAvatar({ name, iconUrl, size = 56, muted = false }: ServerAvatarProps) {
  const style = { width: size, height: size, fontSize: size * 0.36 };

  return iconUrl ? (
    <img className="server-avatar" src={iconUrl} alt="" style={style} />
  ) : (
    <span className={`server-avatar ${muted ? "is-muted" : ""}`} style={style} aria-hidden="true">
      {getInitials(name)}
    </span>
  );
}
