import React from "react";
import { DateTime } from "luxon";

function formatted(text: string, at: number, names = {}) {
  return text
    ?.split(/(<@\d+>|~~[^\n]+?~~|<t:\d+:[fR]>|\*\*[^\n]+?\*\*)/g)
    .map((part, i) => {
      const id = part.match(/^<@(\d+)>$/)?.[1];
      if (id && names[id])
        return (
          <span className="discordTag" key={i}>
            @{names[id]}
          </span>
        );
      if (part.startsWith("~~") && part.endsWith("~~"))
        return <s key={i}>{formatted(part.slice(2, -2), at, names)}</s>;
      if (part.startsWith("**") && part.endsWith("**"))
        return <b key={i}>{formatted(part.slice(2, -2), at, names)}</b>;
      const match = part.match(/^<t:(\d+):([fR])>$/);
      if (!match) return part;
      const date = DateTime.fromSeconds(Number(match[1]));
      return (
        <time key={i} title={date.toLocaleString(DateTime.DATETIME_FULL)}>
          {match[2] === "R"
            ? date.toRelative({ base: DateTime.fromMillis(at) })
            : date.toLocaleString(DateTime.DATETIME_MED)}
        </time>
      );
    });
}

export function DiscordCard({ message, at }) {
  const { embed, image, buttons } = message;
  const accent = "#" + embed.color.toString(16).padStart(6, "0");
  const rows: any[][] = [];
  let row = [];
  for (const field of embed.fields) {
    if (field.name === "\u200b") {
      row = [];
      continue;
    }
    if (!field.inline) {
      rows.push([field]);
      row = [];
      continue;
    }
    if (!row.length || row.length === 3) {
      row = [];
      rows.push(row);
    }
    row.push(field);
  }
  return (
    <div
      className="discord"
      style={{ "--accent": accent } as React.CSSProperties}
    >
      <strong>
        <img src="/oracle-logo.png" width="26" alt="" />
        Oracle <em>APP</em>
      </strong>
      {message.content && (
        <div className="pingLine">
          {formatted(message.content, at, message.memberNames)}
        </div>
      )}
      <article>
        <div className="dcAuthor">
          <img src={embed.author.icon_url || "/oracle-logo.png"} alt="" />
          {embed.author.name}
        </div>
        <h3>{embed.title || "Untitled event"}</h3>
        {embed.description && (
          <div className="dcDescription">
            {formatted(embed.description, at)}
          </div>
        )}
        {rows.map((group, i) => (
          <div key={i} className="dcRow">
            {group.map((f, index) => (
              <div key={index}>
                <b>{f.name}</b>
                {formatted(f.value, at, message.memberNames)}
              </div>
            ))}
          </div>
        ))}
        {image && <img className="dcBanner" src={image} alt="Event artwork" />}
        <small>{embed.footer.text}</small>
      </article>
      {!!buttons.length && (
        <div className="dcButtons">
          {buttons.map((b, i) => (
            <a key={i} href={b.url} target="_blank" rel="noreferrer">
              {b.emoji.name} {b.label} ↗
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
