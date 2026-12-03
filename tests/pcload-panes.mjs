/**
 * 🌡 PCLOAD (J, 3 Dec: "make it more obvious in the chat pane of what is doing it for whjat and maybe make it jumpable
 * to what its doing"): each chat pane lists what that chat runs now, with its memory and share of the PC, and a press
 * on that weight jumps to it (a server opens its page, a test opens the chat running it).
 *
 * A Pleo folder in temp: four files in agents/running/ (a live server label, a label whose process ended, a test the
 * browser preload labelled, chats-now.json, which is no label) and the tray's load file (agents/running/load-now.jsonl).
 * No browser: the Helper's watch read lists only what is alive, each with kind, MB and CPU %, plus an unlabelled test
 * aimed at a chat's server; with a stale load file it lists labels as before (an older tray). The Builder's parser
 * keeps the new fields, and the pane's feed line carries "1.2 GB · 58% CPU", its port, and where a press goes.
 *
 *   node tests/pcload-panes.mjs
 *   PCLOAD_ROOT=<another checkout> node tests/pcload-panes.mjs     # the same checks against another checkout (red on base)
 * Covers: helper/server/watch.ts (readWatch, readLoad), src/features/agents/watch/watch.ts, src/features/agents/panel/oneFeed.ts
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = resolve(process.env.PCLOAD_ROOT || join(import.meta.dirname, ".."));
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const pleo = mkdtempSync(join(tmpdir(), "pcload-panes-"));
const run = join(pleo, "agents", "running");
mkdirSync(run, { recursive: true });
mkdirSync(join(pleo, "agents", "hooks", "sessions"), { recursive: true });
mkdirSync(join(pleo, "handovers"), { recursive: true });
const now = Date.now();
writeFileSync(join(run, "1111.json"), JSON.stringify({ pid: 1111, session: "RIGSCROLL", purpose: "Builder dev server for lane RIGSCROLL", port: 3395, created: now - 600_000 }));
writeFileSync(join(run, "2222.json"), JSON.stringify({ pid: 2222, session: "RIGSCROLL", purpose: "an old server that ended", port: 3390, created: now - 9_000_000 }));
writeFileSync(join(run, "3333.json"), JSON.stringify({ pid: 3333, session: "RIGSCROLL", purpose: "testing tests/rigscroll-view.mjs: the spider crab walks", by: "pw-args", created: now - 60_000 }));
writeFileSync(join(run, "chats-now.json"), JSON.stringify({ updated: new Date().toISOString(), chats: [] }));
const load = (at) => JSON.stringify({ at, jobs: [
  { file: "1111.json", lane: "RIGSCROLL", purpose: "Builder dev server for lane RIGSCROLL", port: 3395, kind: "server", mb: 1095, cpu: 0, created: now - 600_000 },
  { file: "3333.json", lane: "RIGSCROLL", purpose: "testing tests/rigscroll-view.mjs: the spider crab walks", port: 0, kind: "test", mb: 1193, cpu: 58, created: now - 60_000 },
  { file: null, lane: "CROCWALK", purpose: "testing tests/crocwalk-live.mjs (no label)", port: 0, kind: "test", mb: 2500, cpu: 31, created: now - 30_000 },
] }) + "\n";

try {
  const H = await imp("helper/server/watch.ts");
  const W = await imp("src/features/agents/watch/watch.ts");
  const F = await imp("src/features/agents/panel/oneFeed.ts");
  const dirs = { pleo, projects: join(pleo, "no-projects") };

  writeFileSync(join(run, "load-now.jsonl"), load(now - 5_000));
  const r = H.readWatch(dirs, now);
  const purposes = r.jobs.map((j) => j.purpose);
  check("a label whose process ended is not listed", !purposes.includes("an old server that ended"), JSON.stringify(purposes));
  check("chats-now.json is no job", r.jobs.length === 3, `${r.jobs.length} jobs`);
  const srv = r.jobs.find((j) => j.port === 3395), test = r.jobs.find((j) => j.lane === "RIGSCROLL" && j.kind === "test"), croc = r.jobs.find((j) => j.lane === "CROCWALK");
  check("the server carries kind, memory and CPU", srv?.kind === "server" && srv?.mb === 1095 && srv?.cpu === 0, JSON.stringify(srv));
  check("the preload's test carries its weight", test?.mb === 1193 && test?.cpu === 58, JSON.stringify(test));
  check("a test no label names, aimed at a chat's server, is listed under that chat", croc?.kind === "test" && croc?.mb === 2500, JSON.stringify(croc));
  check("no pid or path leaves the PC", !JSON.stringify(r.jobs).match(/"pid"|C:\\\\|1111\.json/), JSON.stringify(r.jobs).slice(0, 200));

  writeFileSync(join(run, "load-now.jsonl"), load(now - 10 * 60_000));
  const old = H.readWatch(dirs, now);
  check("a stale load file (no tray): labels listed as before, without weights", old.jobs.length === 3 && old.jobs.every((j) => j.mb === null && j.cpu === null), JSON.stringify(old.jobs.map((j) => [j.purpose.slice(0, 20), j.mb])));
  check("…and the preload's label still reads as a test", old.jobs.find((j) => j.purpose.startsWith("testing"))?.kind === "test");

  const parsed = W.readWatch(JSON.parse(JSON.stringify(r)));
  const pjobs = parsed?.jobs ?? [];
  check("the Builder's parser keeps kind, MB and CPU", pjobs.some((j) => j.kind === "test" && j.mb === 1193 && j.cpu === 58), JSON.stringify(pjobs).slice(0, 200));

  const lines = F.oneFeed({ steps: [], jobs: [
    { ...srv, chat: "local_rig" },
    { ...test, chat: "local_rig" },
  ], now }, () => "");
  const sl = lines.find((l) => l.words.startsWith("Builder dev")), tl = lines.find((l) => l.words.startsWith("testing"));
  check("the server line shows its weight and port, and opens its page", sl?.meta === "1.1 GB · 0% CPU · port 3395" && sl?.href === "http://localhost:3395", JSON.stringify([sl?.meta, sl?.href]));
  check("the test line shows its weight and opens the chat running it", tl?.meta === "1.2 GB · 58% CPU" && tl?.href === "claude://code/continue?session=local_rig", JSON.stringify([tl?.meta, tl?.href]));
  check("the hover says what it is and how heavy", /^Test: testing/.test(tl?.hover ?? "") && /Now: 1\.2 GB · 58% CPU/.test(tl?.hover ?? ""), tl?.hover);
} catch (e) {
  check("loads", false, String(e?.message ?? e).slice(0, 200));
} finally {
  rmSync(pleo, { recursive: true, force: true });
}
const bad = results.filter((x) => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
