import React, { useEffect, useState } from "react";
import { X, Search } from "lucide-react";
import { ranks, placeLabel } from "../podium.mjs";

export function FormatFields({ value, onChange, results = false }) {
  const format = value.format || "";
  return (
    <div className="full formatFields">
      <label>
        Event format
        <select
          value={format}
          onChange={(e) =>
            onChange({
              ...value,
              format: e.target.value,
              places: e.target.value ? value.places || "1" : "",
              ...(results
                ? { winner: "", second: "", third: "", members: {} }
                : {}),
            })
          }
        >
          {!results && <option value="">No podium</option>}
          <option>Individual</option>
          <option>Team</option>
        </select>
      </label>
      {format && (
        <label>
          Awarded places
          <select
            value={value.places || "1"}
            onChange={(e) => onChange({ ...value, places: e.target.value })}
          >
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {placeLabel(n)}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
function MemberPicker({ label, people, onChange, search, team }) {
  const [query, Q] = useState(""),
    [list, L] = useState<any[]>([]),
    [hint, H] = useState("");
  useEffect(() => {
    let live = true;
    L([]);
    H("");
    if (query.trim().length < 2) return;
    const timer = setTimeout(async () => {
      H("Searching…");
      try {
        const items = await search("members", { query });
        if (live) {
          L(items);
          H(items.length ? "" : "No matches. Try a Discord user ID.");
        }
      } catch (err) {
        if (live) H(err.message);
      }
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query]);
  return (
    <div className="memberPicker">
      <span className="fieldLabel">
        {team ? "Team members" : "Discord member"}
      </span>
      {people.length > 0 && (
        <div className="memberChips">
          {people.map((m) => (
            <button
              key={m.id}
              title={m.id}
              aria-label={"Remove " + m.name}
              onClick={() => onChange(people.filter((p) => p.id !== m.id))}
            >
              @{m.name}
              <X />
            </button>
          ))}
        </div>
      )}
      {(team || !people.length) && (
        <>
          <div className="memberSearch">
            <Search />
            <input
              autoComplete="off"
              aria-label={label + " Discord search"}
              placeholder="Search by name or paste a user ID"
              value={query}
              onChange={(e) => Q(e.target.value)}
            />
          </div>
          {hint && <small>{hint}</small>}
          {list.length > 0 && (
            <div className="memberList">
              {list.map((m) => (
                <button
                  key={m.id}
                  disabled={people.some((p) => p.id === m.id)}
                  onClick={() => {
                    onChange([...people, m]);
                    Q("");
                    L([]);
                  }}
                >
                  <span>{m.name}</span>
                  <small>@{m.username}</small>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function Podium({ value, onChange, search, demo }) {
  const team = value.format === "Team";
  const active = ranks.slice(0, Number(value.places));
  const count = active.reduce(
    (n, r) => n + (value.members[r.key]?.length || 0),
    0,
  );
  return (
    <>
      <FormatFields results value={value} onChange={onChange} />
      <small className="full">
        {team
          ? "Enter each team name and select its members."
          : "Choose a Discord member for each place, or enter a display name."}{" "}
        {demo
          ? "Demo members include Asha, Dev, Sam, Maya, Noor and Leo."
          : "Search by username or server nickname. You can also paste a Discord mention."}
      </small>
      {active.map(({ key, label }) => (
        <div className="full placement" key={value.format + key}>
          <h3>{label}</h3>
          <div className="rankInputs">
            <label>
              {team ? "Team name" : "Display name (optional)"}
              <input
                aria-label={label + (team ? " team name" : " display name")}
                maxLength={200}
                value={value[key] || ""}
                onChange={(e) => onChange({ ...value, [key]: e.target.value })}
              />
            </label>
            <MemberPicker
              team={team}
              search={search}
              label={label}
              people={value.members[key] || []}
              onChange={(people) =>
                onChange({
                  ...value,
                  members: { ...value.members, [key]: people },
                })
              }
            />
          </div>
        </div>
      ))}
      {count > 0 && (
        <label className="full notifyMembers">
          <input
            type="checkbox"
            checked={value.notify}
            onChange={(e) => onChange({ ...value, notify: e.target.checked })}
          />{" "}
          Notify selected members ({count})
          <small>
            {value.notify
              ? "Oracle will also tag them above the card to send Discord notifications."
              : "Mentions will appear only inside the results card."}
          </small>
        </label>
      )}
    </>
  );
}
