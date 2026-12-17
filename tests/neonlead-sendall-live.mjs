#!/usr/bin/env node
/**
 * ♊ NEONLEAD (J, 16 Dec: "send all of our design requests at once … have one neon chat sort it out"): the real Send all.
 * Every waiting design request in Pleo's agents/ext/nano/waiting goes as ONE message (10 pictures a message at most)
 * into the Neon chat (the chat J's Gemini window shows: the Desert Eagle one), through this checkout's Helper code and
 * his signed-in Brave. Waits for Gemini, then saves the words sent, the answer and the pictures under
 * handovers/open/neonlead/sendall/ for J's review page. NOT part of the suite.
 *
 *   node --import ../shared/pw-args.mjs tests/neonlead-sendall-live.mjs
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { chromium } from "playwright-core";

const PLEO = resolve(process.cwd(), "..");
const OUT = join(PLEO, "handovers", "open", "neonlead", process.argv[2] || "sendall");
mkdirSync(OUT, { recursive: true });
const port = JSON.parse(readFileSync(join(PLEO, "agents", "ext", "nano", "window.json"), "utf8")).port;
const cdp = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 8000 });
const gpage = cdp.contexts()[0].pages().find((p) => p.url().includes("gemini.google.com"));
if (!gpage) { console.log("J's Gemini window is not open"); process.exit(1); }
const L = await import("../helper/server/nanolink.ts"), G = await import("../helper/server/geminiGate.ts");
const chat = L.chatLink(gpage.url());
console.log(`[sendall] the Neon chat: ${chat}`);
const before = L.readRuns(PLEO, 400).length;
const r = G.sendAllHeld(PLEO, {}, chat ?? undefined);
console.log(`[sendall] ${JSON.stringify(r)}`);
if (!r.ok) process.exit(1);
const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await new Promise((x) => setTimeout(x, 3000)); } return null; };
const runs = await until(() => { const all = L.readRuns(PLEO, 400, (x) => x.from === "neon" && /Send all/.test(x.title ?? "")); const mine = all.slice(0, r.batches); return all.length && L.readRuns(PLEO, 400).length >= before + r.batches ? mine : null; }, r.batches * 16 * 60_000);
await gpage.screenshot({ path: join(OUT, "gemini-after.png") }).catch(() => null);
const got = (runs ?? []).reverse();
got.forEach((x, i) => {
  writeFileSync(join(OUT, `message-${i + 1}.prompt.md`), x.prompt);
  writeFileSync(join(OUT, `message-${i + 1}.answer.md`), `${x.state}${x.error ? `: ${x.error}` : ""}\n\n${x.text ?? ""}`);
  for (const p of x.pictures) copyFileSync(join(PLEO, p), join(OUT, `m${i + 1}-${basename(p)}`));
});
writeFileSync(join(OUT, "runs.json"), JSON.stringify(got.map((x) => ({ id: x.id, state: x.state, error: x.error, ms: x.ms, pictures: x.pictures, chatUrl: x.chatUrl })), null, 2));
console.log(`[sendall] ${got.length} message(s): ${got.map((x) => `${x.state} ${x.pictures.length} pictures ${Math.round((x.ms ?? 0) / 1000)} s`).join(" · ")}`);
process.exit(0);
