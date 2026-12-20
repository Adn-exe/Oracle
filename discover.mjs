import { channelNames } from "./common.mjs";
export async function discover(anchor, logoOnly = false) {
  if (!/^\d{17,20}$/.test(anchor) || !process.env.DISCORD_BOT_TOKEN)
    throw Error("Configure Oracle and a channel ID first.");
  async function read(path) {
    const res = await fetch("https://discord.com/api/v10/" + path, {
      headers: { Authorization: "Bot " + process.env.DISCORD_BOT_TOKEN },
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    if (!res.ok)
      throw Error(
        "Discord lookup failed (" + res.status + "). Check bot permissions.",
      );
    return res.json();
  }
  const source = await read("channels/" + anchor);
  if (!source.guild_id) throw Error("Select a server channel.");
  if (logoOnly) {
    const guild = await read("guilds/" + source.guild_id);
    if (!guild.icon || !/^\d+$/.test(guild.id) || !/^\w+$/.test(guild.icon))
      throw Error("No server icon found.");
    return (
      "https://cdn.discordapp.com/icons/" +
      guild.id +
      "/" +
      guild.icon +
      ".png?size=128"
    );
  }
  const list = await read("guilds/" + source.guild_id + "/channels");
  const matches = {};
  for (const key of Object.keys(channelNames)) {
    const candidates = list.filter(
      (c) =>
        [0, 5].includes(c.type) &&
        c.name.toLowerCase().replace(/^[^a-z0-9]+/, "") === key,
    );
    if (candidates.length === 1) matches[key] = candidates[0].id;
  }
  return matches;
}
if (import.meta.main) {
  const { channels, transaction, mutate } = await import("./store.mjs");
  const before = channels(),
    anchor = before.announcements;
  if (process.argv.includes("--logo")) {
    const icon = await discover(anchor, true);
    const { run } = await import("./store.mjs");
    run("INSERT OR REPLACE INTO config(key,value) VALUES('guildIcon',?)", icon);
    console.log("Saved the server icon URL.");
    process.exit(0);
  }
  const matches = await discover(anchor);
  console.log(
    "Matched",
    Object.keys(matches),
    "Existing ID corresponds to",
    Object.keys(matches).find((k) => matches[k] === anchor) || "unmatched",
  );
  if (process.argv.includes("--save")) {
    if (!matches.announcements || !Object.values(matches).includes(anchor))
      throw Error("Check the announcements ID manually.");
    transaction(() =>
      mutate(
        { action: "channels", config: { ...before, ...matches } },
        "Oracle channel setup",
      ),
    );
  }
}
