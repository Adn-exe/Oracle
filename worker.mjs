import {
  all,
  demo,
  get,
  guildIcon,
  log,
  queue,
  run,
  save,
  transaction,
  validatePacket,
} from "./store.mjs";
import { plan, packet, labels, status, relevant } from "./common.mjs";
let blocked = 0,
  running = false;
// Discord trims trailing whitespace. Anchor the extra line with a zero-width
// space, leaving the last row flush against the artwork or footer.
export function spacedEmbed(embed) {
  const gap = "\n\u200b";
  const fields = embed.fields;
  let lastRow = fields.length - 1;
  if (fields[lastRow]?.inline) {
    while (
      lastRow > 0 &&
      fields[lastRow - 1].inline &&
      fields[lastRow - 1].name !== "\u200b" &&
      fields.length - lastRow < 3
    )
      lastRow--;
  }
  return {
    ...embed,
    description:
      fields.length && embed.description && embed.description.length <= 4094
        ? embed.description + gap
        : embed.description,
    fields: fields.map((field, index) =>
      index < lastRow && field.name !== "\u200b" && field.value.length <= 1022
        ? { ...field, value: field.value + gap }
        : field,
    ),
  };
}
export async function send(j, e) {
  const channel = j.channel;
  const p = packet(e, j.kind, JSON.parse(j.extra), Date.now(), guildIcon());
  validatePacket(p);
  if (demo) return { id: null, channel };
  if (!channel || !process.env.DISCORD_BOT_TOKEN)
    throw Error("Choose a channel and check the bot token.");
  const payload = {
    embeds: [spacedEmbed(p.embed)],
    nonce: j.id.replaceAll("-", "").slice(0, 24),
    enforce_nonce: true,
    allowed_mentions: { parse: [] },
  };
  if (p.content && p.users.length) {
    payload.content = p.content;
    payload.allowed_mentions = { parse: [], users: p.users };
  }
  if (p.buttons.length)
    payload.components = [{ type: 1, components: p.buttons }];
  const body = new FormData();
  if (p.image) {
    const data = all(
      "SELECT data FROM files WHERE id=?",
      p.image.split("/").pop(),
    )[0]?.data;
    if (!data) throw Error("Banner unavailable.");
    const mime = data.split(";")[0].slice(5),
      name = "event." + mime.split("/")[1];
    payload.embeds[0].image = { url: "attachment://" + name };
    body.append(
      "files[0]",
      new Blob([Buffer.from(data.split(",")[1], "base64")], { type: mime }),
      name,
    );
  }
  body.append("payload_json", JSON.stringify(payload));
  const response = await fetch(
    "https://discord.com/api/v10/channels/" + channel + "/messages",
    {
      method: "POST",
      headers: { Authorization: "Bot " + process.env.DISCORD_BOT_TOKEN },
      body,
      signal: AbortSignal.timeout(15000),
    },
  );
  const out = await response.json().catch(() => ({}));
  if (response.status === 429)
    blocked =
      Date.now() +
      Math.ceil(
        1000 *
          Number(out.retry_after || response.headers.get("retry-after") || 5),
      );
  if (!response.ok || !out.id)
    throw Object.assign(
      Error("Discord " + response.status + " " + (out.message || "")),
      { temporary: response.status >= 500 || response.status === 429 },
    );
  if (payload.embeds?.length && Array.isArray(out.embeds) && !out.embeds.length)
    throw Error(
      "Discord stripped the embed text. Enable 'Embed Links' permission for Oracle in this channel.",
    );
  return { id: out.id, channel };
}
export async function tick() {
  if (running || blocked > Date.now()) return;
  running = true;
  try {
    const now = Date.now();
    const job = transaction(() => {
      for (const row of all("SELECT id,body,state FROM events")) {
        const e = JSON.parse(row.body),
          s = status(e);
        if (s !== row.state) {
          save(e);
          log(e.id, e.title + " • " + s);
        }
      }
      const j = all(
        "SELECT * FROM jobs WHERE state='Scheduled' AND at<=? AND retry<=? ORDER BY at LIMIT 1",
        now,
        now,
      )[0];
      if (!j) return;
      const e = get(j.event);
      if (!relevant(e, j)) {
        run("UPDATE jobs SET state='Skipped' WHERE id=?", j.id);
        if (j.kind === "publish") {
          e.publication = null;
          e.version++;
          save(e);
        }
        log(e.id, "Skipped " + labels[j.kind] + " • " + e.title);
        return;
      }
      run(
        "UPDATE jobs SET state='Sending',attempts=attempts+1 WHERE id=?",
        j.id,
      );
      return { j, e };
    });
    if (!job) return;
    const { j, e } = job;
    let receipt;
    try {
      receipt = await send(j, e);
    } catch (err) {
      const temporary =
        err.temporary || ["TimeoutError", "TypeError"].includes(err.name);
      const retry = temporary && j.attempts < 5;
      transaction(() => {
        run(
          "UPDATE jobs SET state=?,retry=?,error=? WHERE id=?",
          retry ? "Scheduled" : "Failed",
          Math.max(blocked, Date.now() + 2000 * 2 ** j.attempts),
          err.message,
          j.id,
        );
        log(
          e.id,
          labels[j.kind] +
            " failed • " +
            err.message +
            (retry ? " • retry scheduled" : ""),
        );
      });
      return;
    }
    transaction(() => {
      const sent = Date.now();
      run(
        "UPDATE jobs SET state=?,sent=?,channel=?,message=?,error=NULL WHERE id=?",
        demo ? "Simulated" : "Sent",
        sent,
        receipt.channel,
        receipt.id,
        j.id,
      );
      if (j.kind === "publish") {
        e.published = sent;
        const key = JSON.parse(j.extra).destination;
        if (
          !e.reminderTarget ||
          e.reminderTarget.key === e.publicationTarget?.key
        )
          e.reminderTarget = { key, id: j.channel };
        e.publicationTarget = { key, id: j.channel };
        e.publication = null;
        e.version++;
        save(e);
        for (const r of plan(e)) queue(e, r.kind, r.at);
      }
      log(
        e.id,
        (demo ? "Simulated " : "Sent ") + labels[j.kind] + " • " + e.title,
        "Oracle",
        sent,
        e,
      );
    });
  } finally {
    running = false;
  }
}
export async function deleteMessages(receipts) {
  let deleted = 0,
    failed = 0;
  if (demo || !process.env.DISCORD_BOT_TOKEN) return { deleted, failed };
  for (const { channel, message } of receipts) {
    try {
      const response = await fetch(
        "https://discord.com/api/v10/channels/" +
          channel +
          "/messages/" +
          message,
        {
          method: "DELETE",
          headers: { Authorization: "Bot " + process.env.DISCORD_BOT_TOKEN },
          signal: AbortSignal.timeout(10000),
        },
      );
      if (response.ok || response.status === 404) deleted++;
      else {
        failed++;
        console.error(
          "Discord delete failed:",
          response.status,
          channel,
          message,
        );
      }
    } catch (err) {
      failed++;
      console.error("Discord delete error:", err.message);
    }
  }
  return { deleted, failed };
}
export function start() {
  run(
    "UPDATE jobs SET state='Failed',error='Delivery interrupted. Check Discord before retrying.' WHERE state='Sending'",
  );
  setInterval(() => tick().catch(console.error), 1000);
}
