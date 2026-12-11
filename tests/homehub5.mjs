#!/usr/bin/env node
/**
 * 🏠 HOMEHUB5 (J, 10-11 Dec 2026): Home's ring of projects acts as the chat ring does: each ring a project, the biggest
 * (Lanterns) outermost, six of its models (one per family) walking round it in 3D, its presentation model (the Dark
 * Lantern) first with its charge glowing, no dots; the ring's line shows on hover and opens the project; a small plain
 * New key; new projects marked; a Prune key; the Helper strip has a key and folds into a button J places.
 *
 *   node --import ../shared/pw-args.mjs tests/homehub5.mjs http://localhost:3295
 *
 * No browser: which models a ring takes (`hub/rings/ringPlan.ts`). The Builder, with a stand-in Helper holding one mod
 * (two iterations of two lanterns, four creatures with a walk, one .blend-only model: small .glb files made here), too
 * old for the one-press update.
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { PER_RING, familyOf, isNewProject, ringModels, ringOrder, slotAngle, markAngle, unpruned } from "../src/features/hub/rings/ringPlan.ts";
import { clampTo } from "../src/features/home/pocket/pocketPlace.ts";
import { HOME_PANELS, overlaps, panelBoxes, describe } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3295").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- no browser ---- */
const file = (name, at, ext = "glb") => ({ name, path: `models_glb/${name}.${ext}`, ext, at });
const lib = ["red_lantern", "red_lantern_2", "green_lantern_v1", "green_lantern_v2", "spider", "shark", "mammoth", "crab", "dark_lantern_g2"].map((n, i) => ({ id: `item:${n}`, name: n, at: 1000 + i, cover: file(n, 1000 + i) }));
lib.push({ name: "only_blend", at: 5000, cover: file("only_blend", 5000, "blend") });
const floats = [
  { id: "f1", name: "Opened last", url: "http://x/projects/model?project=lanterns&path=a.glb", project: { id: "models:lanterns" } },
  { id: "f2", name: "Loose one", url: "http://x/loose.glb" },
  { id: "f3", name: "A blend", url: "http://x/b.blend", ext: "blend", project: { id: "models:lanterns" } },
];
const url = (p) => `http://x/projects/model?project=lanterns&path=${p}`;
const mod = ringModels("mod:lanterns", floats, lib, url);
const fams = mod.map((m) => familyOf(m.name));
check("1. Lanterns' ring: the Dark Lantern first as its presentation, then the one opened last, then the newest files, one per family; no .blend-only",
  mod.length === PER_RING && mod[0].from === "present" && /dark_lantern_g3/.test(mod[0].url) && mod[1].floatId === "f1" && new Set(fams).size === fams.length && !mod.some((m) => /dark_lantern_g2|blend/i.test(m.url)), mod.map((m) => m.name).join(", "));
check("1a. a family is one model whatever its round: g2/g3, _2, v1/v2, (2), final are one", familyOf("dark_lantern_g3.glb") === familyOf("Dark Lantern") && familyOf("red_lantern_2") === familyOf("red_lantern") && familyOf("green_lantern_v2") === familyOf("green-lantern (2)") && familyOf("spider_final") === "spider" && familyOf("spider") !== familyOf("spidercrab"));
const builder = ringModels("ui:builder", floats, null, url, true);
check("1b. the Builder's ring holds the loose models open in the Builder; a ring with nothing of its own is empty", builder.length === 1 && builder[0].floatId === "f2" && ringModels("ui:research", floats, null, url).length === 0);
const gaps = Array.from({ length: PER_RING }, (_, s) => slotAngle(2, (s + 1) % PER_RING, 7) - slotAngle(2, s, 7)).map((d) => ((d % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
check("1c. six places evenly spread, walking on; rings walk opposite ways; the biggest ring outermost; new until opened; a cut project is off",
  gaps.every((g) => Math.abs(g - Math.PI / 3) < 1e-9) && Math.sign(slotAngle(0, 0, 10) - slotAngle(0, 0, 0)) !== Math.sign(slotAngle(1, 0, 10) - slotAngle(1, 0, 0)) && Math.abs(markAngle(1, 4) - markAngle(0, 4) - Math.PI / 2) < 1e-9
  && ringOrder([{ id: "a", size: 9 }, { id: "b", size: 1 }, { id: "c", size: 3 }]).map((x) => x.id).join() === "b,c,a"
  && isNewProject("mod:x", new Set()) && !isNewProject("mod:x", new Set(["mod:x"])) && !isNewProject("ui:builder", new Set())
  && unpruned([{ id: "a" }, { id: "b" }], new Set(["a"])).map((x) => x.id).join() === "b");
check("1d. a folded button stays on screen at any window size", JSON.stringify(clampTo(5000, -20, 1000, 700)) === JSON.stringify({ x: 956, y: 4 }));

/* Small .glb files: a pyramid; a walker carries a "walk" clip that sways it. */
function glb(walk) {
  const pos = new Float32Array([0, 1, 0, -1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]);
  const idx = new Uint16Array([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 1, 3, 2, 1, 4, 3]);
  const times = new Float32Array([0, 0.5, 1]);
  const rots = new Float32Array([0, 0, 0, 1, 0, 0, 0.2588, 0.9659, 0, 0, 0, 1]);
  const parts = [Buffer.from(pos.buffer), Buffer.from(idx.buffer), Buffer.alloc(2), ...(walk ? [Buffer.from(times.buffer), Buffer.from(rots.buffer)] : [])];
  const bin = Buffer.concat(parts);
  const off = [0, pos.byteLength, pos.byteLength + idx.byteLength + 2, pos.byteLength + idx.byteLength + 2 + times.byteLength];
  const json = { asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: "body", mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }], materials: [{ pbrMetallicRoughness: { baseColorFactor: walk ? [0.3, 0.9, 0.4, 1] : [0.9, 0.6, 0.2, 1] } }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: pos.byteLength }, { buffer: 0, byteOffset: off[1], byteLength: idx.byteLength }, ...(walk ? [{ buffer: 0, byteOffset: off[2], byteLength: times.byteLength }, { buffer: 0, byteOffset: off[3], byteLength: rots.byteLength }] : [])],
    accessors: [{ bufferView: 0, componentType: 5126, count: 5, type: "VEC3", min: [-1, 0, -1], max: [1, 1, 1] }, { bufferView: 1, componentType: 5123, count: idx.length, type: "SCALAR" },
      ...(walk ? [{ bufferView: 2, componentType: 5126, count: 3, type: "SCALAR", min: [0], max: [1] }, { bufferView: 3, componentType: 5126, count: 3, type: "VEC4" }] : [])],
    ...(walk ? { animations: [{ name: "walk", channels: [{ sampler: 0, target: { node: 0, path: "rotation" } }], samplers: [{ input: 2, output: 3, interpolation: "LINEAR" }] }] } : {}) };
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + bin.length, 8);
  const ch = (b, t) => { const h = Buffer.alloc(8); h.writeUInt32LE(b.length, 0); h.writeUInt32LE(t, 4); return Buffer.concat([h, b]); };
  return Buffer.concat([head, ch(j, 0x4e4f534a), ch(bin, 0x004e4942)]);
}
const ITEM = glb(false), WALKER = glb(true);
const NAMES = ["red_lantern", "red_lantern_2", "green_lantern_v1", "green_lantern_v2", "spider", "shark", "mammoth", "crab"];
const LIST = { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: 30, groups: [{ name: "models_glb", models: [
  ...NAMES.map((n, i) => ({ name: n, path: `models_glb/${n}.glb`, ext: "glb", at: Date.now() - i * 60_000, size: 2000 })),
  { name: "old_blend", path: "models_glb/old_blend.blend", ext: "blend", at: Date.now(), size: 2000 },
] }] }] };

/* ---- the Builder ---- */
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const errors = [];
try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
  let modelAsks = 0;
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/projects/model") { modelAsks++; return r.fulfill({ status: 200, contentType: "model/gltf-binary", headers: { "access-control-allow-origin": "*" }, body: /lantern/.test(u.searchParams.get("path") ?? "") ? ITEM : WALKER }); }
    if (u.pathname === "/projects/models") return json(LIST);
    if (u.pathname === "/health") return json({ helper: true, paired: true, commit: "0ldc0mm1t000", doors: [] });
    if (u.pathname === "/lanes") return json({ feed: { decisions: [], merges: [], checks: [], coordinators: [] }, beats: [], now: Date.now() });
    if (method === "POST") return json({ ok: true });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route("**/api/version", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ commit: "1ivec0mm1t99" }) }));
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("hh5")) { sessionStorage.setItem("hh5", "1"); localStorage.removeItem("polio.home.opened"); localStorage.removeItem("polio.home.pruned"); localStorage.removeItem("polio.pockets"); } localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.home.projects", "P2"); } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.append(s); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(30_000);
  const openHome = async () => {
    await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded", timeout: 180_000 });
    await page.waitForSelector("[data-hub-rings]", { timeout: 180_000 });
    await page.waitForSelector("[data-hub-ring-model][data-ring='mod:lanterns']", { timeout: 60_000 }).catch(() => {});
  };
  await openHome();
  const rings = await page.evaluate(() => ({
    marks: [...document.querySelectorAll("[data-hub-rings] [data-hub-project]")].map((e) => e.getAttribute("data-hub-project")),
    lanterns: [...document.querySelectorAll("[data-hub-ring-model][data-ring='mod:lanterns']")].map((e) => e.getAttribute("aria-label")),
    present: document.querySelectorAll("[data-hub-ring-model][data-ring='mod:lanterns'][data-present]").length,
    canvas: document.querySelectorAll("[data-hub-rings] > canvas").length,
    newKey: (() => { const r = document.querySelector("[data-hub-rings] [data-hub-new]")?.getBoundingClientRect(); return r ? Math.round(r.width) : 0; })(),
    rim: document.querySelectorAll("[data-hub-rings] [data-hub-new-rim]").length,
    isNew: [...document.querySelectorAll("[data-hub-rings] [data-hub-project][data-new]")].map((e) => e.getAttribute("data-hub-project")),
  }));
  check("2. one ring per project, Lanterns (the biggest) outermost, one canvas for all", rings.marks.length >= 5 && rings.marks.at(-1) === "mod:lanterns" && rings.marks.includes("ui:builder") && rings.canvas === 1, rings.marks.join(", "));
  check("2a. Lanterns' ring has six models, one per family, the Dark Lantern as its presentation", rings.lanterns.length === 6 && rings.present === 1 && /^Dark Lantern/.test(rings.lanterns[0] ?? "") && new Set(rings.lanterns.map((l) => l.split(" · ")[0].replace(/[\s_-]*(v?\d+)$/, ""))).size === 6, rings.lanterns.join(" | "));
  check("2b. New is a small plain key (no rainbow rim)", rings.newKey > 0 && rings.newKey <= 64 && rings.rim === 0, `${rings.newKey}px wide`);
  check("2c. projects never opened are marked new (the Builder's own pages never are)", rings.isNew.includes("mod:lanterns") && !rings.isNew.includes("ui:builder"), rings.isNew.join(", "));
  await page.waitForFunction(() => Number(document.querySelector("[data-hub-rings]")?.dataset.loaded ?? 0) >= 6, null, { timeout: 90_000 }).catch(() => {});
  const ds = () => page.evaluate(() => ({ ...document.querySelector("[data-hub-rings]")?.dataset }));
  const d0 = await ds();
  await page.waitForTimeout(1200);
  const d1 = await ds();
  check("3. the models are drawn in 3D; the creatures walk with their walk; the Dark Lantern's charge plays as it goes", Number(d1.loaded) >= 6 && Number(d1.walking) >= 3 && d0.charge !== d1.charge && d1.charge !== undefined, JSON.stringify({ loaded: d1.loaded, walking: d1.walking, charge: [d0.charge, d1.charge], asked: modelAsks }));
  const where = () => page.evaluate(() => [...document.querySelectorAll("[data-hub-ring-model][data-ring='mod:lanterns']")].map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
  const a = await where();
  await page.waitForTimeout(1500);
  const b = await where();
  let near = 1e9;
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) near = Math.min(near, Math.hypot(a[i][0] - a[j][0], a[i][1] - a[j][1]));
  const moved = a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]));
  check("3a. they walk round their ring, spread apart", moved.every((m) => m > 0.5) && near > 20, `moved ${moved.map((m) => m.toFixed(1)).join(",")}; nearest pair ${near.toFixed(0)}px`);
  const src = fs.readFileSync(new URL("../src/features/hub/rings/ProjectRings.tsx", import.meta.url), "utf8");
  check("3b. no dots: an empty place draws nothing", !/SphereGeometry/.test(src));

  /* The ring's line: hidden, shows on hover, a press opens the project. */
  const board = await page.locator("[data-hub-rings]").boundingBox();
  const lit = () => page.evaluate(() => document.querySelector("[data-hub-rings]")?.dataset.hoverRing ?? "");
  await page.mouse.move(board.x + 6, board.y + 6);
  await page.waitForTimeout(250);
  const off = await lit();
  const lanternsAt = await page.evaluate(() => { const el = document.querySelector("[data-hub-rings]"); const marks = [...el.querySelectorAll("[data-hub-project]")]; const i = marks.findIndex((m) => m.getAttribute("data-hub-project") === "mod:lanterns"); const best = [0.4, 1.1, 1.9, 2.6, 3.4, 4.1, 5.0, 5.7].map((t) => ({ t, p: el.__point(i, Math.PI + t) })).find(({ p }) => { const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + p.x, r.top + p.y); return hit && !hit.closest("button"); }); return best ? best.p : null; });
  await page.mouse.move(board.x + lanternsAt.x, board.y + lanternsAt.y);
  await page.waitForTimeout(400);
  const on = await lit();
  check("4. a ring's line is hidden until the pointer is on it", off === "" && on === "mod:lanterns", `off "${off}", on "${on}"`);
  const m0 = await page.locator("[data-hub-rings] [data-hub-project='mod:lanterns']").boundingBox();
  await page.mouse.move(board.x + 30, board.y + board.height - 20);
  await page.mouse.down();
  await page.mouse.move(board.x + 230, board.y + board.height - 20, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const m1 = await page.locator("[data-hub-rings] [data-hub-project='mod:lanterns']").boundingBox();
  check("4a. dragging the empty board turns it, as on the chat ring", Math.hypot(m1.x - m0.x, m1.y - m0.y) > 30, `mark moved ${Math.hypot(m1.x - m0.x, m1.y - m0.y).toFixed(0)}px`);
  await page.locator("[data-hub-rings]").dblclick({ position: { x: 20, y: 20 } });
  await page.waitForTimeout(500);
  const p2 = await page.evaluate(() => { const el = document.querySelector("[data-hub-rings]"); const marks = [...el.querySelectorAll("[data-hub-project]")]; const i = marks.findIndex((m) => m.getAttribute("data-hub-project") === "mod:lanterns"); for (const t of [0.4, 1.1, 1.9, 2.6, 3.4, 4.1, 5.0, 5.7]) { const p = el.__point(i, Math.PI + t); const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + p.x, r.top + p.y); if (hit && !hit.closest("button")) return p; } return null; });
  await page.mouse.move(board.x + p2.x, board.y + p2.y);
  await page.waitForTimeout(400);
  await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(800);
  check("4b. a press on the ring's line opens the project", (await page.locator("[data-hub-mod='lanterns']").count()) >= 1 && (await page.locator("[data-hub-rings]").count()) === 0);

  /* Back on Home: Lanterns is no longer new; the Dark Lantern opens the project too. */
  await openHome();
  const isNew2 = await page.evaluate(() => [...document.querySelectorAll("[data-hub-rings] [data-hub-project][data-new]")].map((e) => e.getAttribute("data-hub-project")));
  check("5. once opened, a project is no longer marked new", !isNew2.includes("mod:lanterns"), isNew2.join(", "));
  {
    const dl = await page.locator("[data-hub-ring-model][data-present]").boundingBox();
    await page.mouse.click(dl.x + dl.width / 2, dl.y + dl.height / 2);
    await page.waitForTimeout(800);
    check("5a. a press on the Dark Lantern opens the project, not the model", (await page.locator("[data-hub-mod='lanterns']").count()) >= 1);
  }
  await openHome();

  /* Prune: cut a ring, put it back. */
  const count = async () => (await page.locator("[data-hub-rings] [data-hub-project]").count());
  const before = await count();
  await page.locator("[data-hub-prune-key]").click();
  const site = await page.evaluate(() => [...document.querySelectorAll("[data-hub-rings] [data-hub-project]")].map((e) => e.getAttribute("data-hub-project")).find((id) => !id.startsWith("ui:") && id !== "mod:lanterns") ?? "ui:research");
  await page.locator(`[data-hub-prune='${site}']`).click();
  await page.waitForTimeout(400);
  const cutN = await count(), chip = await page.locator("[data-hub-cut]").getAttribute("data-hub-cut").catch(() => null);
  await page.locator("[data-hub-put-back]").click();
  await page.waitForTimeout(400);
  check("6. Prune cuts a ring off Home, and Put back brings it again", cutN === before - 1 && chip === "1" && (await count()) === before, `${before} → ${cutN} → ${await count()} (${site})`);
  await page.locator("[data-hub-prune-key]").click();

  /* The Helper strip: its key, and folding it into a button J places. */
  const setup = page.locator("[data-helper-update] [data-helper-setup]");
  check("7. the Helper strip has a key: too old for one press, it downloads the update", (await page.locator("[data-helper-update]").getAttribute("data-state")) === "old" && (await setup.count()) === 1 && (await setup.getAttribute("href")) === "/api/helper/installer");
  await page.locator("[data-pocket='helper']").hover();
  await page.locator("[data-pocket-fold='helper']").click();
  await page.waitForTimeout(300);
  const btn = page.locator("[data-pocket-button='helper']");
  const b0 = await btn.boundingBox();
  await page.mouse.move(b0.x + 20, b0.y + 20); await page.mouse.down(); await page.mouse.move(320, 300, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(300);
  const b1 = await btn.boundingBox();
  await page.mouse.click(b1.x + 20, b1.y + 20);
  await page.waitForTimeout(300);
  const panel = await page.locator("[data-pocket-panel='helper']").boundingBox();
  await page.locator("[data-pocket-icon='lamp']").click();
  await openHome();
  const b2 = await page.locator("[data-pocket-button='helper']").boundingBox();
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.pockets") ?? "{}").helper);
  check("8. the Helper strip folds into a button: dragged anywhere, it stays there, opens there, takes the icon J picks",
    (await page.locator("[data-helper-update] [data-helper-setup]").count()) === 0 && Math.abs(b1.x + 20 - 320) < 8 && Math.abs(b1.y + 20 - 300) < 8 && !!panel && Math.abs(panel.x - b1.x) < 60 && Math.abs(panel.y - (b1.y + 46)) < 60 && b2 && Math.abs(b2.x - b1.x) < 2 && kept?.icon === "lamp", JSON.stringify({ b1, panel, b2, kept }));
  await page.mouse.click(b2.x + 20, b2.y + 20);
  await page.locator("[data-pocket-unfold='helper']").click();
  await page.waitForTimeout(300);
  check("8a. Unfold puts the strip back where it was", (await page.locator("[data-helper-update] [data-helper-setup]").count()) === 1 && (await page.locator("[data-pocket-button='helper']").count()) === 0);

  const sizes = [];
  for (const w of [1500, 1100, 820]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(400);
    const bad = overlaps(await panelBoxes(page, HOME_PANELS));
    sizes.push(`${w}:${bad.length ? describe(bad) : "clear"}`);
  }
  check("9. nothing overlaps at the top of Home at any width; the board's Focus bar waits while Home is up", sizes.every((s) => /clear$/.test(s)) && (await page.locator("[data-focus-bar]").count()) === 0, sizes.join(" · "));
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.waitForTimeout(400);
  if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.locator("[data-home-layer]").screenshot({ path: `${process.env.SHOTS}/home-rings.png`, clip: { x: 0, y: 0, width: 1500, height: 720 } }); }

  /* A press on a model opens it in the sandbox with the animation map. */
  const one = page.locator("[data-hub-ring-model][data-ring='mod:lanterns']:not([data-present])").nth(2);
  const box = await one.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(1500);
  const opened = await page.evaluate(() => ({ home: !!document.querySelector("[data-home-layer]"), wide: JSON.parse(localStorage.getItem("polio.sandbox.panels.v1") ?? "{}").wide, map: window.__mapModels?.list().length ?? 0 }));
  check("10. a press on a model leaves Home and opens it with the animation map", !opened.home && opened.wide === "animmap" && opened.map >= 1, JSON.stringify(opened));
  check("11. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
const pass = results.filter(Boolean).length;
console.log(`\n${pass} of ${results.length} pass`);
process.exit(pass === results.length ? 0 : 1);
