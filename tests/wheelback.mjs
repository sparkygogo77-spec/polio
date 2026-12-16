/**
 * 🎡 WHEELBACK (J, 12 Dec 2026): his four-quadrant wheel back, on every right click outside the board: opened on the click,
 * three quarters of keys, the empty one facing the room (or the hand at an edge), options in the wheel inside, settings in the
 * empty quarter and on the slices themselves; nine looks; the crosshair key switches itself off; the line fills its row.
 *
 *   node --experimental-strip-types tests/wheelback.mjs                          part A, no browser
 *   node --experimental-strip-types tests/wheelback.mjs http://localhost:3771 [shots folder]
 *
 * Covers: src/features/studio/radial/{wheelLayout.ts,wheelLooks.ts,SmallWheel.tsx,MarkWheel.tsx,open.ts},
 * src/features/agents/panel/{MessageVoid.tsx,fontboard/LookMenu.tsx}, src/features/agents/cpages/PageKeys.tsx,
 * src/features/agents/coordpanel/answered.ts, src/features/studio/interface/pick/PickMode.tsx
 */
import * as W from "../src/features/studio/radial/wheelLayout.ts";
import { WHEEL_LOOKS, wheelLook } from "../src/features/studio/radial/wheelLooks.ts";
import { checker, openPanel } from "./lib/bezel-panel.mjs";
const { check, done } = checker();
const win = { w: 1500, h: 950 };

/* ------------------------------------------------------------------ part A */
check("A1. the wheel stands off the click, its empty quarter toward it (🎡 PARTWHEEL)", [[300, 700], [1200, 200], [1490, 940], [5, 5]].every(([x, y]) => { const o = W.offSpot({ x: x - 12, y: y - 12, w: 24, h: 24 }, win, 132, null), dx = x - o.spot.x, dy = y - o.spot.y; return Math.hypot(dx, dy) > 10 && W.quadOf(dx, dy) === o.empty; }));

const keys = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }, { id: "e", inner: true }, { id: "f", inner: true }, { id: "g", whole: true }];
const inQuad = (s, q) => { const m = (((s.from + s.to) / 2) % 1) * 4; return m > q && m < q + 1; };
check("A3. every key has a place and none is in the empty quarter", [0, 1, 2, 3].every((q) => { const f = W.firstWheel(keys, q), i = W.insideWheel(keys.map((k) => k.id), q); return f.length === 7 && i.length === 7 && ![...f, ...i].some((s) => inQuad(s, q)); }));
check("A4. the crosshair has the whole quarter over or under the empty one", [0, 1, 2, 3].every((q) => { const g = W.firstWheel(keys, q).find((s) => s.id === "g"); return g.quad === W.overOf(q) && g.band === "whole" && Math.abs(g.to - g.from - 0.25) < 1e-9; }));
check("A5. controls too big for a slice stand outside the wheel, off the thing", (() => { const t = { x: 300, y: 420, w: 60, h: 40 }, o = W.offSpot(t, win, 132, null), p = W.plateOff(t, o.spot, 132, 272, 300, win); return (p.x + 272 <= o.spot.x - 132 || p.x >= o.spot.x + 132 || p.y + 300 <= o.spot.y - 132 || p.y >= o.spot.y + 132) && (p.x + 272 <= t.x || p.x >= t.x + t.w || p.y + 300 <= t.y || p.y >= t.y + t.h); })());
check("A6. along a slice: its ends and its middle", [[0, 0], [0.125, 0.5], [0.25, 1]].every(([t, want]) => Math.abs(W.alongSlice(Math.sin(t * 2 * Math.PI) * 90, -Math.cos(t * 2 * Math.PI) * 90, 0, 0.25) - want) < 1e-6) && W.valueAt(0.5, 8, 32, 1) === 20);
check("A7. look E is the one worn, and A is off", wheelLook().id === "E" && !WHEEL_LOOKS.some((l) => l.id === "A"));

const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("(B skipped: no Builder URL)"); process.exit(done()); }

/* ------------------------------------------------------------------ part B */
const { browser, page, errors, shoot, rectOf } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const P = "[data-agents-left] ";
const shots = process.argv[3];
try {
  const box = page.locator(P + "[data-terminal-line]");
  await box.waitFor({ timeout: 60_000 });
  const pane = page.locator(P + "[data-manager-pane-head]").first();
  const b = await pane.boundingBox();
  const hand = { x: Math.round(b.x + 170), y: Math.round(b.y + 12) };
  const openWheel = async () => { await page.mouse.click(hand.x, hand.y, { button: "right" }); await page.locator("[data-small-wheel]").waitFor({ timeout: 10_000 }); };
  const key = (id) => page.locator(`[data-small-wheel] [data-shard="${id}"]`);
  const mid = async (id) => { const r = await key(id).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  /* 🎛 SANDGUN2: B is worn first now; these checks are wheel A's, so the wheel is switched to A by its own key first */
  await openWheel(); await key("rest").click(); await page.waitForTimeout(200); await key("layout").click(); await page.waitForTimeout(150); await page.keyboard.press("Escape");
  await openWheel();
  const w = await page.evaluate(() => { const e = document.querySelector("[data-small-wheel]"), r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, empty: Number(e.dataset.wheelEmpty), ids: [...e.querySelectorAll("[data-shard]")].map((p) => p.dataset.shard), bands: Object.fromEntries([...e.querySelectorAll("[data-shard]")].map((p) => [p.dataset.shard, p.dataset.shardBand])) }; });
  check("B1. the click is in the empty quarter, under no key", await page.evaluate(([x, y]) => !document.elementFromPoint(x, y)?.closest("[data-shard]"), [hand.x, hand.y]), JSON.stringify({ hand, w }));
  check("B1. the crosshair has Delete's old quarter; three keys and one small one (🎡 PARTWHEEL, wheel A)", w.bands.prompt === "whole" && w.bands.rest === "inner" && w.bands.font === "outer" && Object.keys(w.bands).length === 5, JSON.stringify(w.bands));
  const onEmpty = await page.evaluate(({ x, y, q }) => { const [sx, sy] = [[1, -1], [1, 1], [-1, 1], [-1, -1]][q]; return !!document.elementFromPoint(x + sx * 55, y + sy * 55)?.closest("[data-shard]"); }, { x: w.x, y: w.y, q: w.empty });
  check("B1. nothing stands in the empty quarter", !onEmpty);
  await shoot("1-wheel");
  /* A slice is its own setting. */
  const size = () => page.evaluate(() => document.querySelector('[data-shard-word="size"]')?.textContent);
  const s0 = await size(); const m = await mid("size");
  await key("size").hover(); await page.mouse.wheel(0, -120); await page.mouse.wheel(0, -120); await page.waitForTimeout(150);
  const s1 = await size();
  check("B2. scrolling over Size changes it there and then", s0 !== s1 && Number(s1) === 15, `${s0} → ${s1} ${JSON.stringify(m)}`);
  await key("size").click(); await page.waitForTimeout(250);
  const tag = await rectOf("[data-small-wheel-tag]");
  const where = await page.evaluate(() => { const t = document.querySelector("[data-small-wheel-tag]"), r = t.getBoundingClientRect(); return { inWheel: t.hasAttribute("data-in-wheel"), covers: [...document.querySelectorAll("[data-small-wheel] [data-shard]")].filter((p) => { const q = p.getBoundingClientRect(); return q.x + q.width / 2 > r.x && q.x + q.width / 2 < r.right && q.y + q.height / 2 > r.y && q.y + q.height / 2 < r.bottom; }).map((p) => p.dataset.shard) }; });
  check("B3. its controls stand whole in the window, over no key", !where.covers.length && tag.x >= 0 && tag.y >= 0 && tag.r <= 1500 && tag.b <= 950, JSON.stringify({ tag, where }));
  await shoot("2-settings-in-wheel");
  await page.keyboard.press("Escape"); await openWheel();
  await key("prompt").click(); await page.waitForTimeout(150);
  check("B4. the crosshair's options open as the wheel inside", (await page.$$eval("[data-small-wheel] [data-shard]", (e) => e.map((x) => x.dataset.shard).join())) === "prompt-chip,prompt-up,prompt-down,prompt-pick");
  await shoot("3-wheel-inside");
  await page.locator("[data-small-wheel-middle]").click();
  check("B4. the middle goes back", (await key("font").count()) === 1);
  await page.keyboard.press("Escape");

  /* The crosshair. */
  const cross = page.locator(P + "[data-line-crosshair]");
  await cross.click(); await page.waitForTimeout(1500);
  const on = await cross.getAttribute("aria-pressed"), at0 = page.url();
  await cross.click(); await page.waitForTimeout(900);
  const off = { on, off: await cross.getAttribute("aria-pressed"), url: page.url() === at0, chip: await box.inputValue(), ui: await page.locator("[data-dissect-ui]").count() };
  check("B5. a second press of the crosshair turns it off: nothing picked, no board opened", off.on === "true" && off.off === "false" && off.url && off.chip === "" && off.ui === 0, JSON.stringify(off));

  /* The line. */
  const geo = () => page.evaluate((p) => { const r = (s) => document.querySelector(p + s).getBoundingClientRect(); const row = r("[data-terminal-row]"), t = r("[data-void-type-box]"), g = r("[data-line-grid]"); return { top: t.top - row.top, foot: row.bottom - t.bottom, left: t.left - row.left, gap: g.left - t.right, h: row.height, y: row.y, ring: !!document.querySelector(p + "[data-terminal-row] [data-void-answered]"), name: !!document.querySelector(p + "[data-void-line-details]") }; }, P);
  const g0 = await geo();
  await box.click(); await page.keyboard.type("accidentally crosshair stop picking is selecting itself and putting it on the board, it should turn it off when i press the button again ".repeat(3)); await page.waitForTimeout(300);
  const g1 = await geo();
  check("B6. the words fill the row: against its top, bottom and the keys; no N count, no ring", Math.abs(g1.top) <= 1 && Math.abs(g1.foot) <= 1 && g1.left <= 34 && g1.gap <= 6 && !g1.ring && !g1.name, JSON.stringify(g1));
  check("B6. a long prompt does not raise it", Math.abs(g0.h - g1.h) < 1 && Math.abs(g0.y - g1.y) < 1, JSON.stringify(g0));
  await shoot("4-line");
  await page.keyboard.press("Control+a"); await page.keyboard.press("Delete");

  /* 🎡 PARTWHEEL, 🎛 SANDGUN2: the two font wheels (A, switched to above, then B) open whole with few sections, and everything is still reachable; the round's pictures. */
  const bad = [];
  for (const l of ["A", "B"]) {
    await openWheel();
    const ids = await page.$$eval("[data-small-wheel] [data-shard]", (e) => e.map((x) => x.dataset.shard)), o = await page.$eval("[data-small-wheel]", (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, out: [...e.querySelectorAll("[data-shard]")].some((p) => { const q = p.getBoundingClientRect(); return q.x < 0 || q.y < 0 || q.right > innerWidth || q.bottom > innerHeight; }) }; });
    const clip = { x: Math.max(0, o.x - 200), y: Math.max(0, o.y - 170), width: 400, height: 340 };
    if (shots) await page.screenshot({ path: `${shots}/font-${l}-1.png`, clip });
    await key({ A: "rest", B: "letters" }[l]).click(); await page.waitForTimeout(250);
    if (shots) await page.screenshot({ path: `${shots}/font-${l}-2.png`, clip });
    const inn = await page.$$eval("[data-small-wheel] [data-shard]", (e) => e.length);
    if (l === "B") { await page.keyboard.press("Escape"); await openWheel(); await key("rest").click(); }
    await key("layout").click(); await page.waitForTimeout(150);
    const next = await page.evaluate(() => localStorage.getItem("polio.wheel.fonts"));
    await page.keyboard.press("Escape");
    if (next !== { B: "A", A: "B" }[l]) bad.push({ l, next });
    if (ids.length > 6 || o.out || inn < 3) bad.push({ l, ids, inn, out: o.out });
  }
  await page.evaluate(() => localStorage.removeItem("polio.wheel.fonts"));
  check("B7. two font wheels (B worn first), at most five sections and the crosshair", !bad.length, JSON.stringify(bad));
  check("B8. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) { check("ran to the end", false, String(e.stack ?? e).slice(0, 700)); await shoot("x-failed").catch(() => {}); }
await browser.close();
process.exit(done());
