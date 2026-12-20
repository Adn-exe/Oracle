import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { DateTime } from "luxon";
import {
  zone,
  defaults,
  plan,
  status,
  time,
  packet,
  updateDetails,
  relevant,
} from "./common.mjs";
process.env.DATA_DIR = mkdtempSync(tmpdir() + "/oracle-");
process.env.ORACLE_MODE = "live";
process.env.DISCORD_BOT_TOKEN = "test-only";
const { get, all, run, transaction, mutate, validate } =
  await import("./store.mjs");
const { tick } = await import("./worker.mjs");
const change = (req) => transaction(() => mutate(req, "admin"));
const channel = "123456789123456789";
const testId = "987654321987654321";
change({
  action: "channels",
  config: { announcements: channel, test: testId },
});
global.fetch = async () =>
  Response.json({ message: "Missing permissions" }, { status: 403 });
const date = (d) =>
  DateTime.now().setZone(zone).plus({ days: d }).toFormat("yyyy-MM-dd'T'HH:mm");
const event = {
  title: "Demo",
  registration: "Open",
  form: "https://forms.gle/abc12",
  category: "Workshop",
  zone,
  reminders: defaults,
  start: date(4),
  end: date(5),
  close: date(3),
};
test("Forms validation, lifecycle and registration deadlines", () => {
  assert.throws(() =>
    validate({ ...event, form: "https://forms.gle.bad/123" }, true),
  );
  assert.throws(() => validate({ ...event, form: "" }, true));
  validate(
    {
      ...event,
      form: "https://docs.google.com/forms/d/e/abc/viewform?usp=sharing",
    },
    true,
  );
  const e = { ...event, published: 1 };
  assert.equal(status(e), "Registration Open");
  assert.equal(status(e, time(e, "close")), "Registration Closed");
  assert.equal(status(e, time(e, "start")), "Ongoing");
  assert.equal(status(e, time(e, "end")), "Completed");
  assert.equal(plan(e).length, 6);
  assert.equal(packet(e).button, event.form);
  assert.equal(packet(e, "deadline", {}, time(e, "close")).button, "");
  assert(
    !relevant(
      e,
      plan(e).find((j) => j.kind === "deadline"),
      time(e, "close"),
    ),
  );
  assert(
    !relevant(
      { ...e, start: date(6) },
      plan(e).find((j) => j.kind === "day"),
      time(e, "start") - 50,
    ),
  );
});
test("draft, scheduled publication and cancellation", () => {
  const id = change({ action: "save", event });
  assert.equal(status(get(id)), "Draft");
  change({
    action: "publish",
    destination: "announcements",
    id,
    version: 1,
    when: Date.now() + 50000,
    event,
  });
  assert.equal(status(get(id)), "Scheduled");
  change({ action: "unschedule", version: 2, id });
  assert.equal(status(get(id)), "Draft");
  assert.throws(() => change({ action: "save", id, version: 2, event }));
});
test("persist across processes, retry, send once and cancel reminders", async () => {
  const id = change({ action: "publish", destination: "announcements", event });
  const persisted = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `import {get} from './store.mjs';console.log(get('${id}').title)`,
    ],
    { encoding: "utf8" },
  );
  assert.equal(persisted.trim(), event.title);
  await tick();
  const jobs = () => all("select * from jobs where event=?", id);
  assert.equal(jobs()[0].state, "Failed");
  const channel = "123456789123456789";
  change({
    action: "channels",
    config: { announcements: channel, test: testId },
  });
  change({ action: "retry", destination: "announcements", job: jobs()[0].id });
  const messages = [];
  global.fetch = async (url, options) => {
    assert(url.endsWith("/" + channel + "/messages"));
    messages.push(JSON.parse(options.body.get("payload_json")));
    if (messages.length === 1) return Response.json({}, { status: 503 });
    return Response.json({ id: "discord-id" });
  };
  await tick();
  assert(jobs()[0].retry > Date.now());
  run("UPDATE jobs SET retry=0");
  await Promise.all([tick(), tick()]);
  await tick();
  assert.equal(messages.length, 2);
  assert.equal(messages[0].nonce, messages[1].nonce);
  assert(messages[0].enforce_nonce);
  assert.equal(messages[0].components[0].components[0].url, event.form);
  assert.equal(jobs()[0].message, "discord-id");
  assert.equal(jobs().filter((j) => j.state === "Scheduled").length, 6);
  change({ action: "save", event, id, version: get(id).version });
  assert.equal(jobs().filter((j) => j.state === "Scheduled").length, 6);
  change({
    action: "update",
    destination: "announcements",
    event: { ...event, override: "Cancelled" },
    id,
    version: get(id).version,
  });
  await tick();
  assert.equal(jobs().filter((j) => j.state === "Scheduled").length, 0);
  assert.equal(status(get(id)), "Cancelled");
  assert.match(messages.at(-1).embeds[0].author.name, /cancelled/);
});
test("results post only once and complete event", async () => {
  const id = change({ action: "publish", destination: "announcements", event });
  await tick();
  const results = () =>
    change({
      action: "results",
      destination: "announcements",
      id,
      version: get(id).version,
      extra: { winner: "Team Green" },
    });
  results();
  await tick();
  assert.throws(results);
  assert.equal(status(get(id)), "Completed");
  assert.equal(
    all(
      "select * from jobs where event=? and kind='results' and state='Sent'",
      id,
    ).length,
    1,
  );
});
test("live sign-in and role checks without a network listener", async () => {
  const users = {};
  for (const role of ["viewer", "admin"]) {
    const out = execFileSync(process.execPath, ["account.mjs", role, role], {
      env: { ...process.env, PASSWORD: "test-only-passphrase" },
    });
    Object.assign(users, JSON.parse(out));
  }
  process.env.ORACLE_USERS = JSON.stringify(users);
  const { handler } = await import("./server.mjs");
  async function request(url, body, cookie = "") {
    let code,
      value,
      headers = {};
    await handler(
      {
        url,
        method: body ? "POST" : "GET",
        headers: { cookie, "content-type": "application/json" },
        socket: { remoteAddress: "test" },
        async *[Symbol.asyncIterator]() {
          yield Buffer.from(JSON.stringify(body));
        },
      },
      {
        setHeader: (key, val) => (headers[key] = val),
        writeHead: (c) => (code = c),
        end: (text) => (value = JSON.parse(text)),
      },
    );
    return { code, value, cookie: headers["Set-Cookie"]?.split(";")[0] };
  }
  const draft = { action: "save", event };
  assert.equal((await request("/api/data", null)).value.user, null);
  assert.equal(
    (await request("/api/login", { name: "admin", password: "wrong" })).code,
    400,
  );
  assert.equal((await request("/api/change", draft)).code, 403);
  for (const name of ["viewer", "admin"]) {
    const { cookie } = await request("/api/login", {
      name,
      password: "test-only-passphrase",
    });
    assert.equal(
      (await request("/api/data", null, cookie)).value.user.role,
      name,
    );
    assert.equal(
      (await request("/api/change", draft, cookie)).code,
      name === "admin" ? 200 : 403,
    );
    await request("/api/logout", {}, cookie);
    assert.equal((await request("/api/data", null, cookie)).value.user, null);
  }
});
test("delete event removes event and its jobs", () => {
  const id = change({ action: "save", event });
  assert(get(id));
  assert.throws(() => change({ action: "delete", id, version: 999 }));
  change({ action: "delete", id, version: get(id).version });
  assert.equal(get(id), null);
  assert.equal(all("SELECT * FROM jobs WHERE event=?", id).length, 0);
});
test("explicit channel selection, pinned schedules, reminders and results", async () => {
  for (const destination of [undefined, "updates", "after-hours", "__proto__"])
    assert.throws(() => change({ action: "publish", destination, event }));
  assert.throws(() =>
    change({
      action: "publish",
      destination: "test",
      channelId: channel,
      event,
    }),
  );
  const sent = [];
  global.fetch = async (url) => {
    sent.push(url.split("/").at(-2));
    return Response.json({ id: "sent" });
  };
  const id = change({
    action: "publish",
    destination: "test",
    reminderChannel: "announcements",
    event,
  });
  change({
    action: "channels",
    config: { announcements: channel, test: "111111111111111111" },
  });
  await tick();
  assert.deepEqual(sent, [testId]);
  const reminders = () =>
    all("select * from jobs where event=? and state='Scheduled'", id);
  assert.equal(reminders().length, 6);
  assert(reminders().every((j) => j.channel === channel));
  change({ action: "redirect", job: reminders()[0].id, destination: "test" });
  assert.equal(reminders()[0].channel, "111111111111111111");
  change({
    action: "save",
    event,
    id,
    version: get(id).version,
    reminderChannel: "test",
  });
  assert(reminders().every((j) => j.channel === "111111111111111111"));
  change({
    action: "update",
    destination: "announcements",
    event: { ...event, venue: "Hall" },
    id,
    version: get(id).version,
  });
  await tick();
  change({
    action: "results",
    destination: "test",
    extra: { winner: "Team" },
    id,
    version: get(id).version,
  });
  await tick();
  assert.deepEqual(sent, [testId, channel, "111111111111111111"]);
});
test("announcement layout, resource buttons and registration lifecycle", () => {
  const e = {
    ...event,
    banner: "/art1.svg",
    prizes: "Keychains",
    organizer: "Oracle",
    rules: "Be fair",
    instructions: "Use your university email",
    links:
      "https://example.org/guide\nResource notes\nhttps://example.org/slides",
    limit: 10,
  };
  const p = packet(
    e,
    "publish",
    {},
    Date.now(),
    "https://cdn.discordapp.com/icons/example.png",
  );
  assert(p.embed.author.icon_url);
  assert.equal(p.embed.color, 0xe6bd76);
  assert.equal(p.image, e.banner);
  assert.equal(p.buttons.length, 3);
  assert.equal(p.buttons[1].label, "Resources");
  assert.equal(p.buttons[1].url, "https://example.org/guide");
  assert(
    p.embed.fields
      .slice(0, 2)
      .every((f) => f.inline && f.value.includes(":f>")),
  );
  assert(p.embed.fields.some((f) => f.value.includes(":R>")));
  assert(p.embed.fields.some((f) => f.value === "Resource notes"));
  assert(!p.embed.fields.some((f) => f.name.includes("Eligibility")));
  for (const kind of [
    "opening",
    "deadline",
    "closure",
    "hour",
    "day",
    "begin",
    "finish",
  ]) {
    const j = plan({ ...e, published: 1, open: date(1) }).find(
      (x) => x.kind === kind,
    );
    const msg = packet(e, kind, {}, j.at);
    assert(!msg.image);
    assert(!JSON.stringify(msg).includes("Keychains"));
    if (["closure", "begin", "finish"].includes(kind)) assert(!msg.button);
  }
});
test("compact edits show only the relevant change, including previous timestamps", () => {
  const e = {
    ...event,
    prizes: "Keychains",
    rules: "Be fair",
    banner: "/media/before",
  };
  const edited = { ...e, banner: "/media/after" };
  const p = packet(edited, "update", updateDetails(e, edited));
  assert.equal(p.image, edited.banner);
  assert.match(p.embed.description, /banner/);
  assert(!JSON.stringify(p).includes("Keychains"));
  assert(!JSON.stringify(p.embed).includes("/media/after"));
  const extended = { ...e, close: date(4) };
  const diff = updateDetails(e, extended);
  const d = packet(extended, "update", diff);
  assert.match(d.embed.description, /1 day/);
  assert.match(d.embed.fields[0].value, /~~<t:\d+:f>~~\n<t:\d+:f>/);
  assert(!d.image);
  const cancelled = packet({ ...e, override: "Cancelled" }, "update", {
    keys: ["override"],
  });
  assert(!cancelled.buttons.length && !cancelled.image);
  assert.equal(cancelled.embed.color, 0xe0595e);
  const results = packet(e, "results", {
    winner: "A",
    second: "B",
    third: "C",
    photo: "/podium",
  });
  assert.deepEqual(
    results.embed.fields.map((f) => f.value),
    ["A", "B", "C"],
  );
  assert.equal(results.image, "/podium");
  assert(!results.buttons.length);
});
test("Discord delivery uses the shared embed with its server icon and link buttons", async () => {
  const icon = "https://cdn.discordapp.com/icons/example.png";
  run("insert or replace into config values('guildIcon',?)", icon);
  let payload;
  global.fetch = async (_, options) => {
    payload = JSON.parse(options.body.get("payload_json"));
    return Response.json({ id: "msg", embeds: payload.embeds });
  };
  const id = change({
    action: "publish",
    event: { ...event, links: "https://example.com" },
    destination: "test",
  });
  await tick();
  assert.equal(payload.embeds[0].author.icon_url, icon);
  assert.equal(payload.components[0].components.length, 2);
  assert.equal(payload.components[0].components[1].url, "https://example.com");
  const edited = { ...get(id), close: date(4) };
  change({
    action: "update",
    event: edited,
    id,
    version: edited.version,
    destination: "test",
  });
  await tick();
  assert.match(payload.embeds[0].fields[0].value, /~~<t:/);
});
test("extra lines separate Discord rows without splitting paired fields or overflowing limits", async () => {
  const { spacedEmbed } = await import("./worker.mjs");
  const raw = packet({ ...event, prizes: "Keychains", limit: 90 }).embed;
  const spaced = spacedEmbed(raw);
  assert(spaced.description.endsWith("\n\u200b"));
  assert(spaced.fields.slice(0, -2).every((f) => f.value.endsWith("\n\u200b")));
  assert.deepEqual(spaced.fields.slice(-2), raw.fields.slice(-2));
  assert(spaced.fields.slice(0, 2).every((f) => f.inline));
  raw.fields[0].value = "x".repeat(1024);
  assert.equal(spacedEmbed(raw).fields[0].value.length, 1024);
  assert.deepEqual(
    spacedEmbed({ ...raw, fields: [] }).description,
    raw.description,
  );
});
test("podium sizes appear in announcements and omit hidden winners from notifications", async () => {
  const { normalizeResults } = await import("./podium.mjs");
  const players = ["Asha", "Sam", "Maya", "Dev"].map((name, i) => ({
    name,
    id: "10000000000000000" + i,
  }));
  for (const places of ["1", "2", "3"]) {
    const e = { ...event, format: "Team", places };
    assert.equal(
      packet(e).embed.fields.find((f) => f.name.includes("Awarded places"))
        .value,
      ["", "1st only", "1st & 2nd", "1st, 2nd & 3rd"][+places],
    );
    const extra = normalizeResults(e, {
      winner: "Phoenix",
      second: "Eclipse",
      third: "Titans",
      members: {
        winner: players.slice(0, 2),
        second: [players[2]],
        third: [players[3]],
      },
      notify: true,
    });
    const p = packet(e, "results", extra);
    assert.equal(p.embed.fields.length, +places);
    assert(p.embed.fields.every((f) => !f.inline));
    assert.equal(
      p.embed.fields[0].value,
      "Phoenix\n<@100000000000000000> <@100000000000000001>",
    );
    assert.equal(p.users.length, +places + 1);
    if (places !== "3") {
      assert(!extra.third);
      assert(!p.content.includes(players[3].id));
    }
  }
  assert.throws(() =>
    normalizeResults(event, { format: "Team", places: 2, winner: "One" }),
  );
  assert.throws(() =>
    normalizeResults(event, {
      format: "Individual",
      members: { winner: players },
    }),
  );
  assert.throws(() =>
    normalizeResults(event, {
      format: "Individual",
      members: { winner: [{ id: "@everyone" }] },
    }),
  );
  assert.throws(() =>
    normalizeResults(event, {
      format: "Team",
      winner: "one",
      second: "two",
      members: { winner: [players[0]], second: [players[0]] },
    }),
  );
});
test("individual mention without a display name persists and only notifies selected accounts", async () => {
  let payload;
  global.fetch = async (_, options) => {
    payload = JSON.parse(options.body.get("payload_json"));
    return Response.json({ id: "results-id", embeds: payload.embeds });
  };
  const member = { name: "Asha", id: "100000000000000001" };
  for (const notify of [true, false]) {
    const id = change({ action: "publish", event, destination: "test" });
    await tick();
    change({
      action: "results",
      id,
      version: get(id).version,
      destination: "test",
      extra: {
        format: "Individual",
        places: "1",
        members: { winner: [member] },
        notify,
        final: "@everyone",
      },
    });
    await tick();
    assert.equal(get(id).results.members.winner[0].id, member.id);
    assert.equal(
      payload.embeds[0].fields[0].value.split("\n")[0],
      "<@" + member.id + ">",
    );
    assert.deepEqual(payload.allowed_mentions.parse, []);
    if (notify) {
      assert.deepEqual(payload.allowed_mentions.users, [member.id]);
      assert.equal(payload.content, "🎉 Congratulations <@" + member.id + ">!");
    } else assert(!payload.content);
  }
});

test("full overview PDF stays available independently of registration", async () => {
  const { validOverviewUrl } = await import("./common.mjs");
  const overviewUrl =
    "https://drive.google.com/file/d/Abc_123/view?usp=sharing";
  const e = { ...event, overviewUrl };
  assert(validOverviewUrl(overviewUrl));
  assert(validOverviewUrl("https://drive.google.com/open?id=Abc_123"));
  assert(
    !validOverviewUrl("https://drive.google.com.evil.example/file/d/Abc/view"),
  );
  assert(!validOverviewUrl("https://drive.google.com/drive/folders/Abc"));
  assert.deepEqual(
    packet(e)
      .buttons.slice(0, 2)
      .map((b) => b.label),
    ["Full Overview", "Register now"],
  );
  assert.equal(packet(e).buttons[0].url, overviewUrl);
  assert.deepEqual(
    packet(e, "closure", {}, time(e, "close")).buttons.map((b) => b.label),
    ["Full Overview"],
  );
  assert(!packet({ ...e, override: "Cancelled" }, "update", {}).buttons.length);
  const edited = {
    ...e,
    overviewUrl: "https://drive.google.com/file/d/New_456/view",
  };
  const update = packet(edited, "update", updateDetails(e, edited));
  assert(update.embed.fields.some((f) => f.name.includes("Full overview")));
  assert(update.buttons.some((b) => b.url === edited.overviewUrl));
  assert.throws(
    () =>
      change({
        action: "save",
        event: { ...e, overviewUrl: "https://example.com/fake.pdf" },
      }),
    /Google Drive/,
  );
  const id = change({ action: "save", event: e });
  assert.equal(get(id).overviewUrl, overviewUrl);
});

test("event mode is stored and announced alongside participant limit", () => {
  for (const mode of ["Online", "Offline"]) {
    const e = { ...event, mode, limit: 90 };
    const id = change({ action: "save", event: e });
    assert.equal(get(id).mode, mode);
    assert.equal(get(id).limit, 90);
    const p = packet(get(id));
    assert(p.embed.description.includes(mode));
    assert(
      p.embed.fields.some(
        (f) => f.name.includes("Participant limit") && f.value === "90",
      ),
    );
  }
  assert.throws(
    () => validate({ ...event, mode: "Unknown" }, true),
    /Online or Offline/,
  );
});

test("scheduled registration shows opening time and deadline, then enables registration", () => {
  const e = { ...event, published: Date.now(), open: date(1) };
  const before = packet(e, "publish", {}, time(e, "open") - 1000);
  assert(
    before.embed.fields.some((f) => f.name.includes("Registration starts")),
  );
  assert(
    before.embed.fields.some((f) => f.name.includes("Registration deadline")),
  );
  assert.equal(before.button, "");
  assert(plan(e).some((j) => j.kind === "opening" && j.at === time(e, "open")));
  const opened = packet(e, "publish", {}, time(e, "open"));
  assert.equal(opened.button, e.form);
  assert(
    opened.embed.fields.some((f) => f.name.includes("Registration starts")),
  );
});
