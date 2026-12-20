import { placeLabel, resultRows } from "./podium.mjs";
import { DateTime } from "luxon";
export const zone = "Asia/Kolkata";
export const categories = [
  "Competition",
  "Workshop",
  "Hackathon",
  "Gaming",
  "Social",
  "Other",
];
export const states = [
  "Draft",
  "Scheduled",
  "Registration Open",
  "Registration Closed",
  "Ongoing",
  "Completed",
  "Cancelled",
];
export const fields = {
  title: "Event title",
  summary: "Short description",
  description: "Full description",
  banner: "Banner",
  category: "Category",
  mode: "Event mode",
  format: "Event format",
  places: "Awarded places",
  venue: "Venue or meeting link",
  start: "Event start",
  end: "Event end",
  zone: "Time zone",
  open: "Registration start date & time",
  close: "Registration deadline",
  form: "Google Forms URL",
  overviewUrl: "Full overview PDF (Google Drive URL)",
  registration: "Registration",
  limit: "Participant limit",
  instructions: "Registration instructions",
  prizes: "Prizes and rewards",
  eligibility: "Eligibility",
  rules: "Rules and guidelines",
  organizer: "Organizer",
  links: "Resources",
  override: "Status",
  participants: "Registered participants",
};
export const medals = {
  winner: "Winner",
  second: "Runner-up",
  third: "Third place",
  teams: "Teams or participants",
  mentions: "Special mentions",
  final: "Final announcement",
};
export const defaults = {
  opening: 0,
  deadline: 1440,
  closure: 0,
  day: 1440,
  hour: 60,
  begin: 0,
  finish: 0,
};
export const labels = {
  publish: "Event announcement",
  opening: "Registration opens",
  deadline: "Registration reminder",
  closure: "Registration closes",
  day: "Event reminder",
  hour: "Event reminder",
  begin: "Event starts",
  finish: "Event ends",
  update: "Event update",
  results: "Event results",
};
export const time = (e, k) =>
  e[k] ? DateTime.fromISO(e[k], { zone: e.zone }).toMillis() : 0;
export function registration(e, t = Date.now()) {
  if (e.registration === "Not Required") return "";
  if (
    e.registration === "Closed" ||
    (time(e, "close") && t >= time(e, "close")) ||
    t >= time(e, "start")
  )
    return "Closed";
  return t < time(e, "open") ? "Upcoming" : "Open";
}
export function status(e, t = Date.now()) {
  if (!e.published) return e.publication ? "Scheduled" : "Draft";
  if (e.override === "Registration Open" && registration(e, t) !== "Open")
    return t >= time(e, "end")
      ? "Completed"
      : t >= time(e, "start")
        ? "Ongoing"
        : "Registration Closed";
  if (e.override) return e.override;
  if (t >= time(e, "end")) return "Completed";
  if (t >= time(e, "start")) return "Ongoing";
  const r = registration(e, t);
  return r === "Open" || r === "Closed" ? "Registration " + r : "Scheduled";
}
export function plan(e, now = Date.now()) {
  if (!e.published || ["Cancelled", "Completed"].includes(e.override))
    return [];
  const rows = [];
  for (const [kind, min] of Object.entries(e.reminders)) {
    if (min === null) continue;
    const key =
      { opening: "open", deadline: "close", closure: "close", finish: "end" }[
        kind
      ] || "start";
    if (["open", "close"].includes(key) && e.registration !== "Open") continue;
    const at = time(e, key) - Number(min) * 60000;
    if (at > now && !(kind === "deadline" && at < time(e, "open")))
      rows.push({ kind, at });
  }
  return rows;
}
export function relevant(e, j, t = Date.now()) {
  if (j.kind === "publish")
    return !e.published && j.at === e.publication && t < time(e, "end");
  if (!e.published) return false;
  if (["results", "update"].includes(j.kind)) return true;
  if (["Cancelled", "Completed"].includes(e.override)) return false;
  if (!plan(e, j.at - 1).some((r) => r.at === j.at && r.kind === j.kind))
    return false;
  if (
    ["day", "hour", "deadline"].includes(j.kind) &&
    plan(e, j.at).some((r) => r.at <= t && labels[r.kind] === labels[j.kind])
  )
    return false;
  if (j.kind === "finish") return t < time(e, "end") + 86400000;
  if (j.kind === "begin") return t < time(e, "end");
  if (["opening", "deadline"].includes(j.kind) && registration(e, t) !== "Open")
    return false;
  return t < time(e, "start") || (j.kind === "closure" && t < time(e, "end"));
}
export function changes(a, b) {
  return Object.keys(fields).filter(
    (k) =>
      !["participants", "summary", "description"].includes(k) &&
      (["banner", "form", "overviewUrl", "links"].includes(k)
        ? (a[k] || "") !== (b[k] || "")
        : String(a[k] || "")
            .trim()
            .toLowerCase() !==
          String(b[k] || "")
            .trim()
            .toLowerCase()),
  );
}
export const route = (k) =>
  ({ publish: "announcements", update: "updates", results: "results" })[k] ||
  "reminders";
export const channelNames = {
  announcements: "📣 | announcements",
  "event-news": "📢 | event-news",
  "after-hours": "☕ | after-hours",
  test: "⚡ | test",
  "weekly-challenges": "🎲 | weekly-challenges",
  "event-signups": "📝 | event-signups",
  "help-desk": "💬 | help-desk",
  "hall-of-fame": "👑 | hall-of-fame",
};
// Store the previous instants, including the original time zone, with the job.
export function updateDetails(before, after, note = "") {
  const keys = changes(before, after);
  const previous = {};
  for (const k of ["open", "close", "start", "end"]) {
    if (keys.includes(k) && before[k]) previous[k] = time(before, k);
  }
  return { keys, previous, note: note.trim() };
}
const gold = 0xe6bd76,
  green = 0x42bb84,
  red = 0xe0595e,
  orange = 0xf39741,
  blue = 0x579af5,
  purple = 0x9868f4;
const themes = {
  publish: ["📢", "Event announcement", gold],
  opening: ["📝", "Registration open", green],
  deadline: ["⏳", "Registration reminder", orange],
  closure: ["🔒", "Registration closed", red],
  day: ["⏰", "Event reminder", orange],
  hour: ["⏰", "Starting soon", orange],
  begin: ["🚀", "Event started", purple],
  finish: ["🏁", "Event complete", gold],
  update: ["📌", "Event update", blue],
  cancel: ["❌", "Event cancelled", red],
  results: ["🏆", "Event results", gold],
};
function timestamp(ms, format = "f") {
  return ms > 0 ? "<t:" + Math.floor(ms / 1000) + ":" + format + ">" : "";
}
function webLink(value) {
  if (
    typeof value !== "string" ||
    !/^https?:\/\/[^\s]+$/i.test(value) ||
    value.length > 512
  )
    return false;
  try {
    const u = new URL(value);
    return !u.username && !u.password && u.href.length <= 512;
  } catch {
    return false;
  }
}
export function validOverviewUrl(value) {
  if (!webLink(value)) return false;
  const url = new URL(value);
  if (url.origin !== "https://drive.google.com") return false;
  if (/^\/file\/d\/[\w-]+(?:\/view|\/preview)?\/?$/.test(url.pathname))
    return true;
  return (
    (url.pathname === "/open" || url.pathname === "/uc") &&
    /^[\w-]+$/.test(url.searchParams.get("id") || "")
  );
}
export function packet(
  e,
  kind = "publish",
  extra = {},
  t = Date.now(),
  icon = "",
) {
  const keys = extra.keys || [],
    previous = extra.previous || {};
  const result = kind === "results",
    update = kind === "update",
    cancel = !result && e.override === "Cancelled";
  const reg = registration(e, t);
  const stamp = (k, fmt = "f") => timestamp(time(e, k), fmt);
  const ends =
    e.override === "Completed" ||
    kind === "finish" ||
    (time(e, "end") > 0 && time(e, "end") <= t);
  const opened =
    reg === "Open" && !cancel && !ends && !result && kind !== "closure";
  const registrationChange =
    update &&
    (keys.includes("registration") ||
      (keys.includes("override") &&
        ["Registration Open", "Registration Closed"].includes(e.override)));
  const theme = cancel
    ? "cancel"
    : registrationChange && reg && !ends && reg !== "Upcoming"
      ? opened
        ? "opening"
        : "closure"
      : kind;
  const [symbol, label, color] = themes[theme];
  const list = [],
    buttons = [];
  const add = (name, value, inline = false) => {
    if (value != null && String(value).trim())
      list.push({ name, value: String(value).trim(), inline });
  };
  function pair(a, b) {
    // Discord fits up to three inline fields. A spacer keeps consecutive pairs separate.
    if (!a[1] && !b[1]) return;
    let trailing = 0;
    for (let i = list.length - 1; i >= 0 && list[i].inline; i--) trailing++;
    if (trailing % 3 === 2 && a[1] && b[1]) add("\u200b", "\u200b", true);
    for (const [name, value] of [a, b]) add(name, value, true);
  }
  function link(label, url, emoji) {
    if (!webLink(url) || buttons.length === 5) return false;
    buttons.push({ type: 2, style: 5, label, url, emoji: { name: emoji } });
    return true;
  }
  const button =
    opened &&
    /^https:\/\/(forms\.gle|docs\.google\.com)\//.test(e.form) &&
    webLink(e.form)
      ? e.form
      : "";
  const overview =
    !result && !cancel && kind !== "finish" && validOverviewUrl(e.overviewUrl)
      ? e.overviewUrl
      : "";
  if (overview) link("Full Overview", overview, "📄");
  if (button) link("Register now", button, "📝");
  function resources() {
    const lines = (e.links || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    let count = 0;
    const rest = lines.filter((s) => {
      if (!link(count ? "Resource " + (count + 1) : "Resources", s, "📚"))
        return true;
      count++;
      return false;
    });
    add("📚 Resources", rest.join("\n"));
  }
  const regLabel =
    reg === "Open"
      ? "🟢 Registration open"
      : reg === "Upcoming"
        ? "🔜 Registration upcoming"
        : reg === "Closed"
          ? "🔒 Registration closed"
          : "";
  const details = () =>
    pair(["📅 Starts", stamp("start")], ["🏁 Ends", stamp("end")]);
  const deadline = (includeStart = false) => {
    if (!reg || reg === "Closed") return;
    if ((includeStart || reg === "Upcoming") && stamp("open"))
      add(
        "📝 Registration starts",
        stamp("open") + (reg === "Upcoming" ? " · " + stamp("open", "R") : ""),
      );
    if (stamp("close"))
      add(
        "⏳ Registration deadline",
        stamp("close") + " · " + stamp("close", "R"),
      );
  };
  const venue = () => add("📍 Venue", e.venue);
  let description = "",
    image = "";
  let content = "",
    users = [],
    memberNames = {};
  if (cancel) {
    description =
      extra.note ||
      "This event has been cancelled. Please disregard earlier reminders.";
    add("📅 Previously scheduled", timestamp(previous.start) || stamp("start"));
  } else if (result) {
    const rows = resultRows(extra).filter((r) => r.value);
    description =
      rows.length === 1 && extra.format !== "Team"
        ? "Congratulations to our winner!"
        : "Congratulations to our winners!";
    for (const row of rows) {
      add(row.label, row.value);
      for (const m of row.people) memberNames[m.id] = m.name;
    }
    if (extra.notify) {
      users = Object.keys(memberNames).filter((id) => /^\d{17,20}$/.test(id));
      if (users.length)
        content =
          "🎉 Congratulations " +
          users.map((id) => "<@" + id + ">").join(" ") +
          "!";
    }
    add("🎖️ Teams & participants", extra.teams);
    add("✨ Special mentions", extra.mentions);
    add("📣 Final announcement", extra.final);
    image = extra.photo;
  } else if (update) {
    const notes = [extra.note];
    for (const k of keys) {
      if (k === "banner") {
        image = e.banner;
        if (!extra.note)
          notes.push(
            e.banner
              ? "The event banner has been updated."
              : "The event banner has been removed.",
          );
      } else if (["start", "end", "open", "close"].includes(k)) {
        const old = previous[k],
          value = stamp(k);
        const title =
          k === "close" && old && value
            ? time(e, k) > old
              ? "⏳ Registration deadline extended"
              : "⏳ Registration deadline moved up"
            : "📅 " + fields[k];
        if (
          k === "close" &&
          old &&
          value &&
          time(e, k) > old &&
          !extra.note &&
          t < time(e, k)
        ) {
          const minutes = Math.round((time(e, k) - old) / 60000);
          const [amount, unit] =
            minutes % 1440 === 0
              ? [minutes / 1440, "day"]
              : minutes % 60 === 0
                ? [minutes / 60, "hour"]
                : [minutes, "minute"];
          notes.push(
            "The registration deadline has been extended by " +
              amount +
              " " +
              unit +
              (amount === 1 ? "" : "s") +
              ".",
          );
        }
        add(
          title,
          (old ? "~~" + timestamp(old) + "~~\n" : "") + (value || "Removed"),
        );
      } else if (k === "places") {
        add("🏅 Awarded places", placeLabel(e.places) || "None");
      } else if (k === "form") {
        add(
          "📝 Registration link",
          !e.form
            ? "Removed"
            : button
              ? "Use the new registration button below."
              : "Registration link updated.",
        );
      } else if (k === "overviewUrl") {
        add(
          "📄 Full overview",
          overview
            ? "Open the updated PDF using the Full Overview button below."
            : "Overview link removed.",
        );
      } else if (k === "links" && e.links) resources();
      else if (k === "registration")
        notes.push(regLabel || "Registration is no longer required.");
      else if (
        k === "override" &&
        registrationChange &&
        ["Registration Open", "Registration Closed"].includes(e.override)
      ) {
        if (!keys.includes("registration")) notes.push(regLabel);
      } else
        add(
          "📌 " + fields[k],
          e[k] || (k === "override" ? "Automatic" : "Removed"),
        );
    }
    description =
      notes.filter(Boolean).join("\n") || "The event details have changed.";
    if (!ends && !keys.includes("start") && time(e, "start") > t)
      add("📅 Starts", stamp("start"), true);
    if (
      !ends &&
      !keys.includes("registration") &&
      !keys.includes("override") &&
      regLabel
    )
      add(
        "Registration",
        regLabel
          .replace("Registration open", "Open")
          .replace("Registration closed", "Closed")
          .replace("Registration upcoming", "Upcoming"),
        true,
      );
  } else if (kind === "publish") {
    description = [
      [regLabel, e.category, e.format, e.mode].filter(Boolean).join("  ·  "),
      e.summary,
      e.description,
    ]
      .filter(Boolean)
      .join("\n\n");
    details();
    deadline(true);
    venue();
    if (e.format && placeLabel(e.places))
      add("🏅 Awarded places", placeLabel(e.places));
    pair(["🏆 Rewards", e.prizes], ["👥 Participant limit", e.limit]);
    const guidelines = [e.rules, e.instructions]
      .filter(Boolean)
      .map((s) => "• " + s)
      .join("\n");
    if (guidelines.length <= 1024) add("📋 Rules & instructions", guidelines);
    else {
      add("📋 Rules", e.rules);
      add("📝 Registration instructions", e.instructions);
    }
    pair(["🎓 Eligibility", e.eligibility], ["👤 Organizer", e.organizer]);
    resources();
    image = e.banner;
  } else if (kind === "opening" || kind === "deadline") {
    description =
      kind === "opening"
        ? "Registration is now open."
        : "Registration closes " + stamp("close", "R") + ".";
    if (kind === "opening") deadline();
    else add("⏳ Registration deadline", stamp("close"));
    add("📅 Starts", stamp("start"));
    add("📝 How to register", e.instructions);
  } else if (kind === "closure") {
    description =
      "Registration has closed. Thank you to everyone who signed up.";
    add("📅 Starts", stamp("start"));
    venue();
  } else if (kind === "begin") {
    description = "We’re starting now!";
    venue();
    add("🏁 Ends", stamp("end"));
    resources();
  } else if (kind === "finish") {
    description = "The event has ended. Thank you for joining us!";
  } else {
    description = "The event starts " + stamp("start", "R") + ".";
    add("📅 Starts", stamp("start"));
    venue();
    deadline();
    resources();
  }
  const embed = {
    author: {
      name: "ASCEND SOCIETY  ·  " + symbol + " " + label,
      ...(icon ? { icon_url: icon } : {}),
    },
    title: e.title,
    color,
    description,
    fields: list,
    footer: { text: "Ascend Society  •  Powered by Oracle" },
  };
  return { embed, image, button, buttons, content, users, memberNames };
}
