import { members } from "./members.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { demo, data, transaction, mutate, all, check, log } from "./store.mjs";
import { start, deleteMessages } from "./worker.mjs";
import { startPresence } from "./presence.mjs";
const port = Number(process.env.SERVER_PORT || process.env.PORT || 4173);
const users = demo ? {} : JSON.parse(process.env.ORACLE_USERS || "{}");
if (!demo && !Object.values(users).some((x) => x.role === "admin"))
  throw Error("Set ORACLE_USERS with an admin.");
const sessions = new Map(),
  failures = new Map();
const demoUser = { name: "Mohammed Adnan", role: "admin" };
const types = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  svg: "image/svg+xml",
  png: "image/png",
  woff2: "font/woff2",
};
export async function handler(req, res) {
  const json = (obj, code = 200) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(obj));
  };
  try {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; img-src 'self' data: https://cdn.discordapp.com; style-src 'self' 'unsafe-inline'",
    );
    const path = req.url.split("?")[0];
    if (demo && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host))
      return json({}, 403);
    const token = req.headers.cookie?.match(/(?:^|; )oracle=([a-f0-9]+)/)?.[1];
    const session = sessions.get(token);
    const user = demo
      ? demoUser
      : session?.expires > Date.now()
        ? session.user
        : null;
    if (req.method === "POST") {
      check(
        req.headers["content-type"] === "application/json" &&
          (!req.headers.origin ||
            new URL(req.headers.origin).host === req.headers.host),
        "Invalid request.",
      );
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        check(size < 19000000, "File too large.");
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString());
      if (path === "/api/login" && !demo) {
        const { name, password } = body;
        check(
          typeof name === "string" && typeof password === "string",
          "Invalid login.",
        );
        const record = Object.hasOwn(users, name) && users[name];
        const key = req.socket.remoteAddress;
        const attempts = (failures.get(key) || []).filter(
          (t) => t > Date.now() - 60000,
        );
        check(attempts.length < 10, "Too many attempts. Wait a minute.");
        failures.set(key, [...attempts, Date.now()]);
        const hash = scryptSync(String(password), record?.salt || "oracle", 64);
        check(
          record && timingSafeEqual(hash, Buffer.from(record.hash, "hex")),
          "Invalid username or password.",
        );
        const id = randomBytes(32).toString("hex");
        sessions.set(id, {
          user: { name, role: record.role },
          expires: Date.now() + 28800000,
        });
        res.setHeader(
          "Set-Cookie",
          "oracle=" +
            id +
            "; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800" +
            (process.env.LOCAL_HTTP === "1" ? "" : "; Secure"),
        );
        log(null, "Signed in", name);
        return json({});
      }
      if (path === "/api/logout") {
        sessions.delete(token);
        return json({});
      }
      if (path === "/api/members" && user?.role === "admin")
        return json(await members(body.query));
      if (path !== "/api/change" || user?.role !== "admin")
        return json({ error: "Administrator access required." }, 403);
      const receipts =
        body.action === "delete" && typeof body.id === "string"
          ? all(
              "SELECT channel, message FROM jobs WHERE event=? AND state='Sent' AND channel IS NOT NULL AND message IS NOT NULL",
              body.id,
            )
          : [];
      const id = transaction(() => mutate(body, user.name));
      const discord =
        body.action === "delete" && receipts.length
          ? await deleteMessages(receipts)
          : { deleted: 0, failed: 0 };
      return json({ id, discord });
    }
    if (path === "/api/data")
      return json(
        user
          ? {
              ...data(),
              user,
              configured: !demo && !!process.env.DISCORD_BOT_TOKEN,
            }
          : { user: null },
      );
    if (user && path.startsWith("/api/revision/"))
      return json(
        JSON.parse(
          all("SELECT snapshot FROM logs WHERE id=?", path.split("/").pop())[0]
            ?.snapshot || "null",
        ),
      );
    if (user && path.startsWith("/media/")) {
      const data = all("SELECT data FROM files WHERE id=?", path.slice(7))[0]
        ?.data;
      if (!data) return json({}, 404);
      res.setHeader("Content-Type", data.slice(5, data.indexOf(";")));
      return res.end(Buffer.from(data.split(",")[1], "base64"));
    }
    const file = /^\/(assets\/)?[\w.-]+\.(js|css|woff2|svg|png)$/.test(path)
      ? path
      : "/index.html";
    const buf = await readFile("dist" + file);
    res.setHeader("Content-Type", types[file.split(".").pop()]);
    res.end(buf);
  } catch (err) {
    if (!err.client) console.error(err.message);
    json(
      { error: err.client ? err.message : "Unable to process request." },
      400,
    );
  }
}
if (import.meta.main)
  createServer(handler).listen(
    port,
    demo
      ? "127.0.0.1"
      : process.env.SERVER_PORT
        ? "0.0.0.0"
        : process.env.HOST || "127.0.0.1",
    () => {
      start();
      if (!demo) startPresence();
      console.log("Oracle on http://127.0.0.1:" + port);
    },
  );
