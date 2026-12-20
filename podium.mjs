export const ranks = [
  { key: "winner", label: "🥇 1st place" },
  { key: "second", label: "🥈 2nd place" },
  { key: "third", label: "🥉 3rd place" },
];
export function placeLabel(n) {
  return ["", "1st only", "1st & 2nd", "1st, 2nd & 3rd"][Number(n)] || "";
}
export function initialResults(e) {
  return {
    format: e.format || "Individual",
    places: e.places || "1",
    members: {},
    notify: true,
  };
}
export function normalizeResults(e, raw) {
  const format = raw.format || e.format || "Individual";
  const places = Number(
    raw.places || e.places || (raw.third ? 3 : raw.second ? 2 : 1),
  );
  if (!["Individual", "Team"].includes(format) || ![1, 2, 3].includes(places))
    throw Error("Choose an event format and one to three places.");
  const out = { format, places, notify: raw.notify === true, members: {} };
  const used = new Set();
  for (const { key, label } of ranks.slice(0, places)) {
    const name = String(raw[key] || "").trim();
    const people = raw.members?.[key] || [];
    if (
      !Array.isArray(people) ||
      (format === "Individual" && people.length > 1)
    )
      throw Error("Choose one participant per individual place.");
    if (!name && (!people.length || format === "Team"))
      throw Error(
        label +
          " needs " +
          (format === "Team" ? "a team name." : "a name or Discord member."),
      );
    if (name.length > 200 || /[\r\n]|<@/.test(name))
      throw Error("Use a single name and add mentions with the member picker.");
    out[key] = name;
    out.members[key] = people.map((m) => {
      if (typeof m?.id !== "string" || !/^\d{17,20}$/.test(m.id))
        throw Error("Choose a valid Discord member.");
      if (used.has(m.id))
        throw Error("Each Discord member can only be listed once.");
      used.add(m.id);
      return {
        id: m.id,
        name: String(m.name || m.id).slice(0, 80),
        username: String(m.username || "").slice(0, 80),
      };
    });
  }
  for (const key of ["teams", "mentions", "final", "photo"])
    out[key] = String(raw[key] || "");
  return out;
}
export function resultRows(extra) {
  const count = Number(
    extra.places || (extra.third ? 3 : extra.second ? 2 : 1),
  );
  return ranks.slice(0, count).map(({ key, label }) => {
    const people = extra.members?.[key] || [];
    const tags = people.map((m) => "<@" + m.id + ">").join(" ");
    return {
      label,
      people,
      value: [extra[key], tags]
        .filter(Boolean)
        .join(extra.format === "Team" ? "\n" : " · "),
    };
  });
}
