#!/usr/bin/env node
/**
 * 📏 SIZECHART (J, 12 Dec 2026: "i need a way to create the size chart which should be side be side with the apex chart
 * saying what kills what"): the rules with no browser, then the page with the mouse in a real Builder, on J's own model
 * files read from the disk. The Helper is a stand-in: nothing here reaches J's.
 *
 * 1 every mob, Steve, a villager and a block on one ground line at one scale, smallest first · 2 dragged and typed
 * heights, length and width follow, the ruler, undo, reset · 3 one saved file, the sandbox and the mod read it · 4 the
 * grid and the ladder, a cell changed with its reason · 5 a size re-suggests guesses and never his picks; a cell shows
 * the two · 6 two pressed stand together in the sandbox at their sizes · no panel over another.
 *
 *   START_DEV=1 node --import ../shared/pw-args.mjs tests/sizechart.mjs http://localhost:3780     (RULES=1: no browser)
 *   LIGHT=1: no server at all, the page and the sandbox's stage bundled alone (a PC short of memory; it does not prove the Builder round them)
 *   SHOTS=<dir> keeps the pictures · ONLY=trex,wasp loads fewer mobs · PAIR=0 leaves the sandbox out
 * Covers: src/features/sizechart/**, src/features/creatures/sizes.ts, src/features/models/stage/guests.ts, src/features/models/stage/places.ts, helper/server/mobs.ts
 */
import "./lib/node-ts.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = (process.argv[2] ?? "http://localhost:3780").replace(/\/$/, "");
const LIB = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive";
const SHOTS = process.env.SHOTS ?? "";
let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const near = (a, b, by = 0.02) => Math.abs(a - b) <= by;

/* ------------------------------------------------------------------------------------------------ the rules, no browser */
const kv = new Map();
globalThis.localStorage = { getItem: (k) => kv.get(k) ?? null, setItem: (k, v) => void kv.set(k, String(v)), removeItem: (k) => void kv.delete(k) };
const C = await import("../src/features/sizechart/chart.ts");
const S = await import("../src/features/creatures/sizes.ts");
const { saveMobs, readMobs } = await import("../helper/server/mobs.ts");
const u = (p) => `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(p)}`;

const listed = C.mobsIn([
  { path: "creatures/trex/trex_r3_t3b.glb", ext: "glb", at: 9 }, { path: "creatures/trex/rn_trex_a101_kept.glb", ext: "glb", at: 5 }, { path: "creatures/trex/trex_r1_t1_baby.glb", ext: "glb", at: 99 },
  { path: "creatures/shark/megalodon_a100.glb", ext: "glb", at: 1 }, { path: "creatures/shark/shark_r1_t1.glb", ext: "glb", at: 1 }, { path: "creatures/shark/ocean/env_ocean.glb", ext: "glb", at: 1 },
  { path: "creatures/gun1911/rn_1911_2_A.glb", ext: "glb", at: 1 }, { path: "creatures/rings/ring_iris.glb", ext: "glb", at: 1 }, { path: "creatures/carriage/hope_carriage.glb", ext: "glb", at: 1 }, { path: "models_glb/red_lantern.glb", ext: "glb", at: 1 },
]);
check("R1. a creature's takes are one mob, his kept one first; guns, rings, worlds and babies are not mobs of their own", listed.map((m) => m.id).join() === "megalodon,shark,trex" && listed[2].takes[0].includes("kept") && !listed[2].takes.some((t) => t.includes("baby")), listed.map((m) => m.name).join(", "));

const mob = (name, file, h, l, w) => ({ name, file, came: { h, l, w } });
let c = { ...C.EMPTY, at: 1, mobs: { trex: mob("T-rex", "creatures/trex/a.glb", 12, 36, 7), mammoth: mob("Mammoth", "creatures/mammoth/a.glb", 6, 12, 6), wasp: mob("Wasp", "creatures/wasp/a.glb", 0.4, 0.8, 0.7), megalodon: mob("Megalodon", "creatures/shark/megalodon_a.glb", 9, 24, 13) } };
const half = C.withHeight(c, "trex", 6), d = C.dimsOf(half.mobs.trex);
check("R2. half as tall is half as long and half as wide", d.h === 6 && d.l === 18 && d.w === 3.5);
check("R3. who kills whom is a guess from the sizes until he says; both sides of a pair agree; land and sea never meet", C.cellOf(c, "trex", "mammoth").is === "kills" && C.cellOf(c, "mammoth", "trex").is === "loses" && C.cellOf(c, "trex", "mammoth").by === "guess" && C.cellOf(c, "megalodon", "mammoth").is === "avoids" && C.cellOf(c, "steve", "wasp").is === "kills");
const mine = C.withPick(c, "mammoth", "trex", { is: "kills", why: "Tusks first" }), tiny = C.withHeight(mine, "trex", 1);
check("R4. his pick holds whatever the size, with his reason, and is told apart when the sizes disagree", C.cellOf(tiny, "mammoth", "trex").by === "you" && C.cellOf(tiny, "mammoth", "trex").why === "Tusks first" && C.cellOf(mine, "trex", "mammoth").is === "loses" && !!C.cellOf(mine, "trex", "mammoth").now && !C.cellOf(tiny, "trex", "mammoth").now);
const ch = C.changesOf(mine, tiny);
check("R5. a new size names the guesses it flips, and only tells him about his own", ch.some((x) => x.yours) && ch.some((x) => !x.yours) && ch.every((x) => x.from !== x.to), ch.map((x) => `${x.a} ${x.to} ${x.b}${x.yours ? "*" : ""}`).join("; "));
const rungs = C.ladder(c);
check("R6. the ladder: the T-rex over the mammoth, the villager at the bottom; a shark is judged on those it can meet", rungs.findIndex((r) => r.mobs.some((m) => m.id === "trex")) < rungs.findIndex((r) => r.mobs.some((m) => m.id === "mammoth")) && rungs.at(-1).mobs.some((m) => m.id === "villager"), rungs.map((r) => `${r.score}: ${r.mobs.map((m) => m.name)}`).join(" | "));

kv.set(C.CHART_KEY, JSON.stringify(half));
check("R7. every part that asks how big a T-rex is gets the chart's answer; another take of it stands at the same height; a baby keeps its share", near(S.savedSize(u("creatures/trex/a.glb")), 0.5) && near(S.savedSize(u("creatures/trex/other.glb"), () => ({ h: 24, l: 1, w: 1 })), 0.25) && near(S.savedSize(u("creatures/trex/a_baby.glb")), 0.5) && S.savedSize(u("creatures/wasp/a.glb")) === null);
S.saveSize(u("creatures/trex/a.glb"), 2);
check("R8. a sandbox slider still wins for the one file it was moved on", S.savedSize(u("creatures/trex/a.glb")) === 2 && near(S.savedSize(u("creatures/trex/other.glb")), 0.25));

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sizechart-"));
const file = C.exportFile(mine), said = saveMobs(dir, file), mod = JSON.parse(fs.readFileSync(path.join(dir, "mobs", "polio_mobs.json"), "utf8"));
check("R9. the PC keeps one file every part can read, and the mod's shape beside it", said.ok && readMobs(dir).mobs.trex.came.h === 12 && mod.mobs["polio:mammoth"].kills.includes("polio:trex") && mod.mobs["polio:trex"].height === 12 && mod.mobs["polio:trex"].loses_to.includes("polio:mammoth"));
check("R10. nothing else gets through that door", !saveMobs(dir, { v: 1, mobs: {}, picks: {}, mod: {} }).ok && !saveMobs(dir, { v: 1, mobs: { x: { came: { h: "9" } } }, picks: {}, mod: {} }).ok && !saveMobs(dir, null).ok && fs.readdirSync(path.join(dir, "mobs")).length === 2);
check("R11. the file read back is the chart as it was", JSON.stringify(C.readChart(readMobs(dir))) === JSON.stringify(mine));
fs.rmSync(dir, { recursive: true, force: true });
if (process.env.RULES) { console.log(bad ? `${bad} failed` : "all green"); process.exit(bad ? 1 : 0); }

/* ------------------------------------------------------------------------------------- the page, with the mouse, for real */
const { chromium } = await import("playwright-core");
const { panelBoxes, overlaps, describe } = await import("./lib/no-overlap.mjs");
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const only = (process.env.ONLY ?? "").split(",").filter(Boolean), models = [];
const walk = (p) => { for (const n of fs.readdirSync(p, { withFileTypes: true })) { const f = path.join(p, n.name); if (n.isDirectory()) walk(f); else if (/\.(glb|blend)$/i.test(n.name)) { const q = path.relative(LIB, f).replaceAll("\\", "/"), id = C.mobOf(q)?.id; if (!only.length || only.includes(id)) models.push({ name: n.name.replace(/\.\w+$/, ""), path: q, ext: n.name.split(".").pop().toLowerCase(), at: Math.round(fs.statSync(f).mtimeMs), size: fs.statSync(f).size }); } } };
walk(path.join(LIB, "creatures"));
const want = C.mobsIn(models);
const LIGHT = process.env.LIGHT ? await (await import("./lib/light-page.mjs")).bundle("tests/lib/sizechart-light.tsx") : "", SITE = LIGHT ? "http://sizechart.test" : BASE;
if (LIGHT) console.log(`  (the page alone, ${Math.round(LIGHT.length / 1e6)} MB: no Builder round it)`);
const browser = await chromium.launch({ timeout: 900_000 }); // a busy PC takes minutes
const errors = [], posts = [];
/* START_DEV=1: this folder's dev server, started once the test's turn has come and stopped with it (one waiting in the line is stopped by the PC guard) */
const up = (p, ms = 240_000) => fetch(BASE + p, { signal: AbortSignal.timeout(ms) }).then((r) => r.ok, () => false);
if (process.env.START_DEV && !(await up("/api/version", 4000))) {
  const { spawn, spawnSync } = await import("node:child_process");
  const port = new URL(BASE).port, log = fs.openSync(path.resolve(`../agents/running/sizechart-${port}.log`), "w");
  const srv = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--webpack", "-p", port], { windowsHide: true, stdio: ["ignore", log, log], env: { ...process.env, NODE_OPTIONS: "", POLIO_TURBO_ROOT: "C:/Users/Josh/Downloads" } });
  spawnSync(process.execPath, [path.resolve("../agents/hooks/label.mjs"), String(srv.pid), "SIZECHART", "Builder dev server for tests/sizechart.mjs", port], { cwd: path.resolve("..") });
  process.on("exit", () => { spawnSync("taskkill", ["/PID", String(srv.pid), "/T", "/F"], { windowsHide: true }); });
  for (const p of ["/api/version", "/mobs"]) { const t0 = Date.now(); let ok = false; while (!ok && Date.now() - t0 < 5_400_000 && srv.exitCode === null) { ok = await up(p); if (!ok) await new Promise((r) => setTimeout(r, 2000)); } console.log(`  (warm ${p}: ${ok} after ${Math.round((Date.now() - t0) / 1000)} s)`); }
}
try {
  const ctx = await browser.newContext({ viewport: { width: 1720, height: 980 } });
  await ctx.route("http://127.0.0.1:47821/**", (r) => {
    const at = new URL(r.request().url()), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    const json = (b) => r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify(b) });
    if (at.pathname === "/projects/models") return json({ ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: models.length, groups: [{ name: "creatures", models }] }] });
    if (at.pathname === "/projects/model") { const f = path.join(LIB, at.searchParams.get("path")); return fs.existsSync(f) ? r.fulfill({ status: 200, headers: { ...cors, "content-type": "model/gltf-binary" }, body: fs.readFileSync(f) }) : r.fulfill({ status: 404, headers: cors, body: "" }); }
    if (at.pathname === "/lanes/mobs" && r.request().method() === "POST") { posts.push(r.request().postDataJSON()); return json({ ok: true }); }
    if (at.pathname === "/health") return json({ helper: true, paired: true, commit: "0", doors: [] });
    if (r.request().method() === "POST") return json({ ok: true });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  if (LIGHT) await ctx.route(SITE + "/**", (r) => (r.request().url().endsWith("/page.js") ? r.fulfill({ status: 200, contentType: "text/javascript", body: LIGHT }) : r.request().resourceType() === "document" ? r.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#06030c;height:100vh"><div id="root"></div><script src="/page.js"></script>' }) : r.fulfill({ status: 404, body: "" })));
  await ctx.addInitScript(() => addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.append(s); }));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { errors.push(e.message); if (errors.length < 4) console.log("  page error: " + String(e.stack).slice(0, 500)); });
  page.on("crash", () => console.log("  the page crashed"));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) console.log("  console: " + m.text().slice(0, 300)); });
  page.setDefaultTimeout(240_000);
  const shot = async (n) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${n}.jpg`), type: "jpeg", quality: 84, timeout: 120_000 }).catch((e) => console.log("  (no picture " + n + ": " + e.message.slice(0, 80) + ")")); };
  const until = async (fn, arg, ms = 240_000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 200 }).then(() => true, () => false);
  const chart = () => page.evaluate(() => JSON.parse(localStorage.getItem("polio.mobs.v1") ?? "{}"));
  const figs = () => page.evaluate(() => window.__sizechart.figures.map((f) => ({ id: f.id, h: f.came.h * f.k, wide: f.wide * f.k, at: f.at, scale: f.group.scale.y })));
  const still = () => until(() => window.__sizechart.figures.every((f) => Math.abs(f.x - f.at) < 1e-6));
  const cell = (a, b) => page.evaluate((k) => { const e = document.querySelector(`[data-apex-cell="${k}"]`); return e ? { is: e.dataset.is, by: e.dataset.by, flipped: "flipped" in e.dataset, differs: "differs" in e.dataset } : null; }, `${a}>${b}`);

  await page.goto(`${SITE}/mobs`, { waitUntil: "domcontentloaded", timeout: 900_000 });
  await page.waitForSelector("[data-sizechart]", { timeout: LIGHT ? 180_000 : 900_000 });
  await until((n) => Number(document.querySelector("[data-sizechart]")?.dataset.sizechart) >= n, want.length, 900_000);
  await until((n) => window.__sizechart?.figures.length >= n + 3, want.length, 300_000);
  await still();
  const f0 = await figs(), sorted = f0.every((f, i) => !i || f.h >= f0[i - 1].h - 1e-6);
  check(`1. every mob he has stands there with Steve, a villager and a block (${want.length} mobs)`, want.every((m) => f0.some((f) => f.id === m.id)) && ["steve", "villager", "block"].every((id) => f0.some((f) => f.id === id)), f0.map((f) => `${f.id} ${f.h.toFixed(1)}`).join(", "));
  check("1a. smallest to biggest, nobody in front of another, one scale for all", sorted && f0.every((f, i) => !i || f.at - f.wide / 2 >= f0[i - 1].at + f0[i - 1].wide / 2 - 1e-3) && near(f0.find((f) => f.id === "block").h, 1) && near(f0.find((f) => f.id === "steve").h, 1.8));
  await page.waitForTimeout(800);
  await shot("page");

  /* 2: drag, type, undo, reset. The chip brings one close; the mouse takes hold of its top. */
  const A = want.find((m) => m.id === "trex")?.id ?? want[0].id, came = (await chart()).mobs[A].came;
  await page.click(`[data-sizechart-mob="${A}"]`);
  await still();
  const where = (id, share) => page.evaluate(([i, s]) => { const l = window.__sizechart, f = l.figures.find((x) => x.id === i), r = l.canvas.getBoundingClientRect(), p = l.toPx(f.at, f.came.h * f.k * s); return [r.left + p[0], r.top + p[1], l.view.ppb]; }, [id, share]);
  const [x, y, ppb] = await where(A, 0.9);
  const dy = Math.round(came.h * 0.9 * ppb * 0.5);
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + dy / 2, { steps: 4 }); await page.mouse.move(x, y + dy, { steps: 4 });
  const during = await page.evaluate(() => document.querySelector("[data-sizechart-top]")?.textContent);
  await page.mouse.up(); await page.waitForTimeout(400);
  const m1 = (await chart()).mobs[A], f1 = (await figs()).find((f) => f.id === A);
  check("2. dragged down by half, it is half as tall, the point he held under his hand", near(m1.height, came.h / 2, came.h * 0.03) && near(Number(during), m1.height, 0.05) && near(f1.scale, m1.height / came.h, 0.01), `${came.h} → ${m1.height}, shown ${during}`);
  const follow = await page.textContent("[data-sizechart-follow]");
  check("2a. its length and width follow", follow.startsWith(String(C.dimsOf(m1).l)) && near(C.dimsOf(m1).l / came.l, m1.height / came.h, 0.02), follow);
  check("2b. the ruler shows blocks and metres", await page.evaluate(() => { const r = document.querySelector("[data-sizechart-ruler]"); return /blocks/.test(r.textContent) && /m/.test(r.textContent) && r.querySelectorAll("[data-ruler-mark]").length >= 3; }));
  await page.fill("[data-sizechart-height]", "20"); await page.keyboard.press("Enter"); await page.waitForTimeout(300);
  check("2c. typed, it is exactly that", (await chart()).mobs[A].height === 20);
  await page.mouse.click(x, 250); await page.keyboard.press("Control+z"); await page.waitForTimeout(250);
  const back1 = (await chart()).mobs[A].height; await page.click("[data-sizechart-undo]"); await page.waitForTimeout(250);
  const back2 = (await chart()).mobs[A].height; await page.click("[data-sizechart-redo]"); await page.waitForTimeout(250);
  check("2d. undo steps back through both (Ctrl+Z and the button), redo forward", back1 === m1.height && back2 === undefined && (await chart()).mobs[A].height === m1.height, `${back1}, ${back2}`);
  if (!(await page.locator("[data-sizechart-reset]").count())) await page.click(`[data-sizechart-mob="${A}"]`);
  await page.click("[data-sizechart-reset]"); await page.waitForTimeout(250);
  check("2e. Reset puts it back to the size the model came with", (await chart()).mobs[A].height === undefined);

  /* 4: the grid, the ladder, a cell of his own */
  const B = want.find((m) => m.id === "mammoth")?.id ?? want[1].id;
  const n = await page.getAttribute("[data-apex-grid]", "data-apex-grid"), g0 = await cell(A, B);
  check("4. the grid holds everyone, every answer marked as a guess", Number(n) === want.length + 2 && g0.by === "guess" && (await page.locator('[data-apex-cell][data-by="you"]').count()) === 0, `${A} ${g0.is} ${B}`);
  await page.hover(`[data-apex-cell="${A}>${B}"]`);
  const both = await until((k) => document.querySelector("[data-apex-picture]")?.dataset.apexPicture === k, `${A}>${B}`);
  check("5. pointing at a cell shows the two side by side at size", both && (await page.getAttribute("[data-apex-pair]", "data-apex-pair")) === `${A}>${B}`);
  await page.click(`[data-apex-cell="${A}>${B}"]`);
  await page.click('[data-apex-set="loses"]'); await page.fill("[data-apex-why]", "The herd turns on it"); await page.keyboard.press("Enter"); await page.waitForTimeout(300);
  const g1 = await cell(A, B), g2 = await cell(B, A), pk = Object.values((await chart()).picks)[0];
  check("4a. he says who wins and why; the other side follows; it is marked as his", g1.is === "loses" && g1.by === "you" && g2.is === "kills" && g2.by === "you" && pk.why === "The herd turns on it", JSON.stringify(pk));
  await shot("his-pick");
  await page.click('[data-apex-way="ladder"]');
  const steps = await page.evaluate(() => [...document.querySelectorAll("[data-apex-rung]")].map((e) => [Number(e.dataset.apexRung), [...e.querySelectorAll("[data-apex-on]")].map((m) => m.dataset.apexOn)]));
  check("4b. the ladder: the strongest at the top, everyone on it once", steps.every((s, i) => !i || s[0] < steps[i - 1][0]) && steps.flatMap((s) => s[1]).length === want.length + 2, steps.slice(0, 3).map((s) => s[1].join(" = ")).join(" > "));
  await shot("ladder");
  await page.click('[data-apex-way="grid"]');

  /* 5: a new size re-suggests the guesses, never his */
  await page.click(`[data-sizechart-mob="${A}"]`); await page.fill("[data-sizechart-height]", "0.4"); await page.keyboard.press("Enter"); await page.waitForTimeout(400);
  const flips = await page.locator("[data-apex-cell][data-flipped]").count(), told = await page.getAttribute("[data-apex-changes]", "data-apex-changes").catch(() => "0"), s1 = await cell(A, "steve"), his = await cell(A, B);
  check("2f. the mob he is working on stays in view whole when its place in the line changes", await page.evaluate((i) => { const l = window.__sizechart, f = l.figures.find((x) => x.id === i), p = l.toPx(f.at, f.came.h * f.k); return p[0] > 0 && p[0] < l.width && p[1] > 0; }, A));
  check("5a. a T-rex made tiny: the guesses that flip are outlined and named; his own pick stays", flips >= 2 && Number(told) >= 1 && s1.is === "loses" && s1.by === "guess" && his.is === "loses" && his.by === "you", `${told} changed`);
  await page.waitForTimeout(400); await shot("resized");
  await page.click(`[data-sizechart-mob="${A}"]`); await page.fill("[data-sizechart-height]", "200"); await page.keyboard.press("Enter"); await page.waitForTimeout(300);
  const his2 = await cell(A, B);
  check("5b. made a giant: his pick still stands, marked as one the sizes now disagree with", his2.is === "loses" && his2.by === "you" && his2.differs);

  /* 3: the file */
  await until(() => true); await page.waitForTimeout(900);
  const last = posts.at(-1);
  check("3. the whole chart goes to one file on the PC, the mod's shape in it", last?.mobs?.[A]?.height === 200 && last.mod.mobs[`polio:${A}`].height === 200 && last.pairs.some((p) => p.by === "you") && last.sizes[B].h > 0, `${posts.length} saves; note: ${await page.textContent("[data-sizechart-note]")}`);
  await page.click("[data-sizechart-reset-all]"); await page.waitForTimeout(200);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector(`[data-apex-cell="${A}>${B}"]`, { timeout: 900_000 });
  check("3a. after a reload his picks are still there", (await cell(A, B)).by === "you");

  /* the two halves side by side, nothing over anything, wide and narrow */
  const PANELS = [["sizes", '[data-sizechart-panel="sizes"]'], ["apex", '[data-sizechart-panel="apex"]'], ["bar", "[data-sizechart-bar]"]];
  const INNER = [["line", "[data-sizechart-line]"], ["picked one", "[data-sizechart-sel]"], ["list", "[data-sizechart-list]"], ["grid", "[data-apex-body]"], ["pair", "[data-apex-pair]"]];
  let over = [];
  for (const w of [1720, 1280, 900]) { await page.setViewportSize({ width: w, height: 980 }); await page.waitForTimeout(500); for (const set of [PANELS, INNER]) over.push(...overlaps(await panelBoxes(page, set)).map((o) => `${w}: ${describe([o])}`)); if (w === 1720) { const b = await panelBoxes(page, PANELS); over.push(...(b.length === 3 ? [] : ["a panel is missing"])); } if (w !== 1720) await shot(`width-${w}`); }
  check("7. the two charts stand side by side and no panel covers another, at three widths", !over.length, over.join("; "));
  await page.setViewportSize({ width: 1720, height: 980 });

  /* 6: two pressed stand together in the sandbox */
  if (process.env.PAIR !== "0") {
    const [p, q] = ["zombie", "orangutan"].every((id) => want.some((m) => m.id === id)) ? ["zombie", "orangutan"] : [want[0].id, want[1].id];
    await until((n) => window.__sizechart?.figures.length >= n + 3, want.length, 900_000);
    await page.click(`[data-sizechart-mob="${p}"]`); await page.fill("[data-sizechart-height]", "3"); await page.keyboard.press("Enter");
    await page.click(`[data-sizechart-mob="${q}"]`); await page.fill("[data-sizechart-height]", "2"); await page.keyboard.press("Enter"); await page.waitForTimeout(300);
    await page.click("[data-sizechart-two]"); await page.click(`[data-sizechart-mob="${p}"]`); await page.click(`[data-sizechart-mob="${q}"]`);
    const read = () => page.evaluate(() => { const F = window.__floatModels, m = F?.sceneNow?.(); const s = m?.view ? F.sandboxState(m.view) : null; return s ? { view: m.view, main: s.main, mainAt: s.mainAt, r: s.mainRadius, guests: s.guests.map((g) => ({ id: g.id, at: g.at, size: g.size, r: g.radius, doing: g.doing, feet: g.feet })), scene: m.scene } : null; });
    let st = null; const t0 = Date.now();
    while (Date.now() - t0 < 420_000) { st = await read().catch(() => null); if (st?.guests.length && st.guests[0].size !== 1 && (await page.evaluate(() => /playing/.test(JSON.stringify(window.__floatModels.sandboxState(window.__floatModels.sceneNow().view)?.guests[0]?.why ?? ""))))) break; await page.waitForTimeout(1000); }
    const own = (await chart()).mobs, d1 = st ? Math.hypot(st.guests[0]?.at[0] - st.mainAt[0], st.guests[0]?.at[2] - st.mainAt[2]) : 0;
    check("6. the two he pressed are in the sandbox together at the sizes he set", !!st && C.mobOf(st.main)?.id === p && near(st.guests[0]?.size, 2 / own[q].came.h, 0.03), st ? `${C.mobOf(st.main)?.id} beside ${st.guests[0]?.id} at ×${st.guests[0]?.size.toFixed(2)}` : "no sandbox");
    check("6a. side by side: close, not inside each other", !!st && d1 > st.r * 0.9 && d1 < (st.r + st.guests[0].r) * 2 + 3, `${d1.toFixed(1)} apart`);
    await page.waitForTimeout(3000); await shot("pair");
    /* 3, for real: a size changed on the chart is worn in the open sandbox at once */
    const was = st?.guests[0]?.size;
    await page.evaluate(([id]) => { const k = "polio.mobs.v1", v = JSON.parse(localStorage.getItem(k)); v.mobs[id].height = 4; localStorage.setItem(k, JSON.stringify(v)); dispatchEvent(new Event("polio:mobs")); }, [q]);
    await page.waitForTimeout(1500); const after = (await read())?.guests[0]?.size;
    check("3b. a size changed is worn at once by the one already in the sandbox", near(after / was, 2, 0.05), `×${was?.toFixed(2)} → ×${after?.toFixed(2)}`);
  }
  check("8. no errors on the page", !errors.length, errors.slice(0, 3).join(" | ").slice(0, 400));
} finally { await browser.close(); }
console.log(bad ? `${bad} failed` : "all green");
process.exit(bad ? 1 : 0);
