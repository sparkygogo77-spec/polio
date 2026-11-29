#!/usr/bin/env node
/**
 * 📊 BENCH2: A RING OF YOUR CLAUDE CHATS IN THE BENCH, EACH IN ITS COLOUR, WITH WHAT IT USES.
 *
 * J (2026-11-26): "i expect this kind of thing for claude chat process usage with every chat being an associated chat
 * color and icon showing and the middle being the % of my CPU or ram or whatever is most intensive at the time and the
 * amount under it".
 *
 *   1. the Helper sums each chat program with everything under it (shells, node, browsers); Claude programs no chat
 *      owns are one "other Claude"; the rest of the PC is not in it; no pid leaves;
 *   2. the ring: one segment per chat, other Claude last and grey; the middle names the heavier of CPU and RAM;
 *   3. in the Builder, from a stubbed Helper answer (three chats, one stray): three coloured segments with their
 *      emoji plus one grey; the middle says RAM with its amount, and switches to CPU when the answer changes.
 *
 *   npx next dev -p 3116      (or the live URL once merged)
 *   node tests/bench2.mjs http://localhost:3116
 *
 * Covers: src/features/bench/chats.ts, src/features/bench/BenchPanel.tsx, src/features/bench/sample.ts, helper/server/bench.ts
 */
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const URL_BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
let failed = 0;
const ok = (cond, name, extra = "") => { console.log(`${cond ? "  ok  " : "  FAIL"} ${name}${cond || !extra ? "" : `  (${extra})`}`); if (!cond) failed++; };
const GB = 2 ** 30, MB = 2 ** 20;

/* ---------------------------------------------------------------- 1: the Helper's sums */
{
  console.log("1. each chat program with everything under it");
  const Bench = await import("../helper/server/bench.ts");
  const procs = (t) => [
    { pid: 1, ppid: 0, name: "explorer.exe", memBytes: 100 * MB, cpuMs: 0 },
    { pid: 10, ppid: 1, name: "claude.exe", memBytes: 300 * MB, cpuMs: 0 },          // the desktop app: other Claude
    { pid: 100, ppid: 10, name: "claude.exe", memBytes: 350 * MB, cpuMs: 1000 + t },  // chat A
    { pid: 101, ppid: 100, name: "bash.exe", memBytes: 10 * MB, cpuMs: 0 },
    { pid: 102, ppid: 101, name: "node.exe", cmd: "node C:\\Users\\someone\\secret\\next dev -p 3116", memBytes: 2 * GB, cpuMs: 5000 + t * 3 },
    { pid: 103, ppid: 102, name: "chrome-headless-shell.exe", memBytes: 400 * MB, cpuMs: 0 },
    { pid: 200, ppid: 10, name: "claude.exe", memBytes: 320 * MB, cpuMs: 0 },          // chat B
    { pid: 300, ppid: 10, name: "claude.exe", memBytes: 330 * MB, cpuMs: 0 },          // chat C
    { pid: 400, ppid: 10, name: "claude.exe", memBytes: 200 * MB, cpuMs: 0 },          // a chat program no row names: other
    { pid: 500, ppid: 1, name: "brave.exe", memBytes: 900 * MB, cpuMs: 0 },           // not Claude: not in the ring
  ];
  const chats = new Map([[100, { chat: "local_a", name: "📊 BENCH2: ring" }], [200, { chat: "local_b", name: "🧹 SWEEP: x" }], [300, { chat: "local_c", name: "Coordinator 30" }]]);
  const now = Bench.benchFrom({ at: 1000, procs: procs(0) }, { at: 2000, procs: procs(100) }, 4, 16 * GB, 2 * GB, chats);
  const by = Object.fromEntries(now.chats.map((c) => [c.chat ?? "other", c]));
  ok(now.chats.length === 4, "three chats and one other Claude", now.chats.map((c) => c.name).join(" | "));
  ok(by.local_a?.count === 4 && by.local_a.memBytes === 350 * MB + 10 * MB + 2 * GB + 400 * MB, "a chat's sum takes in its shell, node and browser", JSON.stringify(by.local_a));
  ok(by.local_a?.cpu === 10, "its CPU % is all of its tree's", String(by.local_a?.cpu));
  ok(by.other?.name === "other Claude" && by.other.count === 2 && by.other.memBytes === 500 * MB, "the desktop app and an unnamed chat program are other Claude", JSON.stringify(by.other));
  ok(now.chats.at(-1).chat === null, "other Claude comes last");
  ok(!now.chats.some((c) => c.memBytes >= 900 * MB && c.count === 1), "programs outside Claude are not in it");
  const wire = JSON.stringify(now.chats);
  ok(!/pid|secret|someone|\.exe/.test(wire), "no pid, path or command line leaves", wire.slice(0, 160));
  ok(Bench.benchFrom(null, { at: 1, procs: procs(0) }, 4, 16 * GB, 2 * GB).chats.length === 1, "with no chats-now file every Claude program is other Claude");
}

/* ---------------------------------------------------------------- 2: the ring and its middle */
const ramHeavy = [
  { chat: "local_a", name: "📊 BENCH2: ring", count: 4, cpu: 1.5, memBytes: 2.8 * GB, gpu: 0 },
  { chat: "local_b", name: "🧹 SWEEP: sweep", count: 2, cpu: 0.4, memBytes: 0.4 * GB, gpu: 0 },
  { chat: "local_c", name: "🧭 C30: coordinator", count: 3, cpu: 0.6, memBytes: 0.5 * GB, gpu: 0 },
  { chat: null, name: "other Claude", count: 6, cpu: 0.2, memBytes: 0.6 * GB, gpu: 0 },
];
const cpuHeavy = ramHeavy.map((c, i) => ({ ...c, cpu: [40, 5, 3, 1][i] }));
{
  console.log("2. the ring: a segment per chat, the middle the heavier of CPU and RAM");
  const { chatRing, OTHER_COLOUR } = await import("../src/features/bench/chats.ts");
  const r = chatRing(ramHeavy, 20, 16 * GB, () => null);
  ok(Math.abs(r.segs.reduce((n, s) => n + s.pct, 0) - 100) < 0.01, "the segments add to 100");
  ok(r.segs.map((s) => s.emoji).join("") === "📊🧭🧹" && r.segs.at(-1).colour === OTHER_COLOUR, "each chat has its emoji, biggest first, other Claude last and grey", r.segs.map((s) => s.emoji + s.code).join(","));
  ok(r.middle?.kind === "RAM" && Math.round(r.middle.pct) === 27 && r.middle.amount === "4.3 GB", "RAM heavier: the middle is the chats' RAM share with the amount", JSON.stringify(r.middle));
  const c = chatRing(cpuHeavy, 20, 16 * GB, (id) => (id === "local_a" ? { emoji: "📊", code: "BENCH2", colour: "#ff4d4d" } : null));
  ok(c.middle?.kind === "CPU" && c.middle.pct === 49 && /cores/.test(c.middle.amount), "CPU heavier: it says CPU", JSON.stringify(c.middle));
  ok(c.segs[0].colour === "#ff4d4d" && c.segs[0].id === "local_a", "a chat the board knows takes its state colour");
}

/* ---------------------------------------------------------------- 3: in the Builder */
{
  console.log(`3. in the Builder (${URL_BASE})`);
  const PC = { ok: true, at: 1, cores: 20, cpu: 12, memTotal: 16 * GB, memFree: 1.5 * GB, apps: [{ name: "claude", count: 15, cpu: 2.7, memBytes: 4.3 * GB, gpu: 0 }], chats: ramHeavy };
  let answer = PC;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
    await page.route("http://127.0.0.1:47821/bench", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(answer) }));
    await openBoard(page, URL_BASE, "solface");
    await page.locator("[data-bench-button]").click();
    await page.waitForSelector("[data-bench-chat-seg]", { timeout: 12000 }).catch(() => {});
    const look = () => page.evaluate(() => ({
      segs: [...document.querySelectorAll("[data-bench-chat-seg]")].map((s) => ({ id: s.getAttribute("data-bench-chat-seg"), colour: s.getAttribute("data-colour"), other: s.getAttribute("data-other") === "true", pct: Number(s.getAttribute("data-pct")) })),
      icons: [...document.querySelectorAll("[data-bench-chat-icon]")].map((t) => t.textContent),
      middle: document.querySelector("[data-bench-chat-middle]")?.textContent ?? "",
      amount: document.querySelector("[data-bench-chat-amount]")?.textContent ?? "",
      rows: [...document.querySelectorAll("[data-bench-chat]")].map((r) => r.textContent.replace(/\s+/g, " ").trim()),
      box: document.querySelector("[data-bench-panel]")?.getBoundingClientRect().toJSON(),
    }));
    const a = await look();
    const chatSegs = a.segs.filter((s) => !s.other), grey = a.segs.filter((s) => s.other);
    ok(chatSegs.length === 3 && new Set(chatSegs.map((s) => s.colour)).size === 3 && chatSegs.every((s) => s.colour && s.colour !== "#8b8b96"), "three coloured chat segments, each its own shade", JSON.stringify(a.segs));
    ok(grey.length === 1 && grey[0].colour === "#8b8b96", "one grey other Claude");
    ok(a.icons.length === 3 && ["📊", "🧹", "🧭"].every((e) => a.icons.includes(e)), "each chat's emoji is beside its segment", a.icons.join(""));
    ok(/^27% RAM$/.test(a.middle) && a.amount === "4.3 GB", "the middle names RAM with its amount", `${a.middle} / ${a.amount}`);
    ok(a.rows.length === 4 && a.rows.some((r) => /📊 BENCH2/.test(r) && /2\.8 GB/.test(r) && /1\.5%/.test(r)), "the list names each chat with its CPU % and RAM", a.rows.join(" | "));
    ok(!!a.box && a.box.bottom <= 950 && a.box.top >= 0, "the Bench still fits the window", JSON.stringify(a.box));
    if (process.env.BENCH_SHOT) await page.locator("[data-bench-panel]").screenshot({ path: process.env.BENCH_SHOT });

    answer = { ...PC, cpu: 52, chats: cpuHeavy };
    await page.waitForFunction(() => /CPU/.test(document.querySelector("[data-bench-chat-middle]")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
    const b = await look();
    ok(/^49% CPU$/.test(b.middle) && /of 20 cores/.test(b.amount), "it switches to CPU when CPU is heavier", `${b.middle} / ${b.amount}`);
    if (process.env.BENCH_SHOT) await page.locator("[data-bench-panel]").screenshot({ path: process.env.BENCH_SHOT.replace(/\.png$/, "-cpu.png") });

    answer = { ...PC, chats: undefined };
    await page.waitForSelector("[data-bench-chat-note]", { timeout: 8000 }).catch(() => {});
    const c = await page.evaluate(() => ({ note: document.querySelector("[data-bench-chat-note]")?.textContent ?? "", segs: document.querySelectorAll("[data-bench-chat-seg]").length }));
    ok(/Helper update/.test(c.note) && c.segs === 0, "a Helper from before says so in one line", JSON.stringify(c));
  } finally { await browser.close(); }
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
