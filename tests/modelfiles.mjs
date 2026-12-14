#!/usr/bin/env node
/**
 * 🗂 MODELFILES (J, 11 Dec 2026, on the Lanterns page: "make my models here its own file system so i can put things
 * within a category and be managing the folders from within the builder … so i can drag these panes but the rim or edge
 * so i dont rotate the model"; "i should be able to delete the folders especially if they're empty they shouldn't be
 * there"; "I should be able to create a folder that is based on one item or mod and the lanterns should be grouped within
 * it, the red ones would be together"; "clicking on the model card grid took me here and thats it"; "the select boxes
 * should make the skin blue instead of this empty yellow box").
 *
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/modelfiles.mjs http://localhost:3314
 *   … tests/modelfiles.mjs dev:3314   starts this checkout's dev server once the browser's turn comes (tests/modelfiles-run.mjs)
 *
 * A (Node, the rules): the first visit makes a folder per kind and a colour folder inside for two or more; a new folder,
 *   a move, a folder for a family, a delete that moves what was in it up (no model lost), an emptied first-visit folder
 *   goes, J's own empty one stays until deleted, a folder never goes into itself.
 * B (the Builder, J's Lanterns through his Helper; skips without it): the path bar and the folder tiles replace the kind
 *   chips; Lanterns opens with Red inside; New folder names in place; a card dragged by its rim lands in a folder, a drag
 *   from its picture moves nothing; "A folder for …" gathers a family; a full folder asks before it goes, an empty one
 *   goes in one press; it all stays after a reload; Animations narrows to the open folder; a press on a card's picture
 *   opens the model in view (not an empty Builder).
 * C0 (Node, three.js): Select's glow turns the lit part's skin blue (no yellow box), the whole creature's when the wheel
 *   takes it bigger, and puts every material back.
 * Red on base: no src/features/hub/folders/folderRules.ts.
 *
 * Covers: src/features/hub/folders/folderRules.ts, src/features/hub/folders/ModelFolders.tsx, src/features/hub/ModPage.tsx, src/features/models/select/SelectTool.tsx, src/features/models/select/glow.ts
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const has = fs.existsSync(new URL("src/features/hub/folders/folderRules.ts", ROOT));
check("0. the models have folder rules (hub/folders/folderRules.ts)", has);
if (!has) process.exit(done());

/* ------------------------------------------------------------------------------------------- A: the rules */
const R = await import(new URL("src/features/hub/folders/folderRules.ts", ROOT).href);
const T = [
  { id: "item:red_lantern_p1a", name: "Red Lantern P1a" }, { id: "item:red_lantern_p1b", name: "Red Lantern P1b" },
  { id: "item:red_battery_anim1", name: "Red Battery Anim1" }, { id: "item:green_lantern", name: "Green Lantern" },
  { id: "item:blast_drill", name: "Blast Drill" }, { id: "creature:spider", name: "Spider", kind: "Creature" },
];
let f = R.seed(R.EMPTY, T, 1);
const names = (p) => R.foldersIn(f, p, T).map((x) => x.name).join(",");
check("A1. the first visit: a folder per kind, Red inside Lanterns (three red ones), no Green (only one)",
  names(null) === "Lanterns,Constructs,Creatures" && names("auto-lantern") === "Red" && R.folderOf(f, T[0]) === "auto-lantern-red" && R.folderOf(f, T[3]) === "auto-lantern", `${names(null)} | ${names("auto-lantern")}`);
f = R.makeFolder(f, null, "Keep", "k1", 2);
f = R.moveThings(f, ["item:blast_drill"], "k1");
check("A2. a new folder of J's; a model moved into it; the Constructs folder, now empty, goes", R.folderOf(f, T[4]) === "k1" && names(null) === "Lanterns,Creatures,Keep", names(null));
f = R.makeFolder(f, null, "Empty one", "k2", 3);
check("A3. J's own empty folder stays until he deletes it; a second name beside it is numbered", names(null).endsWith("Keep,Empty one") && R.makeFolder(f, null, "Keep", "k3").folders.at(-1).name === "Keep 2", names(null));
f = R.deleteFolder(f, "k2", T);
f = R.deleteFolder(f, "auto-lantern", T);
check("A4. deleting a folder moves what was in it up a level (Red now at the top), and never loses a model",
  names(null).split(",").sort().join(",") === "Creatures,Keep,Red" && R.thingsUnder(f, null, T).length === T.length && R.folderOf(f, T[3]) === null, names(null));
const fam = R.folderFor(f, T[0], T, "fam", 4);
check("A5. a folder for one item: \"Red Lantern\" holds both Red Lantern takes, each still its own model, beside the battery",
  R.familyOf("Red Lantern P1b") === "Red Lantern" && R.familyOf("Red Battery Anim1") === "Red Battery" && fam.moved.sort().join(",") === "item:red_lantern_p1a,item:red_lantern_p1b" && R.pathTo(fam.files, "fam").map((x) => x.name).join("/") === "Red/Red Lantern", JSON.stringify(fam.moved));
check("A6. a folder never goes into itself or one inside it", R.moveFolder(fam.files, "auto-lantern-red", "fam") === fam.files);
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));
check("A7. kept and read back whole", canon(R.readFiles(JSON.stringify(fam.files))) === canon(fam.files) && !R.readFiles("nonsense").seeded);

/* the select tool's glow, on a real three.js creature (Node) */
{
  const THREE = await import("three");
  const { Glow, GLOW } = await import(new URL("src/features/models/select/glow.ts", ROOT).href);
  const body = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0x888888 });
  const head = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), skin), tail = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), skin);
  body.add(head, tail);
  const g = new Glow();
  const box = new THREE.Box3().setFromObject(body);
  g.show({ box, obj: head });
  const on = (m) => m.children.some((x) => x.name === "__sandselect");
  const part = { skins: g.skinCount(), head: on(head), tail: on(tail), box: g.group.children[1].visible, own: head.material === skin };
  g.show({ box, obj: body });
  const whole = { skins: g.skinCount(), tail: on(tail) };
  g.show(null);
  const back = !on(head) && !on(tail) && g.skinCount() === 0;
  /* 🖍 MARKNOTES (J, 13 Dec 23:28): the round's "New" look over the part, its own material untouched (it was turned blue). */
  check("C0. Select lays its see-through skin on the lit part (no box, no tint), on the whole creature when bigger, and takes it off",
    GLOW === 0x46e0ff && part.skins === 1 && part.head && !part.tail && !part.box && part.own && whole.skins === 2 && whole.tail && back, JSON.stringify({ part, whole, back }));
  g.dispose();
}

/* ------------------------------------------------------------------------------------------- B: the Builder */
let BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("(B skipped: no Builder URL)"); process.exit(done()); }
const helperUp = await fetch("http://127.0.0.1:47821/projects/models", { headers: { Origin: "https://polio-two.vercel.app" } }).then((r) => r.ok, () => false);
if (!helperUp) { console.log("B SKIP: no Helper on this PC"); process.exit(done()); }
const { chromium } = await import("playwright-core");
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
let dev = null;
if (/^dev:\d+$/.test(BASE)) { const { startDev } = await import("./modelfiles-run.mjs"); dev = await startDev(Number(BASE.slice(4))); BASE = dev.base; }
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); if (!sessionStorage.getItem("mf.fresh")) { sessionStorage.setItem("mf.fresh", "1"); localStorage.removeItem("polio.modelfiles.lanterns"); } } catch { /* fresh */ } });
const openCards = async () => {
  await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 180_000 });
  await page.click("[data-hub-project='mod:lanterns']");
  await page.waitForSelector("[data-hub-mod='lanterns']", { timeout: 30_000 });
  await page.waitForFunction(() => document.querySelector("[data-floor-cards]") || document.querySelector("[data-hub-model]"), null, { timeout: 60_000 });
  if (await page.locator("[data-floor-cards]").count()) await page.click("[data-floor-cards]");
  await page.waitForSelector("[data-files-bar]", { timeout: 30_000 });
  await page.waitForTimeout(800);
};
const state = () => page.evaluate(() => window.__modelFiles.state("lanterns"));
const tiles = () => page.evaluate(() => [...document.querySelectorAll("[data-hub-models] [data-files-folder]")].map((e) => ({ id: e.getAttribute("data-files-folder"), n: Number(e.getAttribute("data-count")), name: e.querySelector("[data-files-name] span")?.textContent ?? "" })));
const cards = () => page.evaluate(() => [...document.querySelectorAll("[data-hub-models] [data-hub-model]")].map((e) => e.getAttribute("data-hub-model")));
try {
  await page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 300_000 });
  await openCards();
  const top = await tiles();
  const kindsGone = await page.locator("[data-hub-kinds]").count();
  check("B1. Models: the path bar (All models) and a folder per kind in place of the kind chips; the folders come first", kindsGone === 0 && top.some((t) => t.id === "auto-lantern" && t.n > 3) && (await page.locator("[data-files-crumb='']").count()) === 1, top.map((t) => `${t.name} ${t.n}`).join(", "));

  await page.click("[data-files-folder='auto-lantern']", { position: { x: 30, y: 30 } });
  await page.waitForTimeout(500);
  const inLan = await tiles();
  const lanCards = await cards();
  const crumbs = await page.evaluate(() => [...document.querySelectorAll("[data-files-crumb]")].map((e) => e.textContent).join(" › "));
  check("B2. Lanterns opens: the path says so, the red ones in their own folder, the other lanterns as cards", /Lanterns/.test(crumbs) && inLan.some((t) => t.id === "auto-lantern-red" && t.n >= 2) && lanCards.length > 0, `${crumbs} | ${inLan.map((t) => `${t.name} ${t.n}`).join(", ")} | ${lanCards.length} cards`);

  await page.click("[data-files-new]");
  await page.waitForSelector("[data-files-name-input]", { timeout: 5000 });
  await page.fill("[data-files-name-input]", "Keepers");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  const made = (await state()).files.folders.find((x) => x.name === "Keepers");
  check("B3. New folder makes one in the open folder and its name is typed in place", !!made && made.parent === "auto-lantern", JSON.stringify(made));

  await page.dblclick(`[data-files-folder='${made.id}'] [data-files-name]`);
  await page.waitForSelector(`[data-files-folder='${made.id}'] [data-files-name-input]`, { timeout: 3000 }).catch(() => {});
  const renaming = await page.locator(`[data-files-folder='${made.id}'] [data-files-name-input]`).count();
  if (renaming) { await page.fill("[data-files-name-input]", "Keep these"); await page.keyboard.press("Enter"); await page.waitForTimeout(300); }
  const renamed = (await state()).files.folders.find((x) => x.id === made.id);
  const stillHere = (await state()).open === "auto-lantern";
  check("B3b. a double press on a folder's name renames it in place (it does not open)", renaming === 1 && renamed?.name === "Keep these" && stillHere, `${renamed?.name}, open: ${(await state()).open}`);

  /* the rim: the card's name row; the picture: its middle */
  const card = lanCards[0];
  const rim = page.locator(`[data-hub-model='${card}'] [data-hub-kind-badge]`).first();
  const target = page.locator(`[data-files-folder='${made.id}']`);
  await page.locator(`[data-hub-model='${card}'] [data-card-pic]`).dragTo(target);
  await page.waitForTimeout(400);
  const afterPic = (await state()).files.place[card];
  if (afterPic !== undefined) throw new Error(`B4: a drag from the picture moved the card to ${afterPic}`);
  const rb = await rim.boundingBox();
  await page.locator(`[data-hub-model='${card}']`).dragTo(target, { sourcePosition: await page.locator(`[data-hub-model='${card}']`).evaluate((el, b) => { const r = el.getBoundingClientRect(); return { x: b.x + b.width + 40 - r.left, y: b.y + b.height / 2 - r.top }; }, rb) });
  await page.waitForTimeout(400);
  const afterRim = (await state()).files.place[card];
  check("B4. a card dragged from its picture stays (the model is not taken); dragged by its rim it goes into the folder",
    afterPic === undefined && afterRim === made.id && !(await cards()).includes(card) && (await tiles()).find((t) => t.id === made.id)?.n === 1, `picture: ${afterPic}, rim: ${afterRim}`);

  /* a folder for a family, from the card's folder button, inside Red */
  await page.click("[data-files-folder='auto-lantern-red']", { position: { x: 30, y: 30 } });
  await page.waitForTimeout(400);
  const reds = await cards();
  const one = reds.find((c) => /red_lantern|red lantern/i.test(c)) ?? reds[0];
  await page.click(`[data-files-move='${one}']`);
  await page.click(`[data-files-family='${one}']`);
  await page.waitForTimeout(400);
  const s5 = await state();
  const famF = s5.files.folders.find((x) => x.parent === "auto-lantern-red");
  const famIn = Object.entries(s5.files.place).filter(([, v]) => v === famF?.id).map(([k]) => k);
  check("B5. \"A folder for …\" on a card makes a folder of its family inside Red, holding it and its other takes as separate cards",
    !!famF && famIn.includes(one) && (await tiles()).some((t) => t.id === famF.id), `${famF?.name}: ${famIn.join(", ")}`);

  /* back to Lanterns by the path; delete: the full one asks, the empty one goes at once */
  await page.click("[data-files-crumb='auto-lantern']");
  await page.waitForTimeout(300);
  await page.click(`[data-files-del='${made.id}']`);
  const asks = await page.locator(`[data-files-sure='${made.id}']`).count();
  await page.click(`[data-files-del-yes='${made.id}']`);
  await page.waitForTimeout(300);
  const s6 = await state();
  check("B6. deleting a full folder asks first; its model moves up to Lanterns as a card again", asks === 1 && !s6.files.folders.some((x) => x.id === made.id) && s6.files.place[card] === "auto-lantern" && (await cards()).includes(card), `asked ${asks}, ${card} → ${s6.files.place[card]}`);
  await page.click("[data-files-new]");
  await page.waitForSelector("[data-files-name-input]");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(200);
  const empty = (await state()).files.folders.find((x) => x.parent === "auto-lantern" && /New folder/.test(x.name));
  await page.click(`[data-files-del='${empty.id}']`);
  await page.waitForTimeout(300);
  check("B7. an empty folder goes in one press", !(await state()).files.folders.some((x) => x.id === empty.id) && (await page.locator(`[data-files-sure='${empty.id}']`).count()) === 0);

  /* it stays: reload */
  const keep = canon((await state()).files);
  await page.reload({ waitUntil: "load", timeout: 180_000 });
  await openCards();
  check("B8. the folders stay after a reload", canon((await state()).files) === keep);

  /* Animations narrows to the open folder */
  await page.click("[data-files-crumb='']").catch(() => {});
  await page.click("[data-hub-section='animations']");
  await page.waitForSelector("[data-hub-animations]", { timeout: 20_000 });
  const allG = await page.locator("[data-hub-animations] [data-hub-anim-group]").count();
  await page.click("[data-files-chip='auto-creature']");
  await page.waitForTimeout(400);
  const creatureG = await page.evaluate(() => [...document.querySelectorAll("[data-hub-animations] [data-hub-anim-group]")].map((e) => e.getAttribute("data-hub-anim-group")));
  check("B9. Animations has the same folders: Creatures narrows the animal cards to the creatures", creatureG.length > 0 && creatureG.length < allG && creatureG.every((g) => g.startsWith("creature:")), `${allG} → ${creatureG.length}`);

  /* a press on a card's picture opens the model in view, not an empty Builder */
  await page.click("[data-files-crumb='']");
  await page.click("[data-hub-section='models']");
  await page.waitForSelector("[data-files-folder='auto-lantern']", { timeout: 20_000 });
  await page.click("[data-files-folder='auto-lantern']", { position: { x: 30, y: 30 } });
  await page.waitForTimeout(400);
  const pressId = (await cards())[0];
  await page.click(`[data-hub-model-open='${pressId}']`);
  const opened = await page.waitForFunction(() => { const l = window.__floatModels?.list?.() ?? []; const v = document.querySelector("[data-float-canvas] canvas"); return l.length && v ? { n: l.length, name: l[0].name, focused: window.__floatModels.focused?.() ?? null, home: !!document.querySelector("[data-home-layer]") && getComputedStyle(document.querySelector("[data-home-layer]")).display !== "none" } : null; }, null, { timeout: 60_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
  check("B10. a press on a card's picture opens that model in view", !!opened, JSON.stringify(opened));
  check("B11. no page errors", !errors.length, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("B. the run finished", false, String(e).slice(0, 400));
}

await browser.close();
dev?.stop();
process.exit(done());
