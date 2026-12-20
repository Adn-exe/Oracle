import { DateTime } from "luxon";
import { zone, defaults, plan } from "./common.mjs";
export function seed(save, queue, log) {
  const now = DateTime.now().setZone(zone);
  const examples = [
    ["Neon Nexus", "Hackathon", 2, 18, "Open", 128],
    ["Design Beyond Limits", "Workshop", 4, 16, "Not Required", 0],
    ["Valorant Showdown", "Gaming", 6, 19, "Open", 64],
    ["Pitch Perfect", "Competition", 9, 17, "Closed", 42],
    ["Midnight Social", "Social", 12, 20, "Not Required", 0],
    ["Code Sprint", "Competition", 0, 0, "Closed", 96],
    ["Creative Jam", "Workshop", 0, 0, "Not Required", 0],
    ["Open Mic Night", "Social", 0, 0, "Closed", 40],
  ];
  const titles = [
    "Pixel Playground",
    "AI Builders",
    "Debug Derby",
    "Founders Circle",
    "Chess Blitz",
    "UX Essentials",
    "Dev Summit",
    "Battle Royale",
    "Film Club",
    "Open Source Day",
    "Build in Public",
    "Quiz Bowl",
    "Product Lab",
    "Cyber Circuit",
    "Coffee & Code",
    "Figma Fundamentals",
  ];
  for (const [i, [title, category, d, h, registration, participants]] of [
    ...examples,
    ...titles.map((v, j) => [
      v,
      "Workshop",
      -j - 1,
      16,
      "Closed",
      j < 14 ? 62 : 0,
    ]),
  ].entries()) {
    const start = now.plus({ days: d }).startOf("day").plus({ hours: h });
    const fmt = (x) => x.toFormat("yyyy-MM-dd'T'HH:mm");
    const e = {
      id: "demo" + i,
      title,
      category,
      zone,
      start: fmt(start),
      end: fmt(start.plus({ hours: d === 0 ? 24 : 2 })),
      registration,
      participants,
      close: registration === "Open" ? fmt(start.minus({ hours: 12 })) : "",
      venue: "Ascend Society • Discord",
      summary: "Join Ascend Society for " + title + ".",
      form:
        registration !== "Not Required" ? "https://forms.gle/ExampleOnly" : "",
      published: now.minus({ days: i + 1 }).toMillis(),
      banner: "/art" + (i % 5) + ".svg",
      reminders: defaults,
      override: i >= 22 ? "Cancelled" : "",
      version: 1,
      created: now.minus({ days: i + 1 }).toMillis(),
    };
    save(e);
    for (const j of plan(e)) queue(e, j.kind, j.at);
    queue(e, "publish", e.published, {}, "Simulated");
  }
  log(
    "demo2",
    "Created Valorant Showdown",
    "Mohammed Adnan",
    Date.now() - 7200000,
  );
  log(
    "demo1",
    "Scheduled reminders for Design Beyond Limits",
    "Oracle",
    Date.now() - 2700000,
  );
  log("demo0", "Published Neon Nexus", "Mohammed Adnan", Date.now() - 720000);
}
