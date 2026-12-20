const GATEWAY_URL = "wss://gateway.discord.gg/?v=10&encoding=json";
const FATAL_CODES = new Set([4004, 4010, 4011, 4012, 4013, 4014]);

let timer = null;
let socket = null;
let seq = null;
let backoff = 5000;
let stopped = false;

function stopHeartbeat() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

function connect(token) {
  if (stopped) return;
  const ws = new WebSocket(GATEWAY_URL);
  socket = ws;

  ws.addEventListener("message", (event) => {
    let payload;
    try {
      payload = JSON.parse(event.data);
    } catch {
      return;
    }
    if (payload.s !== null && payload.s !== undefined) seq = payload.s;

    if (payload.op === 10) {
      backoff = 5000;
      const interval = payload.d?.heartbeat_interval;
      stopHeartbeat();
      if (interval) {
        timer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ op: 1, d: seq }));
          }
        }, interval);
      }
      ws.send(
        JSON.stringify({
          op: 2,
          d: {
            token,
            intents: 0,
            properties: {
              os: process.platform,
              browser: "oracle",
              device: "oracle",
            },
            presence: {
              status: "online",
              activities: [{ name: "Ascend Society events", type: 3 }],
              afk: false,
            },
          },
        }),
      );
    } else if (payload.op === 1) {
      ws.send(JSON.stringify({ op: 1, d: seq }));
    } else if (payload.op === 7 || payload.op === 9) {
      ws.close();
    } else if (payload.t === "READY") {
      console.log(
        "Discord presence online as " + (payload.d?.user?.username || "Oracle"),
      );
    }
  });

  ws.addEventListener("close", (event) => {
    stopHeartbeat();
    if (socket === ws) socket = null;
    if (stopped) return;
    if (FATAL_CODES.has(event.code)) {
      console.error(
        "Discord presence stopped (code " +
          event.code +
          "). Check DISCORD_BOT_TOKEN.",
      );
      return;
    }
    const wait = backoff;
    backoff = Math.min(backoff * 2, 60000);
    setTimeout(() => connect(token), wait);
  });

  ws.addEventListener("error", () => {
    // Reconnect is handled in the close listener.
  });
}

export function startPresence() {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return;
  stopped = false;
  connect(token);
}

export function stopPresence() {
  stopped = true;
  stopHeartbeat();
  if (socket) {
    socket.close(1000, "Shutdown");
    socket = null;
  }
}
