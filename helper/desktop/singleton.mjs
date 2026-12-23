import { createConnection, createServer } from "node:net";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

// A tray click during teardown must reach the next instance. Only an owner
// that is opening or has actually focused its window can absorb a click.
export async function claim(pipe, activate) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const owner = createServer(async socket => {
      socket.on("error", () => {}); // The second launcher may already be gone.
      try { socket.end(await activate() ? "ok" : "retry"); }
      catch { socket.end("retry"); }
    });
    try {
      await once(owner.listen(pipe), "listening");
      return owner;
    } catch (error) {
      if (error.code !== "EADDRINUSE") throw error;
    }
    const socket = createConnection(pipe);
    socket.setTimeout(2000, () => socket.destroy());
    try {
      let reply = "";
      for await (const chunk of socket) reply += chunk;
      if (reply === "ok") return null;
    } catch (error) {
      if (!["EPIPE", "ECONNRESET", "ENOENT", "ERR_STREAM_PREMATURE_CLOSE"].includes(error.code)) throw error;
    } finally { socket.destroy(); }
    await delay(100);
  }
  throw new Error("The previous Neon panel hasn't closed yet.");
}
