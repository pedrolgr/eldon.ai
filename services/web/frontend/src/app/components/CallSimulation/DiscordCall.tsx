import "./DiscordCall.css";
import type { CSSProperties } from "react";
import { useLocale } from "../../hooks/useLocale";
import { EldonMark } from "../EldonMark/EldonMark";
import { DiscordIcon } from "./DiscordIcon";
import { PersonAvatar } from "./PersonAvatar";

interface DiscordCallProps {
  line: number;
  talking: boolean;
}

/** A look-alike of a Discord voice call. Purely visual: the parent hides it from assistive technology. */
export function DiscordCall({ line, talking }: DiscordCallProps) {
  const { copy } = useLocale();
  const demo = copy.home.demo;
  const { who, text } = demo.lines[line];
  const speaker = talking ? who : null;

  return (
    <div className="discord">
      <div className="discord-titlebar">Discord</div>

      <div className="discord-rail">
        <span className="rail-server is-active"><DragonGlyph /></span>
        <span className="rail-server">RPG</span>
        <span className="rail-server">CF</span>
        <span className="rail-server has-news">GE</span>
        <span className="rail-server rail-add"><DiscordIcon name="plus" /></span>
      </div>

      <div className="discord-sidebar">
        <div className="sidebar-server">
          {demo.server}
          <DiscordIcon name="chevron" size={16} />
        </div>
        <div className="sidebar-channels">
          <span className="sidebar-group">{demo.textGroup}</span>
          {demo.textChannels.map((channel, index) => (
            <span key={channel} className={`sidebar-channel ${index === 0 ? "is-unread" : ""}`}>
              <DiscordIcon name="hash" size={17} />
              {channel}
            </span>
          ))}
          <span className="sidebar-group">{demo.voiceGroup}</span>
          <span className="sidebar-channel is-active">
            <DiscordIcon name="speaker" size={17} />
            {demo.channel}
          </span>
          {demo.people.map((name, person) => (
            <span key={name} className={`sidebar-member ${speaker === person ? "is-speaking" : ""}`}>
              <span className="member-avatar"><PersonAvatar person={person} /></span>
              {name}
            </span>
          ))}
          <span className="sidebar-member">
            <span className="member-avatar"><EldonMark size={22} /></span>
            Eldon.AI
            <DiscordIcon name="micOff" size={14} />
          </span>
          <span className="sidebar-channel">
            <DiscordIcon name="speaker" size={17} />
            AFK
          </span>
        </div>
        <div className="sidebar-connection">
          <strong>{demo.connected}</strong>
          <span>{demo.channel} / {demo.server}</span>
        </div>
        <div className="sidebar-user">
          <span className="member-avatar"><PersonAvatar person={0} /></span>
          <span className="user-name">
            <strong>{demo.people[0]}</strong>
            <span>Online</span>
          </span>
          <DiscordIcon name="mic" size={17} />
          <DiscordIcon name="headphones" size={17} />
        </div>
      </div>

      <div className="discord-main">
        <div className="main-header">
          <DiscordIcon name="speaker" size={19} />
          {demo.channel}
        </div>
        <div className="main-tiles">
          {demo.people.map((name, person) => (
            <div key={name} className={`tile tile-${person} ${speaker === person ? "is-speaking" : ""}`} data-person={person}>
              {who === person ? (
                <p key={line} className={`tile-speech ${talking ? "" : "is-over"}`}>
                  {text.split(" ").map((word, index) => (
                    <span key={index} style={{ "--word": index } as CSSProperties}>{word} </span>
                  ))}
                </p>
              ) : null}
              <span className="tile-avatar"><PersonAvatar person={person} talking={speaker === person} /></span>
              <span className="tile-name">{name}</span>
            </div>
          ))}
          <div className="tile tile-eldon">
            <span className="tile-avatar"><EldonMark size={72} /></span>
            <span className="tile-name">
              <DiscordIcon name="micOff" size={14} />
              Eldon.AI
              <b className="app-tag">APP</b>
            </span>
          </div>
        </div>
        <div className="main-controls">
          <span className="control"><DiscordIcon name="mic" size={20} /></span>
          <span className="control"><DiscordIcon name="camera" size={20} /></span>
          <span className="control"><DiscordIcon name="screen" size={20} /></span>
          <span className="control control-leave"><DiscordIcon name="hangUp" size={22} /></span>
        </div>
      </div>
    </div>
  );
}

function DragonGlyph() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="currentColor">
      <path d="M5 23c1-6 3-8 6-9L5 9l7 1 1-6 4 6c4 1 7 4 7 8l-6-1-3 1c4 1 5 3 5 5Z" />
    </svg>
  );
}
