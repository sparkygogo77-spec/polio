/**
 * 🎛 KNOBS: J's own controls for the C-Panel (Customise): the rules, and with a url the real panel too.
 *   node tests/panel-look.mjs                          the rules, no server
 *   node tests/panel-look.mjs <url> [shots folder]     then the Builder: size, order and reset over a reload, the
 *                                                      keyboard, a bad paste, and no overlap down to a 420 px panel
 * Covers: src/features/agents/cpages/look/rules.ts, src/features/agents/cpages/look/Customise.tsx,
 *   src/features/agents/cpages/look/store.ts, src/features/agents/cpages/look/css.ts, src/features/agents/cpages/PageKeys.tsx
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { DEFAULTS, OWN_MAX, READY, UNDO_MAX, bodyVars, cleanLook, fromText, moved, ordered, readKept, remember, rootVars, toText, turned, wears, withOwn, withoutOwn } from "../src/features/agents/cpages/look/rules.ts";

const IDS = ["chats", "notes", "questions", "start", "usage"];

/* A damaged save is the defaults; one wrong part is that part's default. */
for (const raw of [null, "", "nonsense", "7", "[]", '{"look":4,"own":"x"}', '{"look":{"font":"big"}}']) assert.deepEqual(readKept(raw), { look: DEFAULTS, own: [] }, String(raw));
assert.deepEqual(cleanLook({ font: 18, line: 99, promptInk: "red", tools: "gone", order: ["usage", "usage"] }), { ...DEFAULTS, font: 18, order: ["usage"] });
assert.equal(cleanLook({ font: 11 }).font, 14);
assert.equal(cleanLook({ font: NaN }).font, 14);
const kept = { look: { ...DEFAULTS, font: 20 }, own: [{ name: "Mine", look: { ...DEFAULTS, gap: 3 }, hidden: ["usage"] }] };
assert.deepEqual(readKept(JSON.stringify(kept)), kept);
assert.equal(readKept(JSON.stringify({ own: [{ name: " " }, null, { name: "ok", look: {} }] })).own.length, 1);

/* Saved looks: the same name is written over, a full list and an empty name are refused. */
const own = (name) => ({ name, look: DEFAULTS, hidden: [] });
assert.equal(withOwn([], own("  ")), null);
assert.deepEqual(withOwn([own("Mine")], own("mine")).map((o) => o.name), ["mine"]);
const full = Array.from({ length: OWN_MAX }, (_, i) => own(`n${i}`));
assert.equal(withOwn(full, own("more")), null);
assert.equal(withOwn(full, own("n3")).length, OWN_MAX);
assert.equal(withoutOwn(full, "N3").length, OWN_MAX - 1);

/* Pages: a later page appears by itself, a gone one is dropped, one always stays on. */
assert.deepEqual(ordered([...IDS, "agents"], ["usage", "gone", "chats"]), ["usage", "chats", "notes", "questions", "start", "agents"]);
assert.deepEqual(ordered(IDS, []), IDS);
assert.deepEqual(moved(IDS, "notes", -1, []), ["notes", "chats", "questions", "start", "usage"]);
assert.deepEqual(moved(IDS, "chats", 1, ["notes", "questions"]), ["notes", "questions", "start", "chats", "usage"], "past the pages that are off");
assert.equal(moved(IDS, "chats", -1, []), IDS);
assert.equal(moved(IDS, "start", 1, ["usage"]), IDS);
let hidden = [];
for (const p of IDS) hidden = turned(IDS, hidden, p);
assert.equal(hidden.length, IDS.length - 1);
assert.deepEqual(turned(IDS, ["notes"], "notes"), []);

/* Ready-made looks are all in range and leave the colours and pages alone. */
for (const r of READY) { const l = { ...DEFAULTS, ...r.set }; assert.deepEqual(cleanLook(l), l); assert.ok(wears(l, r.set)); assert.ok(!Object.keys(r.set).some((k) => /Ink|order/.test(k))); }

/* Undo: one slide of a slider is one change, and the list has an end. */
const b = (key, at, font) => ({ key, at, look: { ...DEFAULTS, font }, own: [], hidden: null });
let past = [b("font", 0, 14), b("font", 300, 15), b("font", 900, 16)].reduce(remember, []);
assert.equal(past.length, 1);
assert.equal(past[0].look.font, 14, "back to before the slide");
past = [b("line", 950, 17), b("font", 3000, 18), b("", 3001, 19), b("", 3002, 20)].reduce(remember, past);
assert.equal(past.length, 5);
assert.equal(Array.from({ length: 99 }, (_, i) => b("", i, 14)).reduce(remember, []).length, UNDO_MAX);

/* A look as text: there and back, and a bad one is refused in words. */
const mine = { ...DEFAULTS, font: 20, order: ["usage", "chats"], toolInk: "#00ff88" };
assert.deepEqual(fromText(`  ${toText(mine, ["notes"])}\n`, IDS), { look: mine, hidden: ["notes"] });
for (const bad of ["", "hello", toText(mine, []).slice(0, -5), toText(mine, []).replace('"font":20', '"font":200'), toText(mine, []).replace("#00ff88", "url(x)"), toText(mine, IDS), toText(mine, []).replace('"hidden":[]', '"hidden":3')]) {
  const r = fromText(bad, IDS);
  assert.ok(r.error && !r.look, bad);
  assert.ok(!/JSON|undefined|parse|px/i.test(r.error), r.error);
}

/* The contract's names; a page that reads them inside the scaled area lands on J's number once. */
assert.deepEqual(Object.keys(rootVars(DEFAULTS)).slice(0, 7), ["--cp-font", "--cp-line", "--cp-gap", "--cp-width", "--cp-prompt", "--cp-agent", "--cp-tool"]);
assert.equal(rootVars(DEFAULTS)["--cp-width"], "none");
assert.deepEqual(bodyVars(DEFAULTS), {}, "untouched, nothing scales");
const big = bodyVars({ ...DEFAULTS, font: 21, gap: 12, width: 600 });
assert.equal(big.zoom, 1.5);
assert.equal(parseFloat(big["--cp-font"]) * big.zoom, 21);
assert.equal(parseFloat(big["--cp-gap"]) * big.zoom, 12);
assert.equal(parseFloat(big["--cp-width"]) * big.zoom, 600);
console.log("ok: the rules");

if (process.argv[2]) await inTheBuilder(process.argv[2].replace(/\/$/, ""), process.argv[3]);

async function inTheBuilder(BASE, SHOTS) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const { describe, overlaps, panelBoxes } = await import("./lib/no-overlap.mjs");
  const at = new Date().toISOString(), id = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
  const row = (k, name, extra = {}) => ({ id: id(k), name, code: name, lane: name.toLowerCase(), state: "work", kind: "lane", lastSeen: at, turns: 1, ...extra });
  const C = row(84, "C84", { kind: "coordinator", lane: "coordinator-84", emoji: "🧭", name: "Coordinator 84" });
  const FEED = { checks: [], iterations: [], questions: [], merges: [],
    decisions: [{ id: "q1", order: 1, about: id(31), question: "How long should a note stay after its chat answered?", why: "It decides what is built next.", options: ["A day", "Until you drop it", "An hour"].map((label, i) => ({ key: "ABC"[i], label, desc: "", picture: "", pick: i === 0 })), answer: "", askedAt: at }],
    coordinators: [{ id: C.id, name: "Coordinator 84", chats: [C, row(31, "NOTES5", { emoji: "📝", runBy: C.id }), row(32, "SANDFIX3", { emoji: "🧱", runBy: C.id })] }] };
  const results = [];
  const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
    const lanes = { feed: FEED, beats: [], now: Date.now() };
    await ctx.route("http://127.0.0.1:47821/**", (r) => {
      const u = new URL(r.request().url()), headers = { "access-control-allow-origin": new URL(BASE).origin, "access-control-allow-headers": "content-type", vary: "Origin" };
      const body = u.pathname === "/health" ? { helper: true, paired: true } : u.pathname === "/lanes" ? lanes : u.pathname === "/lanes/pc" ? { ok: true, at: Date.now(), memTotal: 0, owners: [] } : { ok: false };
      return r.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(lanes) }));
    await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch { /* no storage on this page */ } });
    const page = await ctx.newPage(), errors = [], L = "[data-agents-left] ";
    page.setDefaultTimeout(120_000);
    page.on("pageerror", (e) => errors.push(e.message));
    const el = (s) => page.locator(L + s).first();
    const ready = async () => {
      await page.locator("[data-agents-key]").first().waitFor({ timeout: 180_000 });
      if (!(await page.locator(L + "[data-cpage-key]").count())) await page.locator("[data-agents-key]").first().click();
      await el("[data-cpage-key]").waitFor({ timeout: 120_000 });
      await page.waitForTimeout(800);
    };
    const open = async () => { if (!(await page.locator(L + "[data-cplook]").count())) await el("[data-cplook-key]").click(); await el("[data-cplook]").waitFor(); };
    const slide = (k, v) => el(`[data-cplook-slide="${k}"]`).fill(String(v));
    const keys = () => page.$$eval(L + "[data-cpage-key]", (e) => e.map((x) => x.dataset.cpageKey).join());
    const size = () => page.evaluate(() => {
      const root = document.querySelector("[data-agents-left] [data-cpages]"), body = root.querySelector("[data-cpage-body]");
      const wide = (host, css) => { const s = document.createElement("span"); s.style.cssText = `position:absolute;white-space:nowrap;${css}`; s.textContent = "measure these words"; host.append(s); const w = s.getBoundingClientRect().width; s.remove(); return w; };
      return { root: getComputedStyle(root).getPropertyValue("--cp-font").trim(), fixed: +(wide(body, "font-size:14px") / wide(root, "font-size:14px")).toFixed(2), reads: +(wide(body, "font-size:var(--cp-font)") / wide(root, "font-size:14px")).toFixed(2), panel: root.querySelector("[data-cplook-head]")?.getBoundingClientRect().height ?? 0 };
    });
    const shot = async (name) => { if (SHOTS) await page.locator("[data-agents-left]").screenshot({ path: `${SHOTS}/${name}.png` }); };

    await openBoard(page, BASE, "solface");
    await ready();
    page.setDefaultTimeout(20_000);
    const first = await keys();
    check("the bar has a key that says Customise", (await el("[data-cplook-key]").textContent()).trim() === "Customise");
    await open();
    const s0 = await size();
    check("untouched, nothing is scaled", s0.fixed === 1 && s0.root === "14px", JSON.stringify(s0));
    await shot("1-open");

    await slide("font", 21);
    const s1 = await size();
    check("text size changes a page with fixed sizes, and one that reads the size, once each", s1.fixed === 1.5 && s1.reads === 1.5 && s1.root === "21px", JSON.stringify(s1));
    check("Customise itself never scales", s1.panel === s0.panel && s1.panel > 0, `${s0.panel} then ${s1.panel}`);
    await shot("2-size-21");
    await el('[data-cplook-move="usage:left"]').click();
    await page.keyboard.press("Enter");
    const order = await keys();
    check("a page moves, and the keyboard stays on its arrow", order === "chats,agents,notes,usage,questions,start", order);
    await el('[data-cplook-turn="notes"]').click();
    check("a page turns off", (await keys()) === "chats,agents,usage,questions,start");
    await el('[data-cplook-way="tools:hide"]').click();
    check("tool lines hide", (await page.locator(L + '[data-cplook-sample] [data-cp-item="tool"]').isVisible()) === false);
    await el('[data-cplook-way="tools:fold"]').click();
    await el('[data-cplook-ink="promptInk"]').click();
    await el("[data-huefont-hex]").fill("#ff8800");
    check("a colour lands on the words at once", (await el('[data-cplook-sample] [data-cp-item="prompt"]').evaluate((e) => getComputedStyle(e).color)) === "rgb(255, 136, 0)");
    await el("[data-cplook-name]").fill("Mine");
    await page.keyboard.press("Enter");
    check("a look saves by name", await el('[data-cplook-own="Mine"]').isVisible());

    await page.reload();
    await ready();
    await open();
    const s2 = await size();
    check("size, order and pages survive a reload", s2.fixed === 1.5 && (await keys()) === "chats,agents,usage,questions,start", `${s2.fixed} ${await keys()}`);
    check("the saved look survives too", await el('[data-cplook-own="Mine"]').isVisible());

    const raw = () => page.evaluate(() => localStorage.getItem("polio.cpanel.look.v1") + localStorage.getItem("polio.cpanel.pages.v1"));
    const before = await raw();
    await el("[data-cplook-paste]").click();
    await el("[data-cplook-text]").fill("make it nice");
    await el("[data-cplook-use]").click();
    check("a bad paste is refused in words and changes nothing", (await el("[data-cplook-said]").innerText()).includes("Nothing changed") && (await raw()) === before, await el("[data-cplook-said]").innerText());
    await el("[data-cplook-text]").fill(`Polio C-Panel look 1\n${JSON.stringify({ ...DEFAULTS, font: 16, hidden: ["start"] })}`);
    await el("[data-cplook-use]").click();
    check("a good paste is worn", (await size()).root === "16px" && (await keys()) === "chats,agents,notes,questions,usage", await keys());
    await el("[data-cplook-undo]").click();
    check("one undo puts size and pages back", (await size()).root === "21px" && (await keys()) === "chats,agents,usage,questions,start", await keys());

    /* No two of these share pixels, at every width and at the biggest text. */
    const PARTS = [["page keys", L + "[data-cpage-key-box]"], ["more", L + "[data-cpage-more]"], ["Customise key", L + "[data-cplook-key]"], ["Customise", L + "[data-cplook]"], ["page", L + "[data-cpage-body]"]];
    const HEAD = [["head parts", L + "[data-cplook-head] > *"], ["row parts", L + "[data-cplook-row] > *"]], CHIPS = [["page chips", L + "[data-cplook-page]"], ["buttons", L + "[data-cplook-wrap] > button"]];
    for (const [w, look] of [[1500, "flattint"], [420, "flattint"], [420, "side"], [420, "line"], [420, "slim"], [420, "home"]]) {
      await page.setViewportSize({ width: 1500, height: 950 });
      if (!(await page.locator(L + "[data-cpage-tray]").count())) await el("[data-cpage-more]").click();
      await el(`[data-cpage-look="${look}"]`).click();
      await el("[data-cpage-more]").click();
      const style = w === 420 ? await page.addStyleTag({ content: "[data-agents-left]{width:420px!important;min-width:0!important;max-width:420px!important}" }) : null;
      await page.waitForTimeout(350);
      const wide = await page.locator("[data-agents-left]").evaluate((e) => Math.round(e.getBoundingClientRect().width));
      const bad = [...overlaps(await panelBoxes(page, PARTS)), ...overlaps(await panelBoxes(page, HEAD)), ...overlaps(await panelBoxes(page, CHIPS))];
      const out = await page.evaluate(() => { const b = document.querySelector("[data-agents-left] [data-cplook-scroll]"), k = document.querySelector("[data-agents-left] [data-cplook-key]").getBoundingClientRect(), p = document.querySelector("[data-agents-left]").getBoundingClientRect(); return { side: b.scrollWidth - b.clientWidth, key: k.right <= p.right + 1 && k.width >= 24, body: Math.round(document.querySelector("[data-agents-left] [data-cpage-body]").getBoundingClientRect().height) }; });
      check(`nothing overlaps: ${look}, panel ${wide}px`, !bad.length && out.side <= 0 && out.key && (w !== 420 || wide === 420), `${describe(bad)} ${JSON.stringify(out)}`);
      await shot(`3-${look}-${w}`);
      if (style) await style.evaluate((e) => e.remove());
    }

    /* By keyboard alone: from the key, into the panel, a slider, and out with Escape. */
    await el("[data-cplook-shut]").click();
    await el("[data-cplook-key]").focus();
    await page.keyboard.press("Enter");
    await el("[data-cplook]").waitFor();
    await el('[data-cplook-slide="font"]').focus();
    await page.keyboard.press("ArrowRight");
    const typed = (await size()).root;
    await page.keyboard.press("Escape");
    check("keyboard: opens, slides, and Escape goes back to the key", typed === "22px" && !(await page.locator(L + "[data-cplook]").count()) && (await page.evaluate(() => document.activeElement?.hasAttribute("data-cplook-key"))), typed);

    /* The front page hides the page it measures: back to a row first. */
    await el("[data-cpage-more]").click();
    await el('[data-cpage-look="flattint"]').click();
    await open();
    await el("[data-cplook-all]").click();
    await page.reload();
    await ready();
    const s3 = await size();
    check("reset survives a reload", s3.fixed === 1 && s3.root === "14px" && (await keys()) === first, `${JSON.stringify(s3)} ${await keys()}`);
    await page.evaluate(() => localStorage.setItem("polio.cpanel.look.v1", '{"look":{"fo'));
    await page.reload();
    await ready();
    check("a damaged save opens as the defaults", (await size()).root === "14px");
    check("no page errors", !errors.length, errors.join(" | ").slice(0, 300));
  } catch (e) { check("ran to the end", false, e.message.slice(0, 600)); }
  finally { await browser.close(); }
  console.log(`${results.filter(Boolean).length} of ${results.length} ok`);
  if (results.includes(false)) process.exitCode = 1;
}
