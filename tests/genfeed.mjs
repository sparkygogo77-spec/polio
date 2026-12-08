/**
 * 🎞 GENFEED: a chat asks, the pane shows it, Iterations queues N samples, the sample box wraps the prompt, Run
 * spends (here on a stood-in generator: nothing reaches Replicate), and the results feed in: pictures in a strip,
 * 3D models as turnable, see-through tiles.
 *
 *   node tests/genfeed.mjs                       part 1 only (the rules, no server)
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/genfeed.mjs http://localhost:3664
 * Covers: src/features/agents/gen/*, src/app/api/agents/gen/route.ts (stood in), src/features/agents/AgentsManager.tsx
 */
import { asksOf, costOf, plan, wrap, requestPath, outputsOf, fileKind, allowed } from "../src/features/agents/gen/genCore.ts";

let fails = 0;
const check = (name, ok, detail = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${!ok && detail ? ` (${detail})` : ""}`); if (!ok) fails++; };

console.log("Part 1: the rules");
const asks = asksOf({ asks: [
  { id: "a1", kind: "animation", prompt: "a lantern flickering", models: ["kwaivgi/kling-v2.5-turbo-pro", "minimax/hailuo-02", "black-forest-labs/flux-2-pro"], n: 4 },
  { id: "a2", kind: "picture", prompt: "" },
  { id: "bad id!", kind: "picture", prompt: "x" },
  { id: "a3", kind: "nonsense", prompt: "a fox", n: 99 },
] });
check("odd asks are dropped, good ones kept", asks.map((a) => a.id).join() === "a1,a3", asks.map((a) => a.id).join());
check("a model of the wrong kind is dropped", asks[0].models.length === 2);
check("an unknown kind reads as a picture with the default model, n capped at 8", asks[1].kind === "picture" && asks[1].models[0] === "black-forest-labs/flux-2-pro" && asks[1].n === 8);
check("a file that carries a key is refused whole", asksOf({ asks: [{ id: "k", kind: "picture", prompt: "r8_abcdefghijklmnop" }] }).length === 0);
const p = plan(asks[0], 4, { before: "Lantern style:", after: "Smooth loop." }, (i) => 100 + i);
check("Iterations ×4 plans four samples, each its own seed, spread across the named models", p.length === 4 && new Set(p.map((x) => x.seed)).size === 4 && p.map((x) => x.model.split("/")[0]).join() === "kwaivgi,minimax,kwaivgi,minimax", p.map((x) => x.model).join());
check("the sample box wraps the chat's prompt", p[0].prompt === "Lantern style: a lantern flickering Smooth loop." && wrap({ before: "", after: "" }, " x ") === "x");
check("cost: a 3D sample is its picture plus its mesh", costOf([{ kind: "model", model: "tencent/hunyuan3d-2mv" }]) === 0.23 && costOf(p) > 1);
check("the request file sits where the Helper already serves JSON", requestPath("GENDEMO") === "open/research/genq-gendemo.json");
check("outputs of any shape become addresses; file kinds read from them", outputsOf({ a: ["https://x/1.png"], b: "https://x/2.glb" }).length === 2 && fileKind("https://x/a.mp4?x=1") === "video" && fileKind("https://x/m.glb") === "glb");
check("only listed models may run", allowed("google/veo-3.1-fast") && !allowed("someone/anything"));

/** A 2×2 orange PNG. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGP8z8Dwn4GBgYGJAQoAAB0EAgFBn8UwAAAAAElFTkSuQmCC", "base64");
const BASE = process.argv[2];
if (BASE) await partTwo(BASE);
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);

/** A tiny real GLB: one triangle, no textures. */
function tinyGlb() {
  const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const bin = Buffer.from(pos.buffer);
  const json = Buffer.from(JSON.stringify({
    asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }], materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 0.6, 0.1, 1] }, doubleSided: true }],
    buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: bin.length }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [0, 0, 0], max: [1, 1, 0] }],
  }));
  const pad = (b, c) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, c)]);
  const j = pad(json, 0x20), b = pad(bin, 0);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + b.length, 8);
  const ch = (buf, type) => { const h = Buffer.alloc(8); h.writeUInt32LE(buf.length, 0); h.writeUInt32LE(type, 4); return Buffer.concat([h, buf]); };
  return Buffer.concat([head, ch(j, 0x4e4f534a), ch(b, 0x004e4942)]);
}

async function partTwo(BASE) {
  console.log("Part 2: the pane, on a stood-in generator");
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const HELPER = "http://127.0.0.1:47821";
  const feed = { updated: new Date().toISOString(), decisions: 0, coordinators: [{ id: "c1", name: "Coordinator 73", chats: [
    { id: "gen-chat", name: "Gen demo", code: "GENDEMO", emoji: "🎞", state: "working", sentAt: new Date().toISOString(), lastSeen: new Date().toISOString(), note: "asks for pictures" },
  ] }] };
  const request = { version: 1, lane: "GENDEMO", asks: [
    { id: "pic1", kind: "picture", prompt: "a glowing lantern block", models: ["black-forest-labs/flux-2-pro", "google/nano-banana-pro"], n: 4, at: 1 },
    { id: "mod1", kind: "model", prompt: "a small lantern", n: 1, at: 2 },
  ] };
  const glb = tinyGlb();
  const started = [];
  let toReplicate = 0;
  const browser = await chromium.launch({ args: ["--no-sandbox", ...(process.env.CHROMIUM_ARGS ? process.env.CHROMIUM_ARGS.split(" ") : [])] });
  const errors = [];
  try {
    const origin = new URL(BASE).origin;
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await ctx.route(`${HELPER}/**`, (r) => {
      const u = new URL(r.request().url());
      const cors = { "access-control-allow-origin": origin, vary: "Origin" };
      const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
      if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
      if (u.pathname === "/lanes") return json({ feed, beats: [], now: Date.now() });
      if (u.pathname === "/lanes/file/open/research/genq-gendemo.json") return json(request);
      if (u.pathname.startsWith("/lanes/file/")) return json({}, 404);
      return json({ ok: true });
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed, beats: [], now: Date.now() }) }));
    /* The stood-in generator: the route's own answers, made up; nothing leaves this PC. */
    await ctx.route("**/api/agents/gen", async (r) => {
      const b = JSON.parse(r.request().postData() || "{}");
      const ok = (body) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, ...body }) });
      if (b.start) { const id = `stand${started.length}x${Date.now().toString(36)}`; started.push({ id, ...b.start }); return ok({ id }); }
      if (b.look) { const s = started.find((x) => x.id === b.look); return ok({ status: "succeeded", seconds: 1, outputs: [s?.model === "tencent/hunyuan3d-2mv" ? `https://stand.in/${b.look}.glb` : `https://stand.in/${b.look}.png`] }); }
      return ok({});
    });
    await ctx.route("https://stand.in/**", (r) => r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, contentType: r.request().url().endsWith(".glb") ? "model/gltf-binary" : "image/png", body: r.request().url().endsWith(".glb") ? glb : PNG }));
    await ctx.route("https://api.replicate.com/**", (r) => { toReplicate++; return r.abort(); });
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.removeItem("polio.genfeed"); } catch {} });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
    await page.locator("[data-agents-key]").click();
    const pane = page.locator('[data-gen-feed="GENDEMO"]').first();
    await pane.waitFor({ timeout: 30_000 }).catch(() => {});
    if (!(await pane.count())) { await page.locator('[data-manager-pane="gen-chat"] [data-manager-pane-head]').first().click().catch(() => {}); await pane.waitFor({ timeout: 20_000 }).catch(() => {}); }
    check("the chat's pane shows what it asked for", (await pane.count()) === 1 && (await pane.locator("[data-gen-ask]").count()) === 2);
    check("nothing is queued or spent before J presses", started.length === 0 && !(await pane.locator("[data-gen-run]").count()));

    /* The sample box: J's words round the chat's prompt. */
    await pane.locator('[data-gen-box-open="pic1"]').click();
    await pane.locator("[data-gen-box-before]").fill("Lantern Ring style:");
    check("the box shows the chat's prompt highlighted between his words", ((await pane.locator("[data-gen-box-prompt]").textContent()) ?? "") === "a glowing lantern block");

    await pane.locator('[data-gen-iterations="pic1"]').click();
    check("Iterations ×4 queues four samples", (await pane.locator('[data-gen-state="queued"]').count()) === 4);
    const runText = (await pane.locator("[data-gen-run]").textContent()) ?? "";
    check("Run says how many and about what it costs", /Run 4 · about 36¢/.test(runText), runText);
    await pane.locator("[data-gen-run]").click();
    await page.waitForFunction(() => document.querySelectorAll('[data-gen-feed="GENDEMO"] [data-gen-state="done"]').length >= 4, null, { timeout: 60_000 }).catch(() => {});
    /* The file comes out of IndexedDB a moment after the sample is done: wait for the pictures themselves. */
    await page.waitForFunction(() => document.querySelectorAll('[data-gen-feed="GENDEMO"] [data-gen-state="done"][data-gen-file="image"] img').length >= 4, null, { timeout: 20_000 }).catch(() => {});
    const done = await pane.locator('[data-gen-state="done"][data-gen-file="image"] img').count();
    check("the four pictures feed into the pane", done === 4, String(done));
    check("each sample was sent wrapped, with its own seed, across both models",
      started.length === 4 && started.every((s) => s.input.prompt === "Lantern Ring style: a glowing lantern block") && new Set(started.map((s) => s.model)).size === 2, JSON.stringify(started.map((s) => [s.model, s.input.prompt])).slice(0, 300));

    /* A 3D model: picture first, then the mesh, shown as a see-through tile that turns. */
    for (let i = 0; i < 3; i++) await pane.locator("[data-gen-n]").first().click(); /* 4 → 6 → 8 → 1 */
    await pane.locator('[data-gen-iterations="mod1"]').click();
    await pane.locator("[data-gen-run]").click();
    const tile = pane.locator('[data-gen-model][data-gen-model-state="ready"]');
    await tile.first().waitFor({ timeout: 60_000 }).catch(() => {});
    check("a 3D sample runs a picture then the mesh model", started.slice(4).map((s) => s.model).join() === "black-forest-labs/flux-2-pro,tencent/hunyuan3d-2mv", started.slice(4).map((s) => s.model).join());
    check("the model lands in the floating grid", (await tile.count()) === 1);
    const px = await tile.first().evaluate(async (el) => {
      const c = el.querySelector("canvas"); if (!c) return null;
      await new Promise((r) => setTimeout(r, 600));
      const g = document.createElement("canvas"); g.width = c.width; g.height = c.height; const x = g.getContext("2d"); x.drawImage(c, 0, 0);
      const d = x.getImageData(0, 0, g.width, g.height).data; let solid = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) solid++;
      return { corner: d[3], solid, all: d.length / 4 };
    });
    check("its background is see-through and the model is drawn", !!px && px.corner === 0 && px.solid > 20 && px.solid < px.all, JSON.stringify(px));
    const before = await tile.first().evaluate((el) => el.querySelector("canvas").toDataURL());
    const box = await tile.first().boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 5 }); await page.mouse.up();
    await page.waitForTimeout(300);
    check("dragging turns it", before !== (await tile.first().evaluate((el) => el.querySelector("canvas").toDataURL())));
    check("the browser never called Replicate itself (the key stays in the Builder's route)", toReplicate === 0);
    check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 300));
    if (process.env.SHOT) await pane.screenshot({ path: process.env.SHOT });
  } finally { await browser.close(); }
}
