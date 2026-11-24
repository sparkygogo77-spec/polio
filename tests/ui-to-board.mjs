#!/usr/bin/env node
/**
 * 🧬 DISSECT: PICK ANY PART OF THE BUILDER ONTO A BOARD, CUT INTO CODE-MAPPED PARTS (J, 18 Nov 2026: "i should be
 * able to take any interface since i have the code and make it a part dissectable code associated reformat mappable
 * draggable board like my other sites"; brief handovers/open/panel-on-board-brief.md).
 *
 *   1. a press in the top bar turns pick mode on; hovering a part outlines it with its name and the code file
 *      that draws it; ↑ takes the bigger part around it;
 *   2. a click takes it: from a site, a new Interface build opens with the part on its board, a picture part of it
 *      and a named part for each of its own parts, each with `data-code` file:line from the code index;
 *   3. the whole thing: the outermost part (the coordinator column when the panel shows, else the side panel)
 *      comes in the same way, under the first;
 *   4. on the board every tool works on it: drag, rename in its Name field, undo with the keys, a Mark up stroke;
 *      "copy what moved" lists what was changed on picked parts, each with its code file;
 *      the + wheel (right press on the bare page) has Add a screen: a Builder screen, a picture, Pick a part;
 *   5. a part with no hook says it has no known file instead of guessing; a reload keeps it all;
 *   6. the served code index ties hooks to the files the source writes them in.
 * Real presses only (no `__studioHistory.act`): live-safe.
 *
 *   npx next dev --webpack -p 3487
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/ui-to-board.mjs http://127.0.0.1:3487
 *
 * Covers: src/features/studio/interface/pick/PickMode.tsx, src/features/studio/interface/pick/dissect.ts,
 * src/features/studio/interface/pick/snapshot.ts, src/features/studio/interface/toBoard.ts, src/features/studio/index.ts,
 * scripts/interface-hooks.mjs, public/interface/hooks.json
 */
import { chromium } from "playwright-core";
import { buildIndex } from "../scripts/interface-hooks.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3487").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* 6 first. The served index is rebuilt before every build (`prebuild`), so it is checked for what this test picks, not byte for byte. */
const fresh = buildIndex();
const served = await fetch(`${BASE}/interface/hooks.json`).then((r) => r.json()).catch(() => null);
const sameFile = (a) => served?.attrs?.[a]?.[0]?.[0] && served.attrs[a][0][0] === fresh.attrs[a]?.[0]?.[0];
check("the served code index ties each hook to the file the source writes it in", ["data-side-tab", "data-side-tabs", "data-manager-column", "data-app-topbar"].every(sameFile), JSON.stringify(["data-side-tab", "data-manager-column"].map((a) => served?.attrs?.[a]?.[0])));
const hooks = served?.attrs ?? fresh.attrs;

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
page.on("pageerror", (e) => errors.push(e.message));
/* The code index arriving late, as it can on the live site (Merges 115 live check): the first outline must not wait for a second move. */
await page.route(/\/interface\/hooks\.json$/, async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });
await page.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));

const page1 = { id: "page_home", name: "Home", path: "/", prompt: "", scroll: "inherit" };
const node = (id) => ({ id, pageId: "page_home", featureId: "prose", label: id, prompt: "", content: id, data: "", x: 40, y: 40, w: 200, h: 40, groupId: null, options: {}, priority: "must", custom: false });
const doc = JSON.stringify({ state: { pages: [page1], activePageId: "page_home", groups: [], selection: [], threads: [], spaces: [], shapes: [], nodes: [node("n1")] }, version: 0 });
await page.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded" });
await page.evaluate(({ doc, NOW }) => {
  localStorage.clear();
  localStorage.setItem("builder.builds", JSON.stringify({ state: { projects: [{ id: "a", name: "Sol face", updatedAt: NOW }], activeId: "a" }, version: 0 }));
  localStorage.setItem("builder.studio", doc);
}, { doc, NOW: Date.now() });

const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("builder.builds") ?? "{}").state ?? {});
const store = () => page.evaluate(() => window.__studioHistory?.doc?.() ?? null);
const settle = async () => {
  await page.waitForSelector("[data-node-id]", { timeout: 30000 }).catch(() => {});
  const read = () => page.evaluate(() => [...document.querySelectorAll("[data-node-id]")].map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}`; }).join(";"));
  let was = await read();
  for (let i = 0, same = 0; i < 20 && same < 3; i++) { await page.waitForTimeout(500); const now = await read(); same = now === was ? same + 1 : 0; was = now; }
};
const centre = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return b ? [b.x + b.width / 2, b.y + Math.min(b.height / 2, 14)] : null; };

await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
await settle();

/* 1. The press, the outline, ↑. */
const press = page.locator("[data-dissect-press]");
check("the pick press is in the top bar", (await press.count()) === 1);
if (!(await press.count())) { await browser.close(); console.log(`
${results.filter(Boolean).length}/${results.length} passed (no pick press: nothing more to check)`); process.exit(1); }
await press.click();
check("pressing it turns pick mode on", (await press.getAttribute("data-on")) === "1");
const tabAt = await centre("[data-side-tab]");
await page.mouse.move(tabAt[0], tabAt[1], { steps: 4 });
await page.waitForSelector("[data-dissect-name]", { timeout: 5000 }).catch(() => {});
const tag = async () => page.evaluate(() => ({ name: document.querySelector("[data-dissect-name]")?.textContent ?? null, code: document.querySelector("[data-dissect-code]")?.getAttribute("data-dissect-code") ?? null, sure: document.querySelector("[data-dissect-code]")?.getAttribute("data-sure") ?? null }));
const t1 = await tag();
const tabFile = hooks["data-side-tab"]?.[0]?.[0];
check("hovering a part outlines it with its name and its code file", !!t1.name && !!tabFile && t1.code?.startsWith(tabFile) && t1.sure === "MEASURED", JSON.stringify(t1));
await page.keyboard.press("ArrowUp");
await page.waitForTimeout(200);
const t2 = await tag();
check("↑ takes the bigger part around it", !!t2.name && t2.name !== t1.name, `${t1.name} → ${t2.name} (${t2.code})`);
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(200);
check("↓ goes back in", (await tag()).name === t1.name);

/* ↑ until the outline is `sel`'s whole box. */
const growTo = async (sel) => {
  for (let i = 0; i < 12; i++) {
    const same = await page.evaluate((sel) => { const o = document.querySelector("[data-dissect-outline]")?.getBoundingClientRect(); const e = document.querySelector(sel)?.getBoundingClientRect(); return !!o && !!e && Math.abs(o.width - e.width) < 2 && Math.abs(o.height - e.height) < 2; }, sel);
    if (same) return true;
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(120);
  }
  return false;
};

/* 2. A click takes it: the whole row of side tabs, a part with its own parts. */
await growTo("[data-side-tabs]");
const taking = (await tag()).name;
await page.mouse.click(tabAt[0], tabAt[1]);
await page.waitForFunction(() => { const s = JSON.parse(localStorage.getItem("builder.builds") ?? "{}").state; return s?.projects?.find((p) => p.id === s.activeId)?.kind === "interface"; }, null, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1500);
await settle();
const b1 = await saved();
const ib = b1.projects?.find((p) => p.id === b1.activeId);
check("from a site, a new Interface build opens", ib?.kind === "interface" && b1.projects.length === 2, JSON.stringify(b1.projects?.map((p) => [p.name, p.kind])));
check("pick mode stops after a take", (await press.getAttribute("data-on")) === "0");
let st = await store();
const shot = st?.nodes?.find((n) => n.featureId === "picture" && n.hooks?.["data-iface-pick"]);
const secs = (st?.nodes ?? []).filter((n) => n.featureId === "box");
check("the picked part is a picture part on the board, named, tied to its code", !!shot?.picture?.id && shot.label === taking && !!shot.hooks?.["data-code"] && !!shot.source?.file, JSON.stringify({ label: shot?.label, taking, code: shot?.hooks?.["data-code"] }));
const shown = await page.$eval(`[data-node-id="${shot?.id}"] img`, (i) => i.complete && i.naturalWidth > 0).catch(() => false);
check("its picture shows on the board", shown);
const mapped = secs.filter((s) => s.hooks?.["data-code"] && s.hooks["data-sure"] === "MEASURED");
const fromIndex = mapped.every((s) => { const [file, line] = s.hooks["data-code"].split(":"); return Object.values(hooks).some((hs) => hs.some((h) => h[0] === file && String(h[1]) === line)); });
check("its own parts come as named parts over it, each with data-code file:line from the code index", secs.length >= 3 && mapped.length >= 3 && fromIndex && secs.every((s) => s.x >= shot.x && s.y >= shot.y && s.x + s.w <= shot.x + shot.w + 1 && s.y + s.h <= shot.y + shot.h + 1), `${secs.length} parts, ${mapped.length} measured: ${secs.slice(0, 4).map((s) => `${s.label}=${s.hooks?.["data-code"]}`).join(", ")}`);

/* 3. The whole thing: the outermost part, by ↑ until it stops growing. */
await press.click();
const agentsKey = page.locator("[data-agents-key]");
let whole = "[data-side-panel]";
await page.keyboard.press("Escape");
if (await agentsKey.count()) {
  await agentsKey.first().click().catch(() => {});
  await page.waitForTimeout(1200);
  if (await page.locator("[data-manager-column]").count()) whole = "[data-manager-column]";
}
await press.click();
const wAt = await centre(whole);
await page.mouse.move(wAt[0], wAt[1], { steps: 4 });
await page.waitForTimeout(300);
const wholeName = await page.evaluate((sel) => { const e = document.querySelector(sel); return e?.getAttribute("aria-label") || e?.getAttribute("data-label") || null; }, whole);
await growTo(whole);
const before = (await store())?.nodes?.length ?? 0;
const lowest = Math.max(0, ...((await store())?.nodes ?? []).map((n) => n.y + n.h));
await page.keyboard.press("Enter");
await page.waitForTimeout(2500);
st = await store();
const added = st?.nodes?.slice(before) ?? [];
check(`the whole thing (${whole}) comes in the same way, dissected, under the first`, added[0]?.featureId === "picture" && added[0].y >= lowest && added.length >= 4 && added.slice(1).some((n) => n.hooks?.["data-code"]), `${added.length} parts, first ${added[0]?.label}${wholeName ? ` (${wholeName})` : ""}`);
await page.keyboard.press("Escape").catch(() => {});
/* Give the site panel back. */
for (let i = 0; i < 3 && (await page.locator("[data-manager-column]").count()); i++) { await agentsKey.first().click().catch(() => {}); await page.waitForTimeout(800); }

/* 4. Every board tool on it. */
await settle();
/* The biggest part with none of its own inside: a press on its middle is a press on it. */
const inside = (o, i) => o !== i && i.x >= o.x && i.y >= o.y && i.x + i.w <= o.x + o.w && i.y + i.h <= o.y + o.h;
const all = ((await store())?.nodes ?? []).filter((n) => n.featureId === "box");
/* …and nothing else drawn over its middle (a part of another list can overlap it without being inside it). */
let sec = null;
for (const m of all.filter((m) => m.hooks?.["data-sure"] === "MEASURED" && !all.some((o) => inside(m, o))).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 25)) {
  const loc = page.locator(`[data-node-id="${m.id}"]`);
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  const b = await loc.boundingBox().catch(() => null);
  if (b && b.width > 24 && b.height > 14 && (await page.evaluate(([x, y, id]) => document.elementFromPoint(x, y)?.closest("[data-node-id]")?.getAttribute("data-node-id") === id, [b.x + b.width / 2, b.y + b.height / 2, m.id]))) { sec = m; break; }
}
const el = page.locator(`[data-node-id="${sec?.id}"]`);
let box = await el.boundingBox().catch(() => null);
if (box) {
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await settle();
  const x0 = (await store())?.nodes?.find((n) => n.id === sec.id)?.x;
  box = (await el.boundingBox()) ?? box;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 8, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const x1 = (await store())?.nodes?.find((n) => n.id === sec.id)?.x;
  check("a picked part's part drags to a new place", x1 > x0 + 10, `${x0} → ${x1}`);
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(400);
  const x2 = (await store())?.nodes?.find((n) => n.id === sec.id)?.x;
  check("undo with the keys takes the move back", x2 === x0, `${x1} → ${x2}`);
  /* The part is picked: its Parts panel has its Name. */
  await page.locator('[data-side-tab="inspector"]').first().click().catch(() => {});
  await page.waitForTimeout(400);
  if (!(await page.getByRole("textbox", { name: "Name" }).count())) { await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(500); }
  /* Name sits under More › Prompt in the Parts panel. */
  for (const fold of [/^More/, /^Prompt/]) {
    if (await page.getByRole("textbox", { name: "Name" }).count()) break;
    await page.locator("[data-side-panel]").getByRole("button", { name: fold }).first().click().catch(() => {});
    await page.waitForTimeout(300);
  }
  const name = page.getByRole("textbox", { name: "Name" }).first();
  if (await name.count()) {
    await name.fill("Renamed part");
    await name.press("Tab");
    await page.waitForTimeout(400);
  }
  const after = (await store())?.nodes?.find((n) => n.id === sec.id);
  check("it renames in its Name field, keeping its code", after?.label === "Renamed part" && after?.hooks?.["data-code"] === sec.hooks["data-code"], JSON.stringify({ label: after?.label, code: after?.hooks?.["data-code"] }));
} else check("the picked part's parts are drawn on the board", false);

const mb = page.locator("[data-markup-button]");
if (await mb.count()) {
  await page.keyboard.press("Escape").catch(() => {});
  await mb.first().click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(600);
  const b = await el.boundingBox().catch(() => null);
  if (b) {
    await page.mouse.move(b.x + 3, b.y + b.height / 2); await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
    await page.mouse.move(b.x + b.width - 3, b.y + b.height / 2 + 1, { steps: 6 }); await page.mouse.up();
    await page.waitForTimeout(300);
  }
  const ed = await page.evaluate(() => window.__markup?.edits?.() ?? null);
  check("Mark up draws over it: a stroke names that part", !!ed?.some((e) => e.elements?.some((x) => x.nodeId === sec?.id)), JSON.stringify(ed?.map((e) => [e.kind, e.elements?.map((x) => x.nodeId)])).slice(0, 160));
  await page.locator("[data-markup-close]").first().click().catch(() => {});
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(400);
} else check("the Mark up button is on the board", false);

/* "Reformat": what changed on the picked parts, as words for a chat, through the command search. */
await page.keyboard.press("Escape").catch(() => {});
await page.getByText("Search commands…").first().click();
await page.keyboard.type("copy what moved");
await page.waitForTimeout(500);
await page.keyboard.press("Enter");
await page.waitForTimeout(800);
const moved = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
check("copy what moved lists the renamed part with its code file", moved.includes('renamed to "Renamed part"') && moved.includes(sec?.hooks?.["data-code"] ?? "?"), moved.slice(0, 200));

/* The + wheel (a right press on the bare page): Add a screen where Import is, holding a Builder screen, a picture and Pick a part. */
const bare = async () => page.evaluate(() => { const f = document.querySelector("[data-frame]").getBoundingClientRect(); for (let y = f.bottom - 20; y > f.top + 20; y -= 30) for (let x = f.right - 20; x > f.left + 20; x -= 40) { if (y > innerHeight - 60 || x > innerWidth - 20) continue; if (document.elementFromPoint(x, y)?.hasAttribute("data-frame")) return [x, y]; } return null; });
const wheelAt = async () => { const at = await bare(); if (at) { await page.mouse.click(at[0], at[1], { button: "right" }); await page.waitForTimeout(600); } return at; };
await page.keyboard.press("Escape").catch(() => {});
/* 🔍 FOCUS: a pick opens on its own, with no page behind it; the + wheel is the board's. */
await page.locator("[data-focus-press='board']").click({ timeout: 4000 }).catch(() => {});
await page.waitForTimeout(1000);
let spot = await wheelAt();
const addPiece = page.locator('[data-radial] [aria-label="Add a screen"]');
check("the + wheel on an Interface shows Add a screen", !!spot && (await addPiece.count()) > 0, spot ? "" : "no bare spot on the page");
if (await addPiece.count()) {
  await addPiece.first().click();
  await page.waitForTimeout(500);
  const opts = await page.evaluate(() => [...document.querySelectorAll("[data-radial] [aria-label]")].map((e) => e.getAttribute("aria-label")));
  check("…holding A Builder screen, A picture and Pick a part", ["A Builder screen", "A picture", "Pick a part"].every((w) => opts.includes(w)), JSON.stringify(opts).slice(0, 160));
  await page.locator('[data-radial] [aria-label="A Builder screen"]').first().click().catch(() => {});
  await page.waitForTimeout(800);
  const n1 = (await store())?.nodes?.length ?? 0;
  const models = page.locator('[data-iface-screen-choice="models"]');
  check("A Builder screen lists the Builder's screens", (await models.count()) === 1);
  await models.click().catch(() => {});
  await page.waitForTimeout(2500);
  const got = (await store())?.nodes?.slice(n1) ?? [];
  check("pressing one lays that screen and its sections on the board", got[0]?.featureId === "picture" && got[0]?.hooks?.["data-iface-screen"] === "models" && got.length > 1, JSON.stringify(got.map((n) => n.label)).slice(0, 120));
  spot = await wheelAt();
  if (await addPiece.count()) { await addPiece.first().click(); await page.waitForTimeout(400); await page.locator('[data-radial] [aria-label="Pick a part"]').first().click().catch(() => {}); await page.waitForTimeout(400); }
  check("Pick a part on the wheel turns pick mode on", (await press.getAttribute("data-on")) === "1");
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(300);
}

/* 5. No hook, no guess: a part nothing in the code index marks (put on the page by this test, outside the app's tree). */
await page.keyboard.press("Escape").catch(() => {});
await page.evaluate(() => {
  const d = document.createElement("div");
  d.id = "dissect-stranger";
  d.style.cssText = "position:fixed;right:24px;bottom:120px;z-index:60;display:flex;gap:8px;padding:10px;background:#223;color:#fff;font:14px sans-serif";
  d.innerHTML = "<span>One thing</span><span>Another thing</span>";
  document.body.appendChild(d);
});
const n0 = (await store())?.nodes?.length ?? 0;
await press.click();
const sAt = await centre("#dissect-stranger");
await page.mouse.move(sAt[0] - 40, sAt[1], { steps: 3 });
await page.waitForTimeout(200);
await growTo("#dissect-stranger");
const t3 = await tag();
check("hovering a part with no hook says it has no known code file", t3.code === "" && /no known code file/.test(await page.locator("[data-dissect-tag]").innerText()), JSON.stringify(t3));
await page.keyboard.press("Enter");
await page.waitForTimeout(2500);
st = await store();
const stranger = st?.nodes?.slice(n0) ?? [];
check("taken, it and its parts say they have no known file instead of guessing", stranger.length >= 3 && stranger.every((n) => !n.hooks?.["data-code"] && /No known code file/.test(n.prompt)), JSON.stringify(stranger.map((n) => [n.label, n.prompt.slice(0, 40)])).slice(0, 220));
await page.evaluate(() => document.getElementById("dissect-stranger")?.remove());
await page.reload({ waitUntil: "networkidle" });
await settle();
const again = await store();
check("a reload keeps it all", again?.nodes?.some((n) => n.label === "Renamed part") && again.nodes.filter((n) => n.hooks?.["data-iface-pick"]).length === 3, String(again?.nodes?.length));

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
await browser.close();
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
