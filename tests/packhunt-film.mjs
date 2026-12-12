// 🐺 PACKHUNT: films the wolf pack on J's mammoth: the sandbox's own creature, wolf and fight code on a plain block field.
//   node --import ../shared/pw-args.mjs tests/packhunt-film.mjs
//   SHOTS=<dir> TAKES=again:3,once:2,behind:5,rush:1,boulder,swipe SECONDS_EACH=18 LIB=<the creatures folder's parent>
// (The Builder's whole world draws about a frame a minute on a PC whose test browser has no graphics card; this takes
//  under a second a frame. It is for looking; tests/packhunt.mjs checks the rules, tests/packhunt-live.mjs the Builder.)
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { chromium } from "playwright-core";

const ROOT = process.cwd(), LIB = process.env.LIB ?? "C:/Users/Josh/Documents/LanternLive/", PORT = Number(process.env.PORT ?? 0) /* any free one */;
const SHOTS = process.env.SHOTS ?? "packhunt-film", SECS = Number(process.env.SECONDS_EACH ?? 18);
const TAKES = (process.env.TAKES ?? "again:1,once:1,behind:1,rush:1,boulder").split(",");
const ts = createRequire(join(ROOT, "package.json"))("typescript");

/** The page's own script: a sandbox small enough to film. */
async function stage() {
  const THREE = await import("three");
  const { Guest } = await import("/src/features/creatures/guest.ts");
  const { preyFieldOf, skin } = await import("/src/features/creatures/prey.ts");
  const { makeFighter } = await import("/src/features/creatures/fight.ts");
  const { rigOf, shapeOf } = await import("/src/features/creatures/sensesBody.ts");
  const { sensesOf } = await import("/src/features/creatures/senses.ts");
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(innerWidth, innerHeight); renderer.shadowMap.enabled = true; document.body.append(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#a9cbe6"); scene.fog = new THREE.Fog("#a9cbe6", 45, 95);
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 200);
  scene.add(new THREE.HemisphereLight("#dcecff", "#6b7a66", 1.6));
  const sun = new THREE.DirectionalLight("#fff3dc", 2.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, far: 90 }); scene.add(sun, sun.target);
  /* Snowy ground in whole blocks, low steps, a few spruces well out of the way. */
  const high = (x, z) => { x = Math.floor(x); z = Math.floor(z); return Math.hypot(x, z) < 20 ? 0 : Math.max(0, Math.round(Math.sin(x * 0.11 + 1) + Math.cos(z * 0.13))); };
  const N = 110, snow = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), skin("#eef3f6", "#dde6ec", 0.3), N * N), m4 = new THREE.Matrix4(); let k = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = i - N / 2, z = j - N / 2; snow.setMatrixAt(k++, m4.makeTranslation(x + 0.5, high(x, z) - 0.5, z + 0.5)); }
  snow.receiveShadow = true; scene.add(snow);
  const box = (m, w, h, d, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; scene.add(b); };
  for (let a = 0.3; a < 6.2; a += 0.45) { const d = 27 + (Math.round(a * 37) % 14), x = Math.round(Math.sin(a) * d) + 0.5, z = Math.round(Math.cos(a) * d) + 0.5, y = high(x, z); box(skin("#4a3626", "#3b2a1d", 0.4), 1, 7, 1, x, y + 3.5, z); for (const [w, h] of [[5, 2.5], [3, 3.5], [5, 4.5], [3, 5.5], [1, 7.5], [3, 6.5]]) box(skin("#34523a", "#e6eef2", 0.25), w, 1, w, x, y + h, z); }
  const ground = (x, z) => high(x, z), world = { ground, water: () => null, onMap: () => true };
  const g = await Guest.load("mam", "mammoth_r2_t1", "/lib/creatures/mammoth/mammoth_r2_t1.glb", { floor: true, y: 0 });
  scene.add(g.root); g.place(0, 0, ground);
  const field = preyFieldOf(scene);
  /* As `senses.ts` shapeNow and viewer.ts `shaped`: its striking part and body off its bones. */
  const rig = rigOf(g.root, (o) => g.props?.includes(o));
  const shaped = (f) => { const s = sensesOf(`${g.name} ${g.url}`, g.radius), sh = shapeOf(rig, g.root, g.base, g.heading, 0, s.axis, g.radius); f.tip = sh.tip; f.reach = s.reach; f.body = sh.body; f.tipY = sh.tipY; f.caps = sh.caps.length ? sh.caps : undefined; f.gy = g.base.y - (f.y ?? 0); return f; };
  const me = { id: "mam", at: () => g.base.clone(), radius: () => g.radius, hurt: (by, blow) => g.hurt(by, blow?.part, blow), dead: () => g.status.dead, parts: () => ["body"], dodge: (from) => g.dodge(from),
    fighter: () => shaped(g.fighter ?? { ...makeFighter({ id: "mam", name: g.name, x: g.base.x, z: g.base.z, heading: g.heading, r: g.radius, walk: 0, hp: g.status.hp, maxHp: g.status.maxHp }, () => 0.5), phase: g.status.dead ? "dead" : "circle" }) };
  g.foeOf = (id) => field.foe(id); g.others = () => [];
  const quarry = [{ id: "mam", name: "mammoth", busy: false, foe: () => me, turnOn: (w) => { const f = field.foe(w); if (f && (!g.foe || g.foe.id.startsWith("prey:wolf"))) g.go("fight", f); } }];
  let eye = null;
  window.film = {
    ready: (style, seed) => { if (style === "boulder" || style === "swipe") { g.hold(style === "boulder" ? "mammoth_swat_boulder" : "mammoth_swipe_wolf"); return "rock"; } field.seed = seed * 7919 + 1; return field.wolves.send(quarry[0], world, style) ? "sent" : "no room"; },
    frame: (style, dt, draw = true) => {
      for (let i = 0; i < 2; i++) {
        const h = dt / 2;
        for (const e of style === "boulder" || style === "swipe" ? [] : field.hunt(h, quarry, world)) void e;
        if (g.fighter) shaped(g.fighter);
        g.step(h, ground); g.events.length = 0; field.step(h, world, []);
      }
      g.root.updateMatrixWorld(true);
      if (draw) {
      const p = g.base; eye = eye ? eye.lerp(p, 0.12) : p.clone();
      const R = Math.max(13, g.radius * 3.6); const turn = style === "boulder" || style === "swipe" ? -1 : 1; camera.position.set(eye.x + R * 0.85, eye.y + R * 0.48, eye.z + R * 0.75 * turn); camera.lookAt(eye.x, eye.y + g.radius * 0.35, eye.z);
      sun.position.set(eye.x + 14, 34, eye.z + 18); sun.target.position.copy(eye); renderer.render(scene, camera);
      }
      const s = field.wolves.state()[0];
      return { mood: s?.mood, notes: s?.notes, wolves: s?.wolves.map((w) => `${w.role}/${w.phase}`), hp: g.status.hp, r: g.radius, clip: g.baseName, why: g.why };
    },
  };
}

const js = (file) => ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, isolatedModules: true }, fileName: file }).outputText;
/* Bare names → node_modules, "@/x" → src/x: an import map; a path with no ending finds its file, as the bundler does. */
const map = { imports: { three: "/node_modules/three/build/three.module.js", "three/": "/node_modules/three/", "@/": "/src/", react: "/react", "lucide-react": "/icons", "react/jsx-runtime": "/react", zustand: "/node_modules/zustand/esm/index.mjs", "zustand/": "/node_modules/zustand/esm/" } };
const ICONS = Object.keys(createRequire(join(ROOT, "package.json"))("lucide-react")).filter((k) => /^\w+$/.test(k) && k !== "default").map((k) => `export const ${k} = () => null;`).join("\n");
/** React comes in with the tuning store; nothing here draws with it. */
const REACT = `const module = { exports: {} }, exports = module.exports;\n${readFileSync(join(ROOT, "node_modules/react/cjs/react.development.js"), "utf8")}\nexport default module.exports; export const { ${Object.keys(createRequire(join(ROOT, "package.json"))("react")).filter((k) => /^use|^create|^memo|^forward|^Fragment|^Suspense|^lazy/.test(k)).join(", ")} } = module.exports; export const jsx = createElement, jsxs = createElement;`;
const TYPE = { ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".wasm": "application/wasm" };
const server = createServer((q, r) => {
  const path = decodeURIComponent(new URL(q.url, "http://x").pathname);
  if (path === "/") { r.setHeader("content-type", "text/html"); r.end(`<!doctype html><style>body{margin:0;overflow:hidden}</style><script>globalThis.process={env:{NODE_ENV:"development"}}</script><script type="importmap">${JSON.stringify(map)}</script><body><script type="module">(${stage})().catch((e) => { window.failed = e.stack; })</script>`); return; }
  if (path === "/icons") { r.setHeader("content-type", "text/javascript"); r.end(ICONS); return; }
  if (path === "/react") { r.setHeader("content-type", "text/javascript"); r.end(REACT); return; }
  const base = path.startsWith("/lib/") ? join(LIB, path.slice(5)) : join(ROOT, path);
  const file = [base, base + ".ts", base + ".tsx", base + ".mjs", base + ".js", join(base, "index.ts"), join(base, "index.tsx")].find((f) => existsSync(f) && statSync(f).isFile());
  if (!file) { r.statusCode = 404; r.end(); return; }
  /* Sent on to its real name, so what it imports is found from there (and a file is one module, however it is asked for). */
  if (file !== base) { r.statusCode = 302; r.setHeader("location", path + file.slice(base.length).replace(/\\/g, "/")); r.end(); return; }
  if (/\.tsx?$/.test(file)) { r.setHeader("content-type", "text/javascript"); r.end(js(file)); return; }
  if (file.endsWith(".json") && q.headers["sec-fetch-dest"] === "script") { r.setHeader("content-type", "text/javascript"); r.end(`export default ${readFileSync(file, "utf8")}`); return; }
  r.setHeader("content-type", TYPE[extname(file)] ?? "application/octet-stream"); r.end(readFileSync(file));
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch();
const stop = setTimeout(() => { console.log("watchdog"); process.exit(1); }, 2_700_000);
for (const t of TAKES) {
  /* SCAN=1: no pictures: how the hunt of this seed goes, in a line. */
  const [style, seed = "1"] = t.split(":"), page = await browser.newPage({ viewport: { width: 560, height: 340 } });
  page.setDefaultTimeout(240_000);
  page.on("pageerror", (e) => console.log("page error:", (e.stack ?? e.message).slice(0, 600)));
  page.on("response", (r) => { if (r.status() >= 400) console.log(r.status(), r.url()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => window.film || window.failed);
  const failed = await page.evaluate(() => window.failed);
  if (failed) { console.log("stage failed:", failed); break; }
  console.log(t, await page.evaluate(([s, n]) => window.film.ready(s, n), [style, Number(seed)]));
  const dir = join(SHOTS, style); mkdirSync(dir, { recursive: true });
  let last = null; const began = Date.now(), n = Math.round((style === "boulder" || style === "swipe" ? 7 : SECS) * 12);
  for (let i = 0; i < n; i++) {
    const now = await page.evaluate(([s, d]) => window.film.frame(s, 1 / 12, d), [style, !process.env.SCAN]);
    if (now.notes) last = now;
    if (!process.env.SCAN) await page.screenshot({ path: join(dir, `${String(i).padStart(4, "0")}.jpg`), type: "jpeg", quality: 88 });
    if (i % 24 === 0 && !process.env.SCAN) console.log(i, now.mood, now.hp, now.clip, now.why, (now.wolves ?? []).join(" "));
    if (last && !now.notes) break;
  }
  console.log(`${t}: ${((Date.now() - began) / n).toFixed(0)} ms a frame · radius ${last?.r} · ${(last?.notes ?? []).map((x) => `${x.t}:${x.id.split(":").pop()}:${x.what}`).join(" ")}`);
  writeFileSync(join(dir, "notes.json"), JSON.stringify(last, null, 1));
  await page.close();
}
clearTimeout(stop); await browser.close(); server.close();
