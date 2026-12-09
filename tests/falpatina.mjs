/**
 * 🧱 FALPATINA: fal's PATINA tiling materials in GENFEED. A chat asks for a material, J queues and runs it in the
 * chat's pane, the Builder's route runs it on fal's queue with the fal key from Keys, and the five maps land in the
 * pane: small squares, the base colour tiled 3×3, a download each. Nothing here reaches the real fal.
 *
 *   node tests/falpatina.mjs                       parts 1 and 2 (the rules; the real route on a stand-in fal)
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/falpatina.mjs http://localhost:3692
 * Covers: src/features/agents/gen/fal*.ts, genCore.ts, genStore.ts, GenFeed.tsx, src/app/api/agents/gen/route.ts
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { asksOf, costOf, allowed, modelOf, defaultModel, GEN_MODELS } from "../src/features/agents/gen/genCore.ts";
import { MAPS, mapsOf, mapFileName, isFal, falApp, FAL_MODELS } from "../src/features/agents/gen/falModels.ts";
import { falStart, falLook, falStop } from "../src/features/agents/gen/falQueue.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let fails = 0;
const check = (name, ok, detail = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${!ok && detail ? ` (${detail})` : ""}`); if (!ok) fails++; };

console.log("Part 1: the rules");
const PATINA = "fal-ai/patina/material";
check("PATINA is on the list, once, as the material default", GEN_MODELS.filter((m) => m.slug === PATINA).length === 1 && defaultModel("material").slug === PATINA && allowed(PATINA) && FAL_MODELS.length >= 1);
const a = asksOf({ asks: [{ id: "m1", kind: "material", prompt: "mossy cobblestone", models: [PATINA, "black-forest-labs/flux-2-pro"], n: 2 }] });
check("a material ask is read, a picture model on it is dropped", a.length === 1 && a[0].kind === "material" && a[0].models.join() === PATINA && a[0].n === 2, JSON.stringify(a));
check("a material costs about 8¢", costOf([{ kind: "material", model: PATINA }]) === 0.08);
const inp = modelOf(PATINA).input("mossy cobblestone", 7);
check("PATINA's input asks for all five maps, tiling both ways, as png, with the seed", inp.prompt === "mossy cobblestone" && inp.seed === 7 && inp.maps.join() === MAPS.join() && inp.tiling_mode === "both" && inp.output_format === "png", JSON.stringify(inp));
check("fal models are told apart; the queue app drops the sub-path", isFal(PATINA) && !isFal("black-forest-labs/flux-2-pro") && falApp(PATINA) === "fal-ai/patina");
const m = mapsOf({ images: [{ url: "https://f.test/base.png" }, ...["normal", "roughness", "metalness", "height"].map((k) => ({ url: `https://f.test/${k}.png`, map_type: k })), { url: "javascript:x", map_type: "height" }] });
check("maps read by map_type; the untyped one is the base colour; odd addresses dropped", Object.keys(m).sort().join() === [...MAPS].sort().join() && m.basecolor === "https://f.test/base.png" && m.height === "https://f.test/height.png", JSON.stringify(m));
check("downloads are named <name>_<map>.png", mapFileName("Mossy cobblestone, wet!", "basecolor") === "mossy_cobblestone_wet_basecolor.png" && mapFileName("!!", "normal") === "material_normal.png");

/* A stand-in fal: answers the queue and the file host; anything else (the real fal included) is counted and refused. */
const REQ = "0b7c2a1e-5f3d-4c2b-9a8e-1234567890ab";
const KEY = "STANDIN_FAL_KEY_aaaaaaaaaaaaaaaa";
let polls = 0;
const calls = [];
const standIn = (real) => async (url, init = {}) => {
  const u = new URL(String(url));
  const h = new Headers(init.headers);
  calls.push({ host: u.host, path: u.pathname, method: init.method ?? "GET", auth: h.get("authorization"), body: init.body });
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  if (u.host === "queue.fal.run" || u.host === "fal.standin") {
    if (u.host === "queue.fal.run" && !real) return json(599, { detail: "the real fal: never" });
    if (init.method === "POST" && u.pathname === `/${PATINA}`) return json(200, { request_id: REQ, status_url: "x", response_url: "y" });
    if (u.pathname === `/fal-ai/patina/requests/${REQ}/status`) return json(200, { status: ++polls < 2 ? "IN_QUEUE" : "COMPLETED" });
    if (u.pathname === `/fal-ai/patina/requests/${REQ}`) return json(200, { images: [{ url: "https://files.standin/base.png" }, ...["normal", "roughness", "metalness", "height"].map((k) => ({ url: `https://files.standin/${k}.png`, map_type: k }))], seed: 7, prompt: "mossy cobblestone", timings: { inference: 3.2 } });
    if (init.method === "PUT" && u.pathname.endsWith("/cancel")) return json(200, { status: "CANCELLATION_REQUESTED" });
  }
  return json(404, { detail: "unknown" });
};
const realFal = () => calls.filter((c) => c.host === "queue.fal.run" || c.host.endsWith("fal.media") || c.host === "fal.run").length;

const o = { fetch: standIn(false), base: "https://fal.standin" };
const s = await falStart(KEY, PATINA, inp, o);
check("start: posts the input to the model on the queue with `Key <key>`", s.id === REQ && calls[0].method === "POST" && calls[0].path === `/${PATINA}` && calls[0].auth === `Key ${KEY}` && JSON.parse(calls[0].body).prompt === "mossy cobblestone", JSON.stringify(calls[0]));
const l1 = await falLook(KEY, PATINA, REQ, o);
check("look: in the queue reads as starting", l1.status === "starting" && !l1.outputs.length);
const l2 = await falLook(KEY, PATINA, REQ, o);
check("look: completed fetches the result and hands back the five maps", l2.status === "succeeded" && Object.keys(l2.maps).length === 5 && l2.outputs.length === 5 && l2.seconds === 3.2, JSON.stringify(l2));
await falStop(KEY, PATINA, REQ, o);
check("stop: cancels on the app's queue", calls.at(-1).method === "PUT" && calls.at(-1).path === `/fal-ai/patina/requests/${REQ}/cancel`);
const bad = await falStart(KEY, PATINA, inp, { fetch: async () => new Response(JSON.stringify({ detail: [{ msg: "prompt is required" }] }), { status: 422 }) });
check("part 1 never reached the real fal", realFal() === 0, String(realFal()));
check("a refusal comes back as fal's own words", "error" in bad && bad.error === "prompt is required", JSON.stringify(bad));

console.log("Part 2: the Builder's route on a stand-in fal");
{
  const { createJiti } = await import("jiti");
  const jiti = createJiti(import.meta.url, { alias: { "@site": join(ROOT, "site.config.ts"), "@": join(ROOT, "src") } });
  const route = await jiti.import(join(ROOT, "src/app/api/agents/gen/route.ts"));
  const realFetch = globalThis.fetch;
  calls.length = 0; polls = 0;
  globalThis.fetch = standIn(true); /* the route's base is the real queue: the stand-in answers in its place */
  try {
    const post = async (body, headers = { "x-fal-key": KEY }) => (await route.POST(new Request("http://polio.test/api/agents/gen", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }))).json();
    const none = await post({ start: { model: PATINA, input: inp } }, { "x-replicate-key": "r8_standinstandinstandin" });
    check("no fal key: the route says so (a Replicate key is not used for fal)", none.ok === false && none.reason === "no-key" && /fal/.test(none.message) && calls.length === 0, JSON.stringify(none));
    const st = await post({ start: { model: PATINA, input: inp } });
    check("start runs on fal's queue with the fal key", st.ok && st.id === REQ && calls[0]?.host === "queue.fal.run" && calls[0]?.auth === `Key ${KEY}`, JSON.stringify(st));
    await post({ look: REQ, model: PATINA });
    const lk = await post({ look: REQ, model: PATINA });
    check("look answers succeeded with the maps by name", lk.ok && lk.status === "succeeded" && lk.maps?.basecolor === "https://files.standin/base.png" && Object.keys(lk.maps).length === 5, JSON.stringify(lk).slice(0, 300));
    const odd = await post({ start: { model: "fal-ai/someone-else", input: {} } });
    check("a fal model not on the list is refused", odd.ok === false && odd.reason === "model");
    check("the route's fal calls were all answered by the stand-in (none left this PC)", calls.length >= 4 && calls.every((c) => c.host === "queue.fal.run"));
    check("the key is never echoed", !JSON.stringify([none, st, lk, odd]).includes(KEY));
  } finally { globalThis.fetch = realFetch; }
}

/** A 2×2 PNG, its colour by map so each square differs. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGP8z8Dwn4GBgYGJAQoAAB0EAgFBn8UwAAAAAElFTkSuQmCC", "base64");
const BASE = process.argv[2];
if (BASE) await partThree(BASE);
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);

async function partThree(BASE) {
  console.log("Part 3: the pane, on a stood-in generator");
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const { panelBoxes, overlaps } = await import("./lib/no-overlap.mjs");
  const HELPER = "http://127.0.0.1:47821";
  const feed = { updated: new Date().toISOString(), decisions: 0, coordinators: [{ id: "c1", name: "Coordinator 75", chats: [
    { id: "mat-chat", name: "Material demo", code: "MATDEMO", emoji: "🧱", state: "working", sentAt: new Date().toISOString(), lastSeen: new Date().toISOString(), note: "asks for materials" },
  ] }] };
  const request = { version: 1, lane: "MATDEMO", asks: [{ id: "mat1", kind: "material", prompt: "mossy cobblestone", n: 2, at: 1 }] };
  const started = [];
  let toFal = 0;
  const browser = await chromium.launch({ args: ["--no-sandbox", ...(process.env.CHROMIUM_ARGS ? process.env.CHROMIUM_ARGS.split(" ") : [])] });
  const errors = [];
  try {
    const origin = new URL(BASE).origin;
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", acceptDownloads: true });
    await ctx.route(`${HELPER}/**`, (r) => {
      const u = new URL(r.request().url());
      const cors = { "access-control-allow-origin": origin, vary: "Origin" };
      const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
      if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
      if (u.pathname === "/lanes") return json({ feed, beats: [], now: Date.now() });
      if (u.pathname === "/lanes/file/open/research/genq-matdemo.json") return json(request);
      if (u.pathname.startsWith("/lanes/file/")) return json({}, 404);
      return json({ ok: true });
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed, beats: [], now: Date.now() }) }));
    /* The stood-in route: its own answers, made up, in the shape the real one gives for fal. */
    await ctx.route("**/api/agents/gen", async (r) => {
      const b = JSON.parse(r.request().postData() || "{}");
      const ok = (body) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, ...body }) });
      if (b.start) { const id = `0b7c2a1e-5f3d-4c2b-9a8e-${String(started.length).padStart(12, "0")}`; started.push({ id, ...b.start, model: b.model }); return ok({ id }); }
      if (b.look) { const maps = Object.fromEntries(MAPS.map((k) => [k, `https://v3.fal.media/files/standin/${b.look}_${k}.png`])); return ok({ status: "succeeded", seconds: 1, outputs: Object.values(maps), maps }); }
      return ok({});
    });
    /* fal's file host stood in (the pane fetches the maps itself); its queue must never be called from the page. */
    await ctx.route("https://v3.fal.media/**", (r) => r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, contentType: "image/png", body: PNG }));
    await ctx.route(/https:\/\/(queue\.)?fal\.run\/.*/, (r) => { toFal++; return r.abort(); });
    await ctx.route("https://api.replicate.com/**", (r) => r.abort());
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.removeItem("polio.genfeed"); } catch {} });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
    await page.locator("[data-agents-key]").click();
    const pane = page.locator('[data-gen-feed="MATDEMO"]').first();
    await pane.waitFor({ timeout: 30_000 }).catch(() => {});
    if (!(await pane.count())) { await page.locator('[data-manager-pane="mat-chat"] [data-manager-pane-head]').first().click().catch(() => {}); await pane.waitFor({ timeout: 20_000 }).catch(() => {}); }
    check("the chat's pane shows its material ask", (await pane.count()) === 1 && /material/.test((await pane.locator('[data-gen-ask="mat1"]').textContent()) ?? ""));
    for (let i = 0; i < 4; i++) await pane.locator("[data-gen-n]").click(); /* 4 → 6 → 8 → 1 → 2 */
    await pane.locator('[data-gen-iterations="mat1"]').click();
    const runText = (await pane.locator("[data-gen-run]").textContent()) ?? "";
    check("Run says two materials, about 16¢", /Run 2 · about 16¢/.test(runText), runText);
    await pane.locator("[data-gen-run]").click();
    await page.waitForFunction(() => document.querySelectorAll('[data-gen-feed="MATDEMO"] [data-gen-material] [data-gen-map] img').length >= 10, null, { timeout: 60_000 }).catch(() => {});
    const cards = pane.locator("[data-gen-material]");
    check("two material cards land in the pane", (await cards.count()) === 2, String(await cards.count()));
    check("each card has the five maps as small squares", (await cards.first().locator("[data-gen-map] img").count()) === 5 && (await cards.nth(1).locator("[data-gen-map] img").count()) === 5);
    const tile = await cards.first().locator("[data-gen-tile]").evaluate((el) => { const c = getComputedStyle(el); return { img: c.backgroundImage, size: c.backgroundSize, rep: c.backgroundRepeat, w: el.getBoundingClientRect().width }; });
    check("the base colour is tiled 3×3", /^url\("blob:/.test(tile.img) && /33\.33/.test(tile.size) && /repeat/.test(tile.rep) && tile.w > 60, JSON.stringify(tile));
    const names = await cards.first().locator("[data-gen-map]").evaluateAll((els) => els.map((e) => e.getAttribute("download")));
    check("each map downloads as <name>_<map>.png", names.join() === MAPS.map((k) => `mossy_cobblestone_${k}.png`).join(), names.join());
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 10_000 }), cards.first().locator('[data-gen-map="normal"]').click()]);
    check("pressing a map downloads it under that name", dl.suggestedFilename() === "mossy_cobblestone_normal.png", dl.suggestedFilename());
    check("each sample ran PATINA with its own seed, all five maps asked for", started.length === 2 && started.every((s) => s.model === PATINA && s.input.maps?.length === 5) && started[0].input.seed !== started[1].input.seed, JSON.stringify(started).slice(0, 200));
    const boxes = await panelBoxes(page, [["tile", '[data-gen-material] [data-gen-tile]'], ["map", '[data-gen-material] [data-gen-map]'], ["caption", "[data-gen-material] figcaption"], ["ask", "[data-gen-ask]"]]);
    const hits = overlaps(boxes);
    check("nothing in the material cards overlaps", hits.length === 0, JSON.stringify(hits).slice(0, 300));
    check("the page never called fal itself (the key stays in the Builder's route)", toFal === 0);
    check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 300));
    if (process.env.SHOT) await pane.screenshot({ path: process.env.SHOT });
  } finally { await browser.close(); }
}
