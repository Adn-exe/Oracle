import { normalizeResults } from "./podium.mjs";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import {
  plan,
  status,
  fields,
  changes,
  updateDetails,
  time,
  defaults,
  categories,
  states,
  channelNames,
  labels,
  packet,
  zone,
  medals,
  relevant,
  validOverviewUrl,
} from "./common.mjs";
import { seed } from "./seed.mjs";
export const demo = process.env.ORACLE_MODE !== "live";
const dir = process.env.DATA_DIR || "data";
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(dir + (demo ? "/demo.sqlite" : "/oracle.sqlite"));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,body TEXT,state TEXT);
CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,event TEXT,kind TEXT,at INTEGER,extra TEXT,state TEXT,attempts INTEGER DEFAULT 0,retry INTEGER DEFAULT 0,error TEXT,message TEXT,sent INTEGER,channel TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS unique_job ON jobs(event,kind,at) WHERE state!='Cancelled' AND kind!='update';
CREATE TABLE IF NOT EXISTS logs(id INTEGER PRIMARY KEY,event TEXT,action TEXT,actor TEXT,at INTEGER,snapshot TEXT);
CREATE TABLE IF NOT EXISTS config(key TEXT PRIMARY KEY,value TEXT);
CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY,data TEXT);`);
export const run = (q, ...args) => db.prepare(q).run(...args);
export const all = (q, ...args) => db.prepare(q).all(...args);
export const get = (id) =>
  JSON.parse(all("SELECT body FROM events WHERE id=?", id)[0]?.body || "null");
export function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const value = fn();
    db.exec("COMMIT");
    return value;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
export function log(
  id,
  action,
  actor = "Oracle",
  at = Date.now(),
  snapshot = null,
) {
  run(
    "INSERT INTO logs(event,action,actor,at,snapshot) VALUES(?,?,?,?,?)",
    id,
    action,
    actor,
    at,
    snapshot && JSON.stringify(snapshot),
  );
}
export function save(e) {
  run(
    "INSERT OR REPLACE INTO events VALUES(?,?,?)",
    e.id,
    JSON.stringify(e),
    status(e),
  );
}
export function queue(
  e,
  kind,
  at,
  extra = {},
  state = "Scheduled",
  target = e.reminderTarget,
) {
  run(
    "INSERT OR IGNORE INTO jobs(id,event,kind,at,extra,state,sent,channel) VALUES(?,?,?,?,?,?,?,?)",
    randomUUID(),
    e.id,
    kind,
    at,
    JSON.stringify({ ...extra, destination: target?.key }),
    state,
    state === "Simulated" ? at : null,
    target?.id || null,
  );
}
export function channels() {
  return Object.fromEntries(
    Object.keys(channelNames).map((k) => [
      k,
      all("SELECT value FROM config WHERE key=?", k)[0]?.value || "",
    ]),
  );
}
export function guildIcon() {
  return all("SELECT value FROM config WHERE key='guildIcon'")[0]?.value || "";
}
export function data() {
  return {
    events: all("SELECT body FROM events").map((x) => JSON.parse(x.body)),
    jobs: all("SELECT * FROM jobs ORDER BY at"),
    logs: all("SELECT id,event,action,actor,at FROM logs ORDER BY id DESC"),
    channels: channels(),
    guildIcon: guildIcon(),
    demo,
  };
}
if (demo && !all("SELECT id FROM events").length)
  transaction(() => seed(save, queue, log));
export function check(test, msg) {
  if (!test) throw Object.assign(new Error(msg), { client: true });
}
function file(value) {
  if (
    !value ||
    /^\/art[0-4]\.svg$/.test(value) ||
    /^\/media\/[a-f0-9-]{36}$/.test(value)
  )
    return value || "";
  check(
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) &&
      value.length < 9000000,
    "Upload a PNG, JPEG or WebP under 6 MB.",
  );
  const id = randomUUID();
  run("INSERT INTO files VALUES(?,?)", id, value);
  return "/media/" + id;
}
export function validate(e, ready) {
  check(
    e.title?.trim() && e.title.length <= 150,
    "Enter an event title (150 characters maximum).",
  );
  check(
    categories.includes(e.category) &&
      ["Open", "Closed", "Not Required"].includes(e.registration) &&
      (!e.override || states.slice(1).includes(e.override)),
    "Invalid category or status.",
  );
  check(
    !e.mode || ["Online", "Offline"].includes(e.mode),
    "Choose Online or Offline for the event mode.",
  );
  if (e.open || e.close || e.start || e.end)
    check(
      ["open", "close", "start", "end"].every(
        (k) => !e[k] || Number.isFinite(time(e, k)),
      ),
      "Invalid date or time zone.",
    );
  if (e.form)
    check(
      /^https:\/\/(forms\.gle\/[a-zA-Z0-9_-]+|docs\.google\.com\/forms\/(?:u\/\d+\/)?d\/(?:e\/)?[\w-]+(?:\/viewform)?\/?)(?:[?#][^\s]*)?$/.test(
        e.form,
      ) && e.form.length <= 512,
      "Provide a valid Google Forms link.",
    );
  if (e.overviewUrl)
    check(
      validOverviewUrl(e.overviewUrl),
      "Provide a Google Drive file sharing link for the overview PDF.",
    );
  if (ready) {
    check(
      time(e, "start") > 0 && time(e, "end") > time(e, "start"),
      "Enter a valid start and later end time.",
    );
    check(
      e.registration === "Not Required" || e.form,
      "A Google Forms URL is required for registration.",
    );
    check(
      (!e.open || time(e, "open") > 0) &&
        (!e.close || time(e, "close") > 0) &&
        time(e, "open") < (time(e, "close") || time(e, "start")) &&
        time(e, "close") <= time(e, "start"),
      "Check registration dates against the event start.",
    );
  }
  for (const k of ["participants", "limit"])
    if (e[k])
      check(
        Number.isSafeInteger(+e[k]) && +e[k] >= 0,
        "Use nonnegative whole numbers.",
      );
  for (const k of Object.keys(defaults)) {
    const m = e.reminders[k];
    check(
      m === null ||
        (Number.isInteger(m) &&
          m >= (defaults[k] ? 1 : 0) &&
          m <= 525600 &&
          (defaults[k] || !m)),
      "Invalid reminder interval.",
    );
  }
}
export function validatePacket(p) {
  const { embed: b } = p;
  check(
    p.content.length <= 2000 && p.users.length <= 100,
    "Too many mentions for one notification. Turn off member notifications or reduce the list.",
  );
  check(
    b.description.length <= 4096 &&
      b.fields.length <= 25 &&
      b.fields.every((f) => f.value.length <= 1024) &&
      b.fields.reduce(
        (n, f) => n + f.value.length + f.name.length,
        b.description.length + b.title.length,
      ) < 5750,
    "Shorten the message to fit Discord embed limits.",
  );
}
function resolveChannel(key, expected) {
  check(
    typeof key === "string" && Object.hasOwn(channelNames, key),
    "Choose a Discord channel.",
  );
  const id = channels()[key];
  check(demo || id, "Configure #" + key + " in Discord Configuration first.");
  check(
    expected === undefined || id === expected,
    "Channel configuration changed. Select the channel again.",
  );
  return { key, id };
}
export function mutate(
  {
    action,
    event: input,
    id,
    version,
    when,
    extra = {},
    config,
    job,
    destination,
    channelId,
    reminderChannel,
    reminderId,
  },
  actor,
) {
  if (action === "channels") {
    for (const k of Object.keys(channels())) {
      check(
        !config[k] ||
          (typeof config[k] === "string" && /^\d{17,20}$/.test(config[k])),
        "Enter numeric Discord channel IDs.",
      );
      run("INSERT OR REPLACE INTO config VALUES(?,?)", k, config[k] || "");
    }
    log(null, "Updated Discord channels", actor);
    return;
  }
  if (action === "retry" || action === "redirect") {
    const target = resolveChannel(destination, channelId);
    const retry = action === "retry";
    const j = all(
      "SELECT * FROM jobs WHERE id=? AND state=?",
      job,
      retry ? "Failed" : "Scheduled",
    )[0];
    check(
      j && (retry ? relevant(get(j.event), j) : j.at > Date.now()),
      "Message is no longer available.",
    );
    run(
      "UPDATE jobs SET channel=?,extra=? WHERE id=?",
      target.id,
      JSON.stringify({ ...JSON.parse(j.extra), destination: target.key }),
      job,
    );
    log(
      j.event,
      (retry ? "Retry " : "Route ") + labels[j.kind] + " → #" + target.key,
      actor,
    );
    if (!retry) return;
    run(
      "UPDATE jobs SET state='Scheduled',retry=0,attempts=0,error=NULL WHERE id=?",
      job,
    );

    return;
  }
  const old = get(id || "");
  check(
    !id || (old && old.version === version),
    "Event changed. Reload and try again.",
  );
  check(
    !id ||
      !all("SELECT id FROM jobs WHERE event=? AND state='Sending'", id).length,
    "Oracle is sending a message. Try again shortly.",
  );
  if (action === "delete") {
    check(old, "Event not found.");
    run("DELETE FROM jobs WHERE event=?", id);
    run("DELETE FROM events WHERE id=?", id);
    log(null, "Deleted " + old.title, actor);
    return;
  }
  const now = Date.now(),
    at = when || now;
  check(
    !when || (Number.isSafeInteger(when) && when > now),
    "Choose a future time.",
  );
  const e = {
    ...(old || { id: randomUUID(), created: now }),
    version: (old?.version || 0) + 1,
  };
  const target = ["publish", "update", "results"].includes(action)
    ? resolveChannel(destination, channelId)
    : null;
  let title = "";
  if (action === "results") {
    try {
      extra = normalizeResults(e, extra);
    } catch (err) {
      check(false, err.message);
    }
    check(!old?.results, "Results already published. Check delivery history.");
    check(
      old?.published &&
        status(old) !== "Cancelled" &&
        (extra.winner || extra.members.winner.length),
      "Add results to a published event.",
    );
    extra.photo = file(extra.photo);
    e.format = extra.format;
    e.places = String(extra.places);
    e.results = extra;
    e.override = "Completed";
    validatePacket(packet(e, "results", extra));
    queue(e, "results", now, extra, "Scheduled", target);
    title = "Published results for ";
  } else if (action === "unschedule") {
    check(old?.publication, "No scheduled publication.");
    e.publication = null;
    title = "Cancelled publication for ";
  } else {
    check(["save", "publish", "update"].includes(action), "Invalid action.");
    for (const k of Object.keys(fields)) {
      const v = input[k] ?? "";
      check(
        ["string", "number"].includes(typeof v) &&
          (k === "banner" ||
            String(v).length <= (k === "description" ? 3000 : 900)),
        "Check " + fields[k],
      );
      e[k] = v;
    }
    if (old?.results) {
      e.format = old.format || "";
      e.places = old.places || "";
    }
    if (!e.format) e.places = "";
    check(
      !e.format ||
        (["Individual", "Team"].includes(e.format) &&
          ["1", "2", "3"].includes(String(e.places))),
      "Choose an event format and one to three places.",
    );
    e.banner = file(e.banner);
    e.reminders = Object.fromEntries(
      Object.keys(defaults).map((k) => [k, input.reminders[k]]),
    );
    if (!old?.published) e.override = "";
    if (old?.results) e.override = "Completed";
    if (e.override === "Registration Closed") e.registration = "Closed";
    if (e.override === "Registration Open") {
      e.registration = "Open";
      check(
        time(e, "open") <= now &&
          (!e.close || time(e, "close") > now) &&
          time(e, "start") > now,
        "Adjust registration dates to reopen.",
      );
    }
    if (e.reminders.day !== null && e.reminders.hour !== null)
      check(
        e.reminders.day !== e.reminders.hour,
        "Use different advance reminder intervals.",
      );
    if (action === "publish") {
      check(!old?.published, "Already published.");
      e.publication = at;
      e.publicationTarget = target;
      e.reminderTarget = reminderChannel
        ? resolveChannel(reminderChannel, reminderId)
        : target;
    }
    validate(e, !!(e.published || e.publication));
    if (e.publication)
      check(e.publication < time(e, "end"), "Publish before the event ends.");
    if (e.publication || e.published)
      validatePacket(packet(e, "publish", {}, e.publication || now));
    title = old ? "Edited " : "Created ";
    if (action === "update") {
      check(
        !when || when < time(e, "end") || e.override === "Cancelled",
        "Schedule updates before the event ends.",
      );
      check(old?.published, "Publish this event first.");
      extra = updateDetails(old, e, extra.note || "");
      check(
        extra.keys.length || extra.note,
        "Add an update explaining the change.",
      );
      validatePacket(packet(e, "update", extra, at));
      queue(e, "update", at, extra, "Scheduled", target);
      title = when ? "Scheduled update for " : "Queued update for ";
    }
    if (action === "publish")
      title = when ? "Scheduled publication for " : "Queued publication for ";
  }
  if (
    old?.published &&
    reminderChannel &&
    ["save", "update"].includes(action)
  ) {
    e.reminderTarget = resolveChannel(reminderChannel, reminderId);
    run(
      "UPDATE jobs SET channel=?, extra=json_set(extra,'$.destination',?) WHERE event=? AND state='Scheduled' AND kind NOT IN ('publish','results','update') AND at>?",
      e.reminderTarget.id,
      e.reminderTarget.key,
      id,
      now,
    );
    log(id, "Moved upcoming reminders to #" + reminderChannel, actor);
  }
  if (old) {
    for (const job of all(
      "SELECT * FROM jobs WHERE event=? AND state IN ('Scheduled','Failed')",
      e.id,
    )) {
      const superseded =
        job.kind === "update" &&
        job.at !== at &&
        JSON.parse(job.extra).keys.some((k) => changes(old, e).includes(k));
      if (
        superseded ||
        (!["update", "results", "publish"].includes(job.kind) &&
          !relevant(e, job, Math.max(now, job.at)))
      ) {
        run("UPDATE jobs SET state='Cancelled' WHERE id=?", job.id);
      }
    }
    const terminal = ["Cancelled", "Completed"].includes(e.override);
    if (old.publication !== e.publication)
      run(
        "UPDATE jobs SET state='Cancelled' WHERE event=? AND state IN ('Scheduled','Failed') AND kind='publish' AND at<>?",
        e.id,
        e.publication || 0,
      );
    if (terminal)
      run(
        "UPDATE jobs SET state='Cancelled' WHERE event=? AND kind='update' AND state IN ('Scheduled','Failed') AND at<>?",
        e.id,
        at,
      );
    if (status(old) !== status(e))
      log(e.id, "Status changed to " + status(e), actor);
  }
  save(e);
  if (e.publication)
    queue(e, "publish", e.publication, {}, "Scheduled", e.publicationTarget);
  for (const j of plan(e)) queue(e, j.kind, j.at);
  log(e.id, title + e.title, actor, now, e);
  return e.id;
}
