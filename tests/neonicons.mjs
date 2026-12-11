#!/usr/bin/env node
/**
 * 🎨 NEONICONS (J, 10 Dec 2026: "make icons apart of a art library actually where i can change it out for other icons of
 * that choice or generate a new round of icons through neon ( we should get used to using it) as well as the options to
 * select other icons, when i select one i should get other variations and the variation i choose should become the
 * representative one in my library of icons/emojis from now on").
 *
 *   node tests/neonicons.mjs                         part A only (Node: the sheet cut and the shelf's rules)
 *   node tests/neonicons.mjs http://localhost:3309   and part B on a running Builder (the Helper and Neon stood in for)
 *
 * Files: src/features/agents/icons/{iconRules.ts,neonSheet.ts,neonLink.ts,chosen.tsx,IconShelf.tsx}
 */
import { existsSync, readFileSync } from "node:fs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const done = () => { const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0); };
const load = async (p) => { try { return await import(p); } catch (e) { console.log("   (could not load " + p + ": " + String(e.message).slice(0, 160) + ")"); return null; } };
const src = (p) => (existsSync(new URL(`../${p}`, import.meta.url)) ? readFileSync(new URL(`../${p}`, import.meta.url), "utf8") : "");

/* ------------------------------------------------------------------ part A */
/** A sheet like Neon's: dark ground, `cells` coloured squares (with a small gap inside each, like a drawing's own gaps). */
function sheet(W, H, cells, bg = [11, 11, 20, 255]) {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) data.set(bg, i * 4);
  for (const c of cells) for (let y = c.y; y < c.y + c.s; y++) for (let x = c.x; x < c.x + c.s; x++) {
    if (Math.abs(x - (c.x + c.s / 2)) < 2) continue; /* a thin gap down the middle of each icon */
    data.set(c.rgb.concat(255), (y * W + x) * 4);
  }
  return { width: W, height: H, data };
}
const cut = await load("../src/features/agents/icons/neonSheet.ts");
if (cut) {
  const six = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) six.push({ x: 40 + c * 200, y: 60 + r * 250, s: 110 + r * 10, rgb: [60 + c * 60, 200 - r * 80, 240] });
  const a = cut.cutSheet(sheet(600, 600, six));
  check("A1. a sheet of six is cut into six, row by row, left to right", a.how === "found" && a.boxes.length === 6 && a.boxes[0].x < a.boxes[1].x && a.boxes[1].x < a.boxes[2].x && a.boxes[3].y > a.boxes[0].y, JSON.stringify(a.boxes.slice(0, 3)));
  check("A1. …each a square round its icon, with room, inside the picture", a.boxes.every((b, i) => b.w === b.h && b.x <= six[i].x && b.y <= six[i].y && b.x + b.w >= six[i].x + six[i].s && b.y + b.h >= six[i].y + six[i].s && b.x >= 0 && b.y >= 0 && b.x + b.w <= 600 && b.y + b.h <= 600));
  check("A1. a gap inside one icon does not cut it in two", a.boxes.every((b) => b.w >= 110));
  const one = cut.cutSheet(sheet(300, 300, [{ x: 80, y: 90, s: 120, rgb: [255, 120, 40] }]));
  check("A1. a picture of one icon is that one icon", one.how === "whole" && one.boxes.length === 1);
  const fog = cut.cutSheet(sheet(300, 200, [{ x: 0, y: 0, s: 200, rgb: [90, 90, 160] }], [90, 90, 160, 255]));
  const glow = cut.cutSheet((() => { const p = sheet(300, 200, []); for (let i = 0; i < p.data.length; i += 4) { p.data[i] = (i / 4) % 300; } return p; })());
  check("A1. a sheet the cut cannot read falls back to the 3 by 2 grid the round asked for", fog.how === "grid" && fog.boxes.length === 6 && glow.how === "grid" && glow.boxes.length === 6, `${fog.how} ${glow.how}`);
  const light = cut.cutSheet(sheet(600, 400, six.map((s) => ({ ...s, y: s.y / 2 + 10, s: 90 })), [245, 245, 240, 255]));
  check("A1. a light background works too (the corners say what it is)", light.how === "found" && light.boxes.length === 6);
  const icon = sheet(20, 20, [{ x: 5, y: 5, s: 10, rgb: [255, 0, 0] }]);
  cut.liftBackground(icon, cut.backgroundOf(icon));
  check("A1. the background is lifted out of a cut icon, the drawing stays solid", icon.data[3] === 0 && icon.data[(6 * 20 + 6) * 4 + 3] === 255);
} else check("A1. the sheet cut loads", false);

const R = await load("../src/features/agents/icons/iconRules.ts");
if (R) {
  const png = "data:image/png;base64,iVBORw0KGgo=";
  let shelf = R.readNeon(JSON.stringify({ icons: [], asks: [{ run: "20261211-ab12", slot: "questions", at: "2026-12-11T00:00:00Z", state: "working" }] }));
  shelf = R.landRound(shelf, "20261211-ab12", [png, png, png, png, png, png], "2026-12-11T00:01:00Z");
  check("A2. a finished round puts six icons on the slot's shelf and closes its ask", shelf.icons.length === 6 && shelf.asks.length === 0 && shelf.icons.every((i) => i.slot === "questions" && /^neon:20261211-ab12-\d$/.test(i.id)));
  const opts = R.optionsFor("questions", [], shelf.icons);
  check("A2. Neon's drawings come right after the shipped icon, newest round first, in its order", opts[0].kind === "built" && opts[1].kind === "neon" && opts[1].id === "neon:20261211-ab12-1" && opts.filter((o) => o.kind === "neon").length === 6);
  check("A2. …and only on their own slot", R.optionsFor("files", [], shelf.icons).every((o) => o.kind !== "neon"));
  const first = shelf.icons[0];
  shelf = { ...shelf, asks: [{ run: "20261211-cd34", slot: "questions", of: first.id, at: "", state: "waiting" }] };
  shelf = R.landRound(shelf, "20261211-cd34", [png, png, png, png, png, png], "");
  const vars = R.variationsOf(first.id, shelf.icons);
  check("A3. variations of one icon are kept as its own, named after it", vars.length === 6 && vars.every((v) => v.of === first.id && /variation \d$/.test(v.name)));
  check("A3. they are not new rounds in the list (each still an option, so a chosen one draws)", R.optionsFor("questions", [], shelf.icons).filter((o) => o.kind === "neon" && !o.of).length === 6);
  const picked = R.choose({}, "questions", vars[2].id, "plain");
  const kept = R.readChoices(JSON.stringify(picked));
  const shown = R.shownFor("questions", kept, [], shelf.icons);
  check("A4. the variation chosen is kept and is the Questions icon from then on", kept.questions?.option === vars[2].id && shown.option.kind === "neon" && shown.option.id === vars[2].id && shown.option.src === png);
  check("A4. with its picture gone from this PC, the shipped icon draws instead", R.shownFor("questions", kept, [], []).option.kind === "built");
  const junk = R.readNeon(JSON.stringify({ icons: [{ id: "neon:x", slot: "questions", src: "https://elsewhere/x.png", round: "r" }, { id: "../x", slot: "questions", src: png, round: "r" }, { id: "neon:y", slot: "nope", src: png, round: "r" }, 7], asks: [{ run: "../../x", slot: "questions" }] }));
  check("A5. a kept shelf that is not one never breaks an icon (other hosts' pictures, bad ids, unknown slots)", junk.icons.length === 0 && junk.asks.length === 0 && R.readNeon("not json").icons.length === 0);
  const many = { icons: Array.from({ length: R.NEON_MAX }, (_, i) => ({ ...first, id: `neon:old-${i}` })), asks: [{ run: "new", slot: "questions", at: "", state: "working" }] };
  const after = R.landRound(many, "new", [png, png], "", ["neon:old-0"]);
  check("A5. past the shelf's size the oldest go first, never the one in use", after.icons.length === R.NEON_MAX && after.icons.some((i) => i.id === "neon:old-0") && !after.icons.some((i) => i.id === "neon:old-1") && after.icons.some((i) => i.id === "neon:new-2"));
  const p1 = R.neonPrompt("questions"), p2 = R.neonPrompt("questions", { name: "Round 1 · 3" });
  check("A6. a round asks Neon for six icons on one sheet with a plain background; variations for six takes on the picture", /6 new icons for "Questions"/.test(p1) && /3 by 2 grid/.test(p1) && /plain flat/.test(p1) && /6 variations of the icon in the picture/.test(p2));
} else check("A2. the icon rules load", false);
const link = src("src/features/agents/icons/neonLink.ts"), shelfSrc = src("src/features/agents/icons/IconShelf.tsx");
check("A7. the round goes to Neon through the Helper (Gemini on J's plan), never a key", /\/ext\/nano/.test(link) && /"\/make"/.test(link) && !/GEMINI_API_KEY|generativelanguage/.test(link));
check("A7. picking one of Neon's drawings asks Neon for its variations, once", /if \(o\.kind === "neon" && !o\.of && !variationsOf\(o\.id, neon\.icons\)\.length && !neon\.asks\.some\(\(a\) => a\.of === o\.id\)\) void round\(o\)/.test(shelfSrc));

/* ------------------------------------------------------------------ part B */
const BASE = process.argv[2];
if (!BASE) done();
const { openPanel } = await import("./lib/bezel-panel.mjs");
const { browser, page, errors } = await openPanel(BASE, null, { kept: false });
const P = "[data-agents-left] ";
try {
  /* Neon stood in for: /make queues a run; a GET a little later says it is done, with one sheet of six. */
  const sheetPng = await page.evaluate(async () => {
    const c = new OffscreenCanvas(600, 400), g = c.getContext("2d");
    g.fillStyle = "#0b0b14"; g.fillRect(0, 0, 600, 400);
    const hues = [0, 50, 120, 190, 260, 310];
    hues.forEach((h, i) => { g.fillStyle = `hsl(${h} 90% 60%)`; g.beginPath(); g.arc(100 + (i % 3) * 200, 100 + Math.floor(i / 3) * 200, 60, 0, Math.PI * 2); g.fill(); });
    const b = await c.convertToBlob({ type: "image/png" });
    const u8 = new Uint8Array(await b.arrayBuffer()); let s = ""; for (const x of u8) s += String.fromCharCode(x); return btoa(s);
  });
  const makes = [];
  const runs = [];
  const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" };
  await page.route(/127\.0\.0\.1:47821\/ext\/nano/, async (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: cors, body: "" });
    if (u.pathname === "/ext/nano/pic") return r.fulfill({ status: 200, contentType: "image/png", headers: cors, body: Buffer.from(sheetPng, "base64") });
    if (u.pathname === "/ext/nano/make") {
      const b = JSON.parse(r.request().postData() ?? "{}");
      const id = `20261211-run${makes.length + 1}`;
      makes.push({ id, ...b });
      runs.unshift({ id, at: new Date().toISOString(), state: "working", step: "Neon is drawing", pictures: [], madeAt: Date.now() });
      return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ ok: true, id, says: "Sent to Gemini." }) });
    }
    for (const x of runs) if (x.state === "working" && Date.now() - x.madeAt > 2500) { x.state = "done"; x.pictures = [`agents/ext/nano/pics/${x.id}-1.png`]; }
    return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ ok: true, open: true, signedIn: true, browser: true, background: true, hidden: true, now: null, waiting: [], runs }) });
  });
  await page.waitForTimeout(1000);
  await page.locator(P + '[data-head-open="library"]').click();
  await page.locator('[data-lib-tab="icons"]').click();
  await page.locator("[data-icon-shelf]").waitFor();
  await page.locator('[data-icon-slot="questions"]').click();
  await page.locator("[data-icon-round]").click();
  await page.locator("[data-icon-neon-ask]").first().waitFor({ timeout: 5000 });
  check("B1. New round from Neon sends the round straight to Neon, and a waiting tile shows while it draws", makes.length === 1 && /6 new icons for "Questions"/.test(makes[0].prompt) && makes[0].fresh === true && (await page.locator("[data-icon-neon-ask]").count()) === 1, JSON.stringify(makes.map((m) => m.prompt.slice(0, 40))));
  await page.locator('[data-icon-option-kind="neon"]').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(400);
  const neonOpts = await page.locator('[data-icon-option-kind="neon"]').count();
  check("B2. the round lands: Neon's sheet cut into six icons in the options, the waiting tile gone", neonOpts === 6 && (await page.locator("[data-icon-neon-ask]").count()) === 0, `${neonOpts} drawn`);
  const looks = await page.evaluate(() => [...document.querySelectorAll('[data-icon-option-kind="neon"] img')].map((i) => ({ src: i.getAttribute("src")?.slice(0, 22), w: i.naturalWidth })));
  check("B2. …each its own picture, kept on this PC", looks.every((l) => l.src === "data:image/png;base64," && l.w === 128), JSON.stringify(looks.slice(0, 2)));
  const firstId = await page.locator('[data-icon-option-kind="neon"]').first().getAttribute("data-icon-option");
  await page.locator(`[data-icon-option="${firstId}"]`).click();
  await page.waitForTimeout(600);
  check("B3. picking one of Neon's drawings asks Neon for six variations of it, with its picture", makes.length === 2 && /6 variations of the icon in the picture/.test(makes[1].prompt) && makes[1].pictures?.length === 1 && makes[1].pictures[0].mime === "image/png", JSON.stringify(makes.map((m) => (m.pictures ?? []).length)));
  await page.locator("[data-icon-neon-variation]").first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(400);
  check("B3. …they come in under it", (await page.locator("[data-icon-neon-variation]").count()) === 6);
  await page.locator(`[data-icon-option="${firstId}"]`).click();
  await page.waitForTimeout(400);
  check("B3. picking it again does not ask again", makes.length === 2);
  const vId = await page.locator("[data-icon-neon-variation]").nth(2).getAttribute("data-icon-neon-variation");
  await page.locator(`[data-icon-neon-variation="${vId}"]`).click();
  await page.waitForTimeout(400);
  const head = () => page.evaluate((p) => { const i = document.querySelector(p + '[data-head-open="questions"] [data-icon-chosen]'); return i ? { id: i.getAttribute("data-icon-chosen"), src: (i.getAttribute("src") ?? "").slice(0, 22), w: Math.round(i.getBoundingClientRect().width) } : null; }, P);
  const h1 = await head();
  check("B4. the variation pressed is the Questions icon in the C-Panel's head at once", !!h1 && h1.id === vId && h1.src === "data:image/png;base64," && h1.w === 22, JSON.stringify(h1));
  check("B4. …and the library says so", (await page.locator('[data-icon-slot="questions"]').getAttribute("data-icon-slot-shows")) === vId && (await page.locator(`[data-icon-neon-variation="${vId}"]`).getAttribute("aria-pressed")) === "true");
  /* no overlap, with Neon's rows in */
  const { overlaps } = await import("./lib/no-overlap.mjs");
  for (const w of [1500, 1100]) {
    await page.setViewportSize({ width: w, height: 950 });
    await page.waitForTimeout(400);
    const boxes = await page.evaluate(() => [["icons list", "[data-icon-shelf-slots]"], ["options", "[data-icon-options]"], ["variations", "[data-icon-variants]"], ["C-Panel", "[data-agents-left]"]].map(([name, sel]) => { const e = document.querySelector(sel); const r = e?.getBoundingClientRect(); return r && r.width > 0 ? { name, x: r.x, y: r.y, w: r.width, h: r.height } : null; }).filter(Boolean));
    const bad = overlaps(boxes);
    check(`B5. at ${w} px wide nothing in the Icons tab covers anything else`, boxes.length === 4 && bad.length === 0, bad.length ? JSON.stringify(bad).slice(0, 200) : "");
  }
  if (process.env.SHOT) await page.locator("[data-icon-shelf]").screenshot({ path: process.env.SHOT });
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.reload({ waitUntil: "load" });
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60000 });
  if (!(await page.locator(P + "[data-terminal-line]").count())) await page.locator("[data-agents-key]").first().click();
  await page.locator(P + '[data-head-open="questions"]').waitFor({ timeout: 30000 }).catch(() => null);
  await page.waitForTimeout(1500);
  const h2 = await head();
  const why = h2 ? "" : await page.evaluate((p) => ({ head: document.querySelector(p + '[data-head-open="questions"]')?.innerHTML.slice(0, 160) ?? "no head", kept: localStorage.getItem("polio.icon-library.v1"), shelf: (localStorage.getItem("polio.icon-library.neon.v1") ?? "").length }), P);
  check("B6. after a reload it is still the Questions icon (kept on this PC)", !!h2 && h2.id === vId && h2.src === "data:image/png;base64,", JSON.stringify(h2 ?? why));
  check("B7. no page errors", errors.length === 0, errors.slice(0, 2).join(" | ").slice(0, 200));
} catch (e) { check("B. the run finished", false, String(e.message ?? e).slice(0, 300)); }
await browser.close();
done();
