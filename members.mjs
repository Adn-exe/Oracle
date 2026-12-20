import { channels, check, demo, guildIcon } from "./store.mjs";

const samples = ["Asha", "Dev", "Sam", "Maya", "Noor", "Leo"].map(
  (name, i) => ({
    id: "10000000000000000" + i,
    name,
    username: name.toLowerCase() + ".demo",
  }),
);
async function read(path) {
  const res = await fetch("https://discord.com/api/v10/" + path, {
    headers: { Authorization: "Bot " + process.env.DISCORD_BOT_TOKEN },
    signal: AbortSignal.timeout(7000),
    redirect: "error",
  });
  if (res.status === 404) return null;
  check(
    res.ok,
    res.status === 429
      ? "Discord is busy. Try again shortly."
      : "Discord lookup unavailable. Try a Discord user ID or check Oracle’s access.",
  );
  return res.json();
}
export async function members(query) {
  const q = String(query || "")
    .trim()
    .replace(/^<@!?(\d+)>$/, "$1")
    .replace(/^@/, "");
  check(q.length >= 2 && q.length <= 64, "Enter at least two characters.");
  const exact = /^\d{17,20}$/.test(q);
  if (demo)
    return samples.filter(
      (m) => m.id === q || m.username.startsWith(q.toLowerCase()),
    );
  let guild = guildIcon().match(/\/icons\/(\d+)\//)?.[1];
  if (!guild) {
    const anchor = channels().announcements;
    check(anchor, "Configure the announcements channel first.");
    guild = (await read("channels/" + anchor))?.guild_id;
  }
  check(guild, "Discord server unavailable.");
  const base = "guilds/" + guild + "/members/";
  const rows = exact
    ? [await read(base + q)]
    : await read(base + "search?limit=10&query=" + encodeURIComponent(q));
  return (rows || [])
    .filter((m) => m?.user && !m.user.bot)
    .map(({ nick, user }) => ({
      id: user.id,
      name: nick || user.global_name || user.username,
      username: user.username,
    }));
}
