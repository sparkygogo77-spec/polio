#!/usr/bin/env node
/**
 * 🪭 KEYFAN: Research and Iterations slide their choices out onto the keys beside them (J, 11 Dec 2026;
 * handovers/open/keyfan-brief.md). Part A: the rules, no browser. Part B: the Builder with a stand-in Helper.
 *
 *   node tests/keyfan.mjs                                        (Part A only)
 *   node --import "file:///…/shared/pw-args.mjs" tests/keyfan.mjs http://localhost:3753 [shots-dir]
 *
 * Covers: src/features/agents/keyfan/{place.ts,plan.ts,KeyFan.tsx}, src/features/agents/panel/IterPick.tsx,
 *         src/features/agents/panel/mention/ResearchKey.tsx
 */
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${ok === true || !detail ? "" : ` — ${detail}`}`); };
const done = () => { const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0); };

const { place, hits } = await import("../src/features/agents/keyfan/place.ts");
const { plan, makerIn } = await import("../src/features/agents/keyfan/plan.ts");
const { healTokens, expandRefs } = await import("../src/features/agents/panel/inlineTokens.ts");

/* A1: where the keys land. A grid of 4 by 2 squares of 22, 2 apart. */
const cell = (c, r, ox, oy) => ({ x: ox + c * 24, y: oy + r * 24, w: 22, h: 22 });
const grid = (ox, oy) => [0, 1].flatMap((r) => [0, 1, 2, 3].map((c) => cell(c, r, ox, oy)));
const screen = { x: 2, y: 2, w: 1496, h: 946 };
const put = (ox, oy, c, n, taken = []) => { const from = cell(c, 1, ox, oy); return place(from, n, { size: 22, gap: 2, screen, taken: [from, ...taken], keys: grid(ox, oy).filter((k) => !hits(k, from)) }); };
const mid = put(300, 850, 1, 2);
check("A1. Research's two land on the two keys to its right", mid[0].x === 348 && mid[1].x === 372 && mid.every((b) => b.y === 874), JSON.stringify(mid));
const atRight = put(1404, 850, 2, 3);
check("A1. at the right edge Iterations slides left", atRight.every((b, i) => b.x === 1452 - 24 * (i + 1)), JSON.stringify(atRight));
const atLeft = put(4, 850, 0, 3);
check("A1. at the left edge it slides right", atLeft.every((b, i) => b.x === 4 + 24 * (i + 1)), JSON.stringify(atLeft));
const next = put(300, 850, 1, 2, mid);
check("A1. never over keys already out", next.length === 2 && next.every((b) => !mid.some((m) => hits(b, m))));
const tight = place({ x: 2, y: 2, w: 22, h: 22 }, 3, { size: 22, gap: 2, screen: { x: 0, y: 0, w: 50, h: 50 }, taken: [], keys: [] });
check("A1. a tight corner still holds three", tight.length === 3 && tight.every((b) => b.x >= 0 && b.y >= 0 && b.x + 22 <= 50 && b.y + 22 <= 50), JSON.stringify(tight));

/* A2: what each choice writes, through the line's own heal rule at every step. */
const G = { by: "gemini" }, C = (model, effort) => ({ by: "claude", model, effort });
const run = (text, caret, kind, maker, o) => { let t = text, c = caret; for (const s of plan(text, caret, kind, maker, o)) { const h = healTokens(t, s.text); if (h !== s.text) return { text: `HEALED ${JSON.stringify([t, s.text, h])}`, caret: 0 }; t = h; c = s.caret; } return { text: t, caret: c }; };
const is = (name, got, want) => check(`A2. ${name}`, got.text === want, JSON.stringify(got));
const r1 = run("tide pools", 10, "research", C("Opus", "low"));
is("Research, Opus, low", r1, "[model Opus low] tide pools [research]");
check("A2. the caret stays at the end", r1.caret === r1.text.length, String(r1.caret));
const r2 = run(r1.text, r1.caret, "research", C("Opus", "high"));
is("changing the effort changes it in place", r2, "[model Opus high] tide pools [research]");
const r3 = run(r2.text, r2.caret, "research", G, { ours: "[model Opus high]" });
is("then Gemini instead", r3, "tide pools [research] on Gemini (Neon)");
check("A2. caret after Gemini's words", r3.caret === r3.text.length, String(r3.caret));
is("back to Claude", run(r3.text, r3.caret, "research", C("Fable", "medium")), "[model Fable medium] tide pools [research]");
is("off leaves the words", run(r3.text, r3.caret, "research", null), "tide pools");
is("off keeps a model J picked himself", run("[model Haiku low] tide pools [research]", 5, "research", null), "[model Haiku low] tide pools");
const e1 = run("", 0, "iterations", C("Fable", "high"));
is("an empty line", e1, "[model Fable high] [iterations 3]");
is("…off again, chips side by side", run(e1.text, e1.caret, "iterations", null, { ours: "[model Fable high]" }), "");
const i1 = run("the shark", 9, "iterations", G);
is("Iterations, Gemini", i1, "the shark [iterations 3] [nano banana]");
is("the count is kept", run("the shark [iterations 9] [nano banana]", 9, "iterations", C("Opus", "medium")), "[model Opus medium] the shark [iterations 9]");
is("only the chip's own line gets the model", run("one\ntwo [iterations 3]\nthree", 2, "iterations", C("Opus", "low")), "one\n[model Opus low] two [iterations 3]\nthree");
is("both keys on one model: Gemini for one keeps it for the other", run("[model Opus low] a [research] [iterations 3]", 3, "iterations", G, { ours: "[model Opus low]" }), "[model Opus low] a [research] [iterations 3] [nano banana]");
check("A2. reads back who is chosen", makerIn(r3.text, "research")?.by === "gemini" && makerIn(r2.text, "research")?.effort === "high" && makerIn("x [research]", "research") === null);
check("A2. Send says it", /research chat.*on Gemini \(Neon\)/s.test(expandRefs(r3.text, {})) && /run this prompt on Opus · high/.test(expandRefs(r2.text, {})));

const BASE = process.argv[2];
if (!BASE) done();

/* ------------------------------------------------------------------ part B */
const { openPanel } = await import("./lib/bezel-panel.mjs");
/* A dev server's first load on a busy PC can time out on a chunk: once it has compiled, load again. */
let panel = null;
for (let tries = 0; !panel; tries++) {
  try { panel = await openPanel(BASE, process.argv[3] ?? null, { kept: false }); }
  catch (e) { if (tries >= 2) throw e; console.log(`  …   the Builder did not load (${String(e?.message ?? e).split("\n")[0]}); again`); }
}
const { browser, page, errors } = panel;
const P = "[data-agents-left] ", shots = process.argv[3];
try {
  await page.waitForTimeout(1500);
  const line = page.locator(P + "[data-terminal-line]");
  const fan = (id) => page.locator(`[data-keyfan-key="${id}"]`);
  const snap = async (name) => { if (!shots) return; const g = await page.locator(P + "[data-line-grid]").boundingBox(); await page.screenshot({ path: `${shots}/${name}.png`, clip: { x: Math.max(0, g.x - 120), y: Math.max(0, g.y - 110), width: 300, height: 170 } }); };
  const keys = () => page.evaluate(() => [...document.querySelectorAll("[data-keyfan-key]")].map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute("data-keyfan-key"), x: r.x, y: r.y, w: r.width, h: r.height, top: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest("[data-keyfan-key]") === e }; }));
  const ids = async () => (await keys()).map((k) => k.id).join();
  const settle = () => page.waitForTimeout(350);
  const sound = async (name) => { const k = await keys(), over = k.some((a, i) => k.some((b, j) => j > i && hits(a, b))); check(`B. ${name}: on screen, none over another, each can be pressed`, k.every((a) => a.top && a.x >= 0 && a.y >= 0 && a.x + a.w <= 1500 && a.y + a.h <= 950) && !over, JSON.stringify(k)); };

  await line.click(); await page.keyboard.type("tide pools");
  const research = page.locator(P + "[data-research-square]");
  await research.click(); await settle();
  check("B1. Research slides out Gemini and Claude", (await ids()) === "gemini,claude", await ids());
  const cells = await page.evaluate((p) => [...document.querySelectorAll(p + "[data-line-cell]")].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }), P);
  check("B1. they land on keys beside it", (await keys()).every((k) => cells.some((c) => Math.abs(c.x - k.x) < 1.5 && Math.abs(c.y - k.y) < 1.5)), JSON.stringify([await keys(), cells]));
  await snap("1-research");
  await fan("claude").click(); await settle();
  check("B1. Claude slides out Fable and Opus", (await ids()) === "gemini,claude,Fable,Opus", await ids());
  await fan("Opus").click(); await settle();
  check("B1. Opus slides out low, medium, high", (await ids()) === "gemini,claude,Fable,Opus,low,medium,high", await ids());
  await sound("Research all out"); await snap("2-research-opus");
  await fan("high").click(); await settle();
  check("B1. the last press sets it and folds them away", (await ids()) === "" && (await line.inputValue()) === "[model Opus high] tide pools [research]", await line.inputValue());
  await research.click(); await settle(); await fan("gemini").click(); await settle();
  check("B1. Gemini sets it in one press", (await line.inputValue()) === "tide pools [research] on Gemini (Neon)", await line.inputValue());
  await research.click(); await settle(); await research.click(); await settle();
  check("B1. twice on the key takes it off", (await line.inputValue()) === "tide pools" && (await ids()) === "", await line.inputValue());

  const iter = page.locator(P + "[data-iter-square]");
  await iter.click(); await settle();
  check("B2. Iterations slides out Gemini, Fable and Opus", (await ids()) === "gemini,Fable,Opus", await ids());
  await snap("3-iterations");
  await iter.click(); await settle();
  check("B2. a press with them out goes on to 6", (await iter.getAttribute("data-void-iter")) === "6" && (await ids()) === "gemini,Fable,Opus");
  await fan("Fable").click(); await settle();
  await sound("Iterations all out"); await snap("4-iterations-fable");
  await fan("low").click(); await settle();
  check("B2. Fable low on six", (await line.inputValue()) === "[model Fable low] tide pools [iterations 6]" && (await iter.getAttribute("data-void-iter")) === "6", await line.inputValue());
  await iter.click(); await settle();
  check("B2. opening them again keeps the count", (await iter.getAttribute("data-void-iter")) === "6");
  await fan("gemini").click(); await settle();
  check("B2. Gemini instead", (await line.inputValue()) === "tide pools [iterations 6] [nano banana]", await line.inputValue());
  await snap("5-set");
  await iter.click(); await settle(); await page.keyboard.press("Escape"); await settle();
  check("B3. Escape folds them away", (await ids()) === "");
  check("B3. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) {
  check("B. ran to the end", false, String(e?.message ?? e).slice(0, 400));
} finally {
  await browser.close();
}
done();
