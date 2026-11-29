#!/usr/bin/env node
/**
 * 📊 THE BENCH: A TASK MANAGER IN THE BUILDER, AND A RING OF WHAT IS SLOWING IT.
 *
 * J (2026-11-25): "a task manager like interface … a % of not only my resources being used by what
 * specifically is using my resources and since the builders running kind of slow my benchmark will have
 * some kind of visualizer but maybe a ring of the possible things it could be you know like ram is on the ring".
 *
 *   1. the probe list is the whole Bench: one snapshot gives ring segments that add to 100, the biggest
 *      one lit, and one "Most likely slowing the Builder: …" line; a calm snapshot lights nothing;
 *   2. a new probe is one more entry: it shows on the ring with no other change;
 *   3. the Helper's reading is names and sums only (no pid, no command line), CPU % from two looks;
 *   4. GET /bench answers the Builder's origin only, and only GET: the Bench never changes a process;
 *   5. in the Builder: the Bench button opens the view on solface with the list (tab, board, apps with
 *      CPU % and RAM), the ring, and the line; with no Helper the Builder half still shows and says so;
 *   6. shut, it reads nothing: no more /bench calls.
 *
 *   npx next dev -p 3116      (or the live URL once merged)
 *   node tests/bench.mjs http://localhost:3116
 *
 * Covers: src/features/bench/probes.ts, src/features/bench/sample.ts, src/features/bench/BenchButton.tsx, src/features/bench/BenchPanel.tsx, src/features/bench/index.ts, helper/server/bench.ts, helper/server/server.ts
 */
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const URL_BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
let failed = 0;
const ok = (cond, name, extra = "") => { console.log(`${cond ? "  ok  " : "  FAIL"} ${name}${cond || !extra ? "" : `  (${extra})`}`); if (!cond) failed++; };

const GB = 2 ** 30, MB = 2 ** 20;
const PC = {
  ok: true, at: 1, cores: 20, cpu: 12, memTotal: 16 * GB, memFree: 1.5 * GB,
  apps: [
    { name: "claude", count: 18, cpu: 1.1, memBytes: 3.8 * GB, gpu: 1 },
    { name: "node: dev server", count: 2, cpu: 2, memBytes: 3.1 * GB, gpu: 0 },
    { name: "brave", count: 14, cpu: 0.4, memBytes: 1.7 * GB, gpu: 3 },
    { name: "Discord", count: 6, cpu: 0.1, memBytes: 0.9 * GB, gpu: 0 },
  ],
};

/* ---------------------------------------------------------------- 1, 2: the probe list */
{
  console.log("1. one snapshot, one ring");
  const { PROBES, ring } = await import("../src/features/bench/probes.ts");
  const snap = { windowMs: 2000, fps: 22, worstGapMs: 400, blockedMs: 300, heapUsed: 100 * MB, heapLimit: 4 * GB, dom: 13632, parts: 800, netCount: 3, netBytes: 20_000, pc: PC };
  const r = ring(snap);
  const sum = r.segments.reduce((n, s) => n + s.pct, 0);
  ok(Math.abs(sum - 100) < 0.01, "the segments add to 100", String(sum));
  ok(r.segments.length === PROBES.length, "every probe is a segment", `${r.segments.length} of ${PROBES.length}`);
  ok(r.segments.filter((s) => s.lit).length === 1, "exactly one is lit");
  const biggest = [...r.segments].sort((a, b) => b.share - a.share)[0];
  ok(r.top?.id === biggest.id && r.top.lit, "the lit one is the biggest share", `${r.top?.id} vs ${biggest.id}`);
  ok(r.line.startsWith("Most likely slowing the Builder: "), "one plain line names it", r.line);
  ok(r.rows.some((x) => /^Board: 800 parts$/.test(x.name)) && r.rows.some((x) => /Brave/.test(x.name)) && r.rows.some((x) => x.name === "Claude ×18"), "the list has the board and the apps by plain names", r.rows.map((x) => x.name).join(" | "));
  const calm = ring({ windowMs: 2000, fps: 60, worstGapMs: 17, blockedMs: 0, heapUsed: 50 * MB, heapLimit: 4 * GB, dom: 900, parts: 40, netCount: 0, netBytes: 0, pc: { ...PC, cpu: 3, memFree: 10 * GB, apps: [] } });
  ok(!calm.top && calm.segments.every((s) => !s.lit) && /Nothing stands out/.test(calm.line), "a calm PC lights nothing and says so", calm.line);
  const alone = ring({ ...snap, pc: null });
  ok(alone.segments.length > 0 && alone.missing.includes("RAM") && Math.abs(alone.segments.reduce((n, s) => n + s.pct, 0) - 100) < 0.01, "with no Helper the Builder's probes still make a whole ring", alone.missing.join(","));

  console.log("2. a later benchmark is one more probe");
  const more = [...PROBES, { id: "fans", name: "Fans", unit: "rpm", colour: "#fff", group: "pc", cause: () => "the fans are loud", read: () => ({ text: "5,000 rpm", share: 1 }) }];
  const r2 = ring(snap, more);
  ok(r2.segments.length === PROBES.length + 1 && r2.top?.id === "fans" && /the fans are loud/.test(r2.line), "it is on the ring and can be the lit one", r2.line);
}

/* ---------------------------------------------------------------- 3: the Helper's reading */
const Bench = await import("../helper/server/bench.ts");
{
  console.log("3. the Helper's reading is names and sums");
  const procs = (cpu) => [
    { pid: 0, name: "System Idle Process", memBytes: 8, cpuMs: 999999 + cpu * 50 },
    { pid: 10, name: "brave.exe", memBytes: 500 * MB, cpuMs: 1000 + cpu },
    { pid: 11, name: "brave.exe", memBytes: 300 * MB, cpuMs: 1000 + cpu },
    { pid: 20, name: "node.exe", cmd: "\"C:\\Program Files\\nodejs\\node.exe\" C:\\Users\\someone\\secret-folder\\node_modules\\next\\dist\\server\\lib\\start-server.js", memBytes: 3 * GB, cpuMs: 5000 + cpu * 2 },
    { pid: 21, name: "node.exe", cmd: "node C:\\Users\\someone\\AppData\\Local\\Programs\\Polio Helper\\polio\\helper\\server\\main.ts --tray", memBytes: 40 * MB, cpuMs: 10 },
  ];
  const first = Bench.benchFrom(null, { at: 1000, procs: procs(0) }, 4, 16 * GB, 2 * GB);
  ok(first.cpu === null && first.apps.every((a) => a.cpu === null), "one look has no CPU % yet (it is a difference)");
  const now = Bench.benchFrom({ at: 1000, procs: procs(0) }, { at: 2000, procs: procs(400), gpu: { 10: 7, 11: 2 } }, 4, 16 * GB, 2 * GB);
  const by = Object.fromEntries(now.apps.map((a) => [a.name, a]));
  ok(by.brave?.count === 2 && by.brave.memBytes === 800 * MB && by.brave.cpu === 20 && by.brave.gpu === 9, "an app is its processes summed: count, RAM, CPU %, GPU %", JSON.stringify(by.brave));
  ok(by["node: dev server"]?.cpu === 20 && by["node: Polio Helper"]?.count === 1, "node is named by its job", now.apps.map((a) => a.name).join(","));
  ok(now.cpu === 40, "the PC's CPU % leaves the idle process out", String(now.cpu));
  const wire = JSON.stringify(now);
  ok(!/pid|cmd|secret-folder|someone|Program Files|\.exe/.test(wire), "no pid, path or command line leaves", wire.slice(0, 200));
  const many = Bench.benchFrom(null, { at: 1, procs: Array.from({ length: 40 }, (_, i) => ({ pid: i + 1, name: `app${i}.exe`, memBytes: (i + 1) * MB, cpuMs: 0 })) }, 4, 1, 1);
  ok(many.apps.length === Bench.BENCH_TOP + 1 && many.apps.at(-1).name === "everything else" && many.apps.at(-1).count === 40 - Bench.BENCH_TOP, "a long list is the top apps and one 'everything else'");
}

/* ---------------------------------------------------------------- 4: the route */
{
  console.log("4. GET /bench is for the Builder, and only reads");
  const B = "https://builder.test";
  const Sv = await import("../helper/server/server.ts");
  const Pa = await import("../helper/server/pairing.ts");
  let reads = 0;
  Bench.setBenchSource({ read: async () => { reads++; return PC; }, close() {} });
  const helper = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B });
  const at = `http://127.0.0.1:${helper.port}/bench`;
  try {
    const good = await fetch(at, { headers: { origin: B } });
    const body = await good.json();
    ok(good.status === 200 && body.ok && body.apps.length === 4 && good.headers.get("access-control-allow-origin") === B, "the Builder's origin gets the reading", `${good.status}`);
    const stranger = await fetch(at, { headers: { origin: "https://evil.example" } });
    ok(stranger.status >= 400 && reads === 1, "another site gets nothing", `${stranger.status}, reads ${reads}`);
    const post = await fetch(at, { method: "POST", headers: { origin: B }, body: "{}" });
    ok(post.status === 405 && reads === 1, "POST is refused: nothing to change", `${post.status}`);
  } finally { await helper.close(); Bench.setBenchSource(null); }
}

/* ---------------------------------------------------------------- 5, 6: in the Builder */
{
  console.log(`5. the Bench in the Builder (${URL_BASE})`);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
    let calls = 0, helperUp = true;
    await page.route("http://127.0.0.1:47821/bench", (r) => { calls++; return helperUp ? r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(PC) }) : r.abort(); });
    await openBoard(page, URL_BASE, "solface");
    const button = page.locator("[data-bench-button]");
    ok((await button.count()) === 1, "the Bench button is in the top bar");
    if (await button.count()) {
      await button.click();
      const panel = page.locator("[data-bench-panel]");
      await panel.waitFor({ timeout: 5000 }).catch(() => {});
      await page.waitForFunction(() => document.querySelectorAll("[data-bench-row]").length >= 5 && document.querySelector("[data-bench-line]")?.textContent?.length > 10, null, { timeout: 12000 }).catch(() => {});
      const seen = await page.evaluate(() => ({
        rows: [...document.querySelectorAll("[data-bench-row]")].map((r) => r.textContent.replace(/\s+/g, " ").trim()),
        segs: [...document.querySelectorAll("[data-bench-seg]")].map((s) => ({ id: s.getAttribute("data-bench-seg"), pct: Number(s.getAttribute("data-pct")), lit: s.getAttribute("data-lit") === "true" })),
        line: document.querySelector("[data-bench-line]")?.textContent ?? "",
        lines: document.querySelectorAll("[data-bench-line]").length,
        note: !!document.querySelector("[data-bench-helper-note]"),
        box: document.querySelector("[data-bench-panel]")?.getBoundingClientRect().toJSON(),
      }));
      ok(seen.rows.length >= 5, "the list has the tab, the board and the apps", `${seen.rows.length} rows`);
      ok(seen.rows.some((r) => /Board: 800 parts/.test(r)), "the board is a row, by its part count", seen.rows.join(" | ").slice(0, 300));
      ok(seen.rows.some((r) => /Claude ×18/.test(r) && /3\.8 GB/.test(r) && /1\.1%/.test(r)), "an app row has its CPU % and RAM", seen.rows.find((r) => /Claude/.test(r)) ?? "no Claude row");
      const sum = seen.segs.reduce((n, s) => n + s.pct, 0);
      ok(seen.segs.length >= 7 && Math.abs(sum - 100) < 0.5, "the ring's segments add to 100", `${seen.segs.length} segments, ${sum}`);
      ok(seen.segs.filter((s) => s.lit).length === 1, "one segment is lit", seen.segs.filter((s) => s.lit).map((s) => s.id).join(","));
      ok(seen.lines === 1 && /^Most likely slowing the Builder: /.test(seen.line), "one line under it says the most likely cause", seen.line);
      ok(!seen.note, "with the Helper answering, no Helper note");
      ok(!!seen.box && seen.box.height <= 950 && seen.box.right <= 1500 && seen.box.left >= 0, "the view fits the window", JSON.stringify(seen.box));
      if (process.env.BENCH_SHOT) await page.screenshot({ path: process.env.BENCH_SHOT });

      helperUp = false;
      await page.waitForSelector("[data-bench-helper-note]", { timeout: 12000 }).catch(() => {});
      const alone = await page.evaluate(() => ({ note: document.querySelector("[data-bench-helper-note]")?.textContent ?? "", rows: document.querySelectorAll("[data-bench-row]").length, segs: [...document.querySelectorAll("[data-bench-seg]")].reduce((n, s) => n + Number(s.getAttribute("data-pct")), 0), line: document.querySelector("[data-bench-line]")?.textContent ?? "" }));
      ok(/Helper/.test(alone.note) && alone.rows >= 2 && Math.abs(alone.segs - 100) < 0.5 && alone.line.length > 10, "with no Helper the Builder half still shows, and says the PC half needs the Helper", JSON.stringify(alone));
      if (process.env.BENCH_SHOT) await page.screenshot({ path: process.env.BENCH_SHOT.replace(/\.png$/, "-no-helper.png") });

      console.log("6. shut, it reads nothing");
      await page.keyboard.press("Escape");
      await page.waitForSelector("[data-bench-panel]", { state: "detached", timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(500);
      const before = calls;
      await page.waitForTimeout(5000);
      ok((await page.locator("[data-bench-panel]").count()) === 0 && calls === before, "no /bench calls once it is shut", `${calls - before} more`);
    }
  } finally { await browser.close(); }
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
