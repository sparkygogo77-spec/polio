// 🧠 SMARTMOBS: films six scenes of J's own models thinking: the sandbox's real brains, creatures, animals and land (not the Builder's page, which draws too slowly on a test browser).
//   node --import ../shared/pw-args.mjs tests/smartmobs-film.mjs
//   SHOTS=<dir> TAKES=hunt,herd,croc,band,scraps,hide FPS=8 LIB=<the creatures folder's parent>
// It is for looking; tests/smartmobs.mjs and tests/smartmobs-bodies.mjs check the behaviour.
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const ROOT = fileURLToPath(new URL("..", import.meta.url)), LIB = process.env.LIB ?? "C:/Users/Josh/Documents/LanternLive/";
const SHOTS = process.env.SHOTS ?? "smartmobs-film", FPS = Number(process.env.FPS ?? 8);
const TAKES = (process.env.TAKES ?? "hunt,herd,croc,band,scraps,hide").split(",");
const ts = createRequire(join(ROOT, "package.json"))("typescript");

async function stage() {
  const THREE = await import("three");
  const { Guest } = await import("/src/features/creatures/guest.ts");
  const P = await import("/src/features/creatures/prey.ts");
  const { GenWorld } = await import("/src/features/models/genWorld.ts");
  const S = await import("/src/features/models/stage/smart.ts");
  console.log("modules in");
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(innerWidth, innerHeight); renderer.shadowMap.enabled = true; document.body.append(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#a9cbe6"); scene.fog = new THREE.Fog("#a9cbe6", 60, 130);
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 300);
  scene.add(new THREE.HemisphereLight("#dcecff", "#6b7a66", 1.5));
  const sun = new THREE.DirectionalLight("#fff3dc", 2.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 130 }); scene.add(sun, sun.target);
  const gen = new GenWorld("land", 5); scene.add(gen.group);
  console.log("land in");
  const prey = P.preyFieldOf(scene), ground = (x, z) => gen.groundAt(x, z), w = { ground, water: (x, z) => gen.waterAt(x, z), onMap: (x, z) => gen.onMap(x, z) };
  const st = { scene, host: document.body, renderer, camera, guests: [], senseOver: {}, life: null, zombieMode: null, person: null, world: { base: new THREE.Vector3(), person: null, water: false }, gen, cursor: null, mainIsItem: () => true, wakeFights() {},
    foe(id) { if (id.startsWith("prey:")) return prey.foe(id); const g = st.guests.find((x) => x.id === id); return g ? { id, at: () => g.base.clone(), radius: () => g.radius, hurt: (by, b) => g.hurt(by, b?.part, b), dead: () => g.status.dead, fighter: () => g.fighter, parts: () => g.parts(), dodge: (f) => g.dodge(f) } : null; } };
  const guest = async (path, id, x, z, size, to) => { const g = await Guest.load(id, id, "/lib/creatures/" + path, { floor: true, y: 0 }); scene.add(g.root); if (size) g.setSize(size / g.radius); g.wet = { water: w.water, nearest: (a, b, d) => gen.nearestWater(a, b, d) }; g.foeOf = (i) => st.foe(i); g.others = () => []; g.place(x, z, ground); if (to) g.heading = Math.atan2(to[0] - x, to[1] - z); st.guests.push(g); return g; };
  const animal = (kind, x, z, young = false) => { const m = P.MOBS[kind], p = new P.PreyAnimal(`prey:${kind}:t${prey.list.length}`, kind, null, (Math.max(m.w, m.long) / 2) * (young ? 0.5 : 1), "world", x, ground(x, z), z, young); prey.group.add(p.mesh); prey.list.push(p); return p; };
  const place = (x, z) => { gen.follow(x, z); };
  const step = (dt) => { S.stepSmart.call(st, dt); for (const g of st.guests) { g.step(dt, ground); g.events.length = 0; } prey.step(dt, w, []);
    for (let i = 0; i < st.guests.length; i++) for (let j = i + 1; j < st.guests.length; j++) { const a = st.guests[i], b = st.guests[j], dx = b.base.x - a.base.x, dz = b.base.z - a.base.z, d = Math.hypot(dx, dz) || 1, o = (a.radius + b.radius) * 0.6 - d; if (o > 0) { a.base.x -= (dx / d) * o * 0.5; a.base.z -= (dz / d) * o * 0.5; b.base.x += (dx / d) * o * 0.5; b.base.z += (dz / d) * o * 0.5; } } };
  const need = (id, n) => { step(0.01); S.smartNeeds(st, id, n); };
  const X = -44, Z = -48, CALM = { hunger: 0.02, thirst: 0, tired: 0 };
  const scenes = {
    /* A hungry T-rex hunts a cow: gets behind it, bites, eats. */
    hunt: async () => { place(X, Z); const g = await guest("trex/trex_r1_t1.glb", "T-rex", X - 14, Z, 4, [X, Z]); const c = animal("cow", X + 6, Z + 3); animal("cow", X + 12, Z + 10); need("T-rex", { hunger: 0.9, thirst: 0, tired: 0 }); return { secs: 26, star: () => "T-rex", look: () => [(g.base.x + c.at.x) / 2, (g.base.z + c.at.z) / 2, 17] }; },
    /* Mammoths ring their calf against a T-rex. */
    herd: async () => { place(X, Z); const m = []; for (let i = 0; i < 4; i++) m.push(await guest(`mammoth/mammoth_r1_t${(i % 4) + 1}.glb`, `mammoth ${i}`, X + i * 7 - 10, Z + (i % 2) * 8, 2.6)); const calf = await guest("mammoth/mammoth_r1_t1.glb", "mammoth baby", X + 2, Z + 12, 1.2); for (const g of [...m, calf]) need(g.id, CALM); const t = await guest("trex/trex_r1_t1.glb", "T-rex", X + 4, Z - 36, 4, [X, Z]); need("T-rex", { hunger: 0.7, thirst: 0, tired: 0 }); return { secs: 20, star: () => "mammoth 1", look: () => [calf.base.x, calf.base.z - 4, 25], t }; },
    /* A croc waits in the water; a cow comes to drink. */
    croc: async () => { place(0, 34); const a = gen.nearestWater(0, 30, 1.2), g = await guest("croc/croc_r1_t1.glb", "croc", a[0], a[1], 2.2, [0, 10]); need("croc", { hunger: 0.6, thirst: 0, tired: 0 }); const cow = animal("cow", a[0] - 1, a[1] - 15); animal("cow", a[0] + 6, a[1] - 19); need(cow.id, { hunger: 0, thirst: 0.95, tired: 0 }); return { secs: 26, star: () => "croc", look: () => [(g.base.x + cow.at.x) / 2, (g.base.z + cow.at.z) / 2, 11] }; },
    /* Three lizardmen hunt a pig together. */
    band: async () => { place(X, Z); const l = []; for (const [i, f] of ["lizardman_r2_tG", "lizardman_r3_tD", "lizardman_r4_tH"].entries()) l.push(await guest(`lizardman/${f}.glb`, `lizardman ${i}`, X - 9, Z + i * 4 - 4, 1, [X, Z])); const c = animal("cow", X + 2, Z); for (const g of l) need(g.id, { hunger: 0.8, thirst: 0, tired: 0 }); return { secs: 22, star: () => l[0].id, look: () => [c.at.x, c.at.z, 8] }; },
    /* A T-rex eats; a theropod waits for its scraps. */
    scraps: async () => { place(X, Z); const t = await guest("trex/trex_r1_t1.glb", "T-rex", X - 2, Z, 3.6, [X + 3, Z]), c = animal("cow", X + 3, Z); c.hurt(99); const h = await guest(window.THEROPOD, "theropod", X - 4, Z + 22, 1.6, [X, Z]); need("T-rex", { hunger: 0.75, thirst: 0, tired: 0 }); S.smartNeeds(st, "theropod", { hunger: 0.6, thirst: 0, tired: 0 }); return { secs: 28, star: () => "theropod", look: () => [(h.base.x + c.at.x) / 2, (h.base.z + c.at.z) / 2, 16] }; },
    /* A villager runs from a zombie. */
    hide: async () => { place(X, Z); const v = await guest("bluevillager/bluevillager_farmer.glb", "villager", X, Z, 0.5, [X, Z - 8]), z = await guest(window.ZOMBIE, "zombie", X + 1, Z - 10, 0.5, [X, Z]); S.smartSwitch.call(st, { show: true }); return { secs: 18, star: () => "villager", look: () => [(v.base.x + z.base.x) / 2, (v.base.z + z.base.z) / 2, 9] }; },
  };
  let now = null, eye = null;
  window.film = {
    ready: async (name) => { localStorage.clear(); now = await scenes[name](); if (name !== "hide") S.smartSwitch.call(st, { show: name === "croc" }); return now.secs; },
    frame: (dt) => {
      for (let i = 0; i < 3; i++) step(dt / 3);
      const [x, z, far] = now.look(), y = ground(x, z); eye = eye ? eye.lerp(new THREE.Vector3(x, y, z), 0.15) : new THREE.Vector3(x, y, z);
      gen.follow(eye.x, eye.z);
      camera.position.set(eye.x + far * 0.9, eye.y + far * 0.75, eye.z - far * 0.9); camera.lookAt(eye.x, eye.y + 1, eye.z); camera.updateMatrixWorld();
      sun.position.set(eye.x + 24, 50, eye.z - 18); sun.target.position.copy(eye);
      const m = S.smartState.call(st).mobs.find((q) => q.id === now.star()), b = st.guests.find((g) => g.id === now.star());
      if (b) { const p = b.base.clone().setY(b.base.y + b.radius * 0.6).project(camera); st.cursor = { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight, at: performance.now() }; }
      S.drawSmart.call(st, dt); renderer.render(scene, camera);
      return m ? `${m.act}: ${m.say}` : "gone";
    },
  };
}

const js = (file) => ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, isolatedModules: true }, fileName: file }).outputText.replace(/ with \{ type: "json" \}/g, "");
const map = { imports: { three: "/node_modules/three/build/three.module.js", "three/": "/node_modules/three/", "@/": "/src/", react: "/react", "lucide-react": "/icons", "react/jsx-runtime": "/react", zustand: "/node_modules/zustand/esm/index.mjs", "zustand/": "/node_modules/zustand/esm/" } };
const ICONS = Object.keys(createRequire(join(ROOT, "package.json"))("lucide-react")).filter((k) => /^\w+$/.test(k) && k !== "default").map((k) => `export const ${k} = () => null;`).join("\n");
const REACT = `const module = { exports: {} }, exports = module.exports;\n${readFileSync(join(ROOT, "node_modules/react/cjs/react.development.js"), "utf8")}\nexport default module.exports; export const { ${Object.keys(createRequire(join(ROOT, "package.json"))("react")).filter((k) => /^use|^create|^memo|^forward|^Fragment|^Suspense|^lazy/.test(k)).join(", ")} } = module.exports; export const jsx = createElement, jsxs = createElement;`;
const TYPE = { ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".wasm": "application/wasm" };
const first = (...l) => l.find((p) => existsSync(join(LIB, "creatures", p))) ?? l[0];
const PICKS = { THEROPOD: process.env.THEROPOD ?? first("theropods/theropod_r1_t1.glb", "trex/trex_r1_t1.glb"), ZOMBIE: process.env.ZOMBIE ?? first("zombie/zombie_A.glb", "zombie/zombie_A.baked.glb") };
let asked = 0, lastAsked = ""; if (process.env.TALK) setInterval(() => console.log("asked", asked, lastAsked), 5000).unref();
const server = createServer((q, r) => {
  asked++; lastAsked = q.url;
  const path = decodeURIComponent(new URL(q.url, "http://x").pathname);
  if (path === "/") { r.setHeader("content-type", "text/html"); r.end(`<!doctype html><style>body{margin:0;overflow:hidden}</style><script>globalThis.process={env:{NODE_ENV:"development"}};Object.assign(window,${JSON.stringify(PICKS)})</script><script type="importmap">${JSON.stringify(map)}</script><body><script type="module">(${stage})().catch((e) => { window.failed = e.stack; })</script>`); return; }
  if (path === "/icons" || path === "/react") { r.setHeader("content-type", "text/javascript"); r.end(path === "/icons" ? ICONS : REACT); return; }
  /* The whole viewer hangs on these two; the film needs one word of them. */
  const stub = { "/src/features/models/stage/life": "export const mainNeed = () => 2;", "/src/features/models/viewer": "export class ModelStage {}" }[path.replace(/\.ts$/, "")];
  if (stub) { r.setHeader("content-type", "text/javascript"); r.end(stub); return; }
  const base = path.startsWith("/lib/") ? join(LIB, path.slice(5)) : join(ROOT, path);
  const file = [base, base + ".ts", base + ".tsx", base + ".mjs", base + ".js", join(base, "index.ts"), join(base, "index.tsx")].find((f) => existsSync(f) && statSync(f).isFile());
  if (!file) { r.statusCode = 404; r.end(); return; }
  if (file !== base) { r.statusCode = 302; r.setHeader("location", path + file.slice(base.length).replace(/\\/g, "/")); r.end(); return; }
  if (/\.tsx?$/.test(file)) { r.setHeader("content-type", "text/javascript"); r.end(js(file)); return; }
  if (file.endsWith(".json") && q.headers["sec-fetch-dest"] === "script") { r.setHeader("content-type", "text/javascript"); r.end(`export default ${readFileSync(file, "utf8")}`); return; }
  r.setHeader("content-type", TYPE[extname(file)] ?? "application/octet-stream"); r.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch(), stop = setTimeout(() => { console.log("watchdog"); process.exit(1); }, 3_000_000);
for (const t of TAKES) {
  const page = await browser.newPage({ viewport: { width: 640, height: 380 } });
  page.setDefaultTimeout(300_000);
  page.on("pageerror", (e) => console.log("page error:", (e.stack ?? e.message).slice(0, 600)));
  page.on("console", (m) => { if (m.type() === "error" || process.env.TALK) console.log("page says:", m.text().slice(0, 300)); });
  page.on("response", (r) => { if (r.status() >= 400) console.log(r.status(), r.url()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => window.film || window.failed, null, { polling: 500 });
  const failed = await page.evaluate(() => window.failed);
  if (failed) { console.log("stage failed:", failed); break; }
  const secs = await page.evaluate((n) => window.film.ready(n), t), dir = join(SHOTS, t); mkdirSync(dir, { recursive: true });
  let last = ""; const began = Date.now(), n = Math.round(Number(process.env.SECS ?? secs) * FPS);
  for (let i = 0; i < n; i++) {
    const say = await page.evaluate((d) => window.film.frame(d), 1 / FPS);
    if (say !== last) { last = say; console.log(`${t} ${(i / FPS).toFixed(1)} ${say}`); }
    await page.screenshot({ path: join(dir, `${String(i).padStart(4, "0")}.jpg`), type: "jpeg", quality: 86 });
  }
  console.log(`${t}: ${n} frames, ${((Date.now() - began) / n).toFixed(0)} ms each`);
  await page.close();
}
clearTimeout(stop); await browser.close(); server.close();
