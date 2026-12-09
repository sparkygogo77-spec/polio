// 🔲 DRAWBOX: runs tests/drawbox-ui.mjs while holding the dev server's reload socket open, so the idle-watch does not stop
// the server while the test waits its turn in the PC-wide browser queue.
// Run: node tests/drawbox-run.mjs http://localhost:3644
import { spawn } from "node:child_process";
const base = (process.argv[2] ?? "http://localhost:3644").replace(/\/$/, "");
let ws = null, stop = false;
const hold = () => {
  if (stop) return;
  try {
    ws = new WebSocket(`${base.replace(/^http/, "ws")}/_next/webpack-hmr`);
    ws.onclose = () => setTimeout(hold, 3000);
    ws.onerror = () => {};
  } catch { setTimeout(hold, 3000); }
};
hold();
const ping = setInterval(() => fetch(`${base}/api/version`).catch(() => {}), 60_000);
const child = spawn(process.execPath, ["--import", "../shared/pw-args.mjs", "tests/drawbox-ui.mjs", base], { stdio: "inherit", windowsHide: true, env: process.env });
child.on("exit", (code) => { stop = true; clearInterval(ping); try { ws?.close(); } catch { /* gone */ } process.exit(code ?? 1); });
