/**
 * A PICTURE THAT ARRIVES LATE GOES WHERE IT WAS ASKED FOR, OR NOWHERE.
 *
 *   · a picture dropped on a part lands on that part even when another part is selected, or the plate is closed, while
 *     it is read; an older slow one never replaces a newer one; a removed part gets nothing;
 *   · askImage waits out a request that takes longer than the route's 55 s drawing clock (the finished picture still has
 *     to be collected), still ends a stalled one, and cancels what is drawing when the caller leaves;
 *   · the picture editor's `editing()` number changes when it closes, and PastePic's ask() compares it.
 *
 * The real files are transpiled and run in jsdom with their neighbours stood in for.
 *
 *   node tests/studio-late-pictures.mjs
 *
 * Covers: src/features/studio/PartPictureField.tsx, src/features/studio/pictures/askImage.ts, src/features/studio/pastepic/store.ts, src/features/studio/pastepic/PastePic.tsx
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { JSDOM } from "jsdom";
import ts from "typescript";

const require = createRequire(import.meta.url);
const dom = new JSDOM("<div id=r></div>", { url: "http://localhost/" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
const React = require("react"), { createRoot } = require("react-dom/client");

let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${ok || !detail ? "" : ` — ${detail}`}`); };
const read = (file) => readFileSync(new URL(`../src/features/studio/${file}`, import.meta.url), "utf8");
function load(file, fakes = {}) {
  const js = ts.transpileModule(read(file), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  const mod = { exports: {} };
  new Function("require", "module", "exports", js)((id) => fakes[id] ?? require(id), mod, mod.exports);
  return mod.exports;
}
const tick = () => React.act(async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); });

/* ------------------------------------------------------------ a part's picture */
{
  let nodes, reads, sounds;
  const useStudio = { getState: () => ({ nodes, updateNode: (id, patch) => { nodes = nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)); } }) };
  const icon = () => null;
  const { PartPictureField } = load("PartPictureField.tsx", {
    "lucide-react": { ImagePlus: icon, X: icon },
    "@/core/audio/engine": { play: (s) => sounds.push(s) },
    "@/core/ui/input": { Input: icon },
    "./pictureDrop": { hasPicture: () => true, readDrop: (d) => d, pictureFrom: () => new Promise((ok) => reads.push(ok)) },
    "./pictures": { put: async (blob) => ({ id: blob }), usePicture: () => ({ src: null }) },
    "./partPicture": { hookOf: () => "hook", trimBox: () => null },
    "./RingConsole": { SCREEN: {} },
    "./board/store": { useStudio },
  });
  let root;
  const show = (id) => React.act(async () => root.render(id ? React.createElement(PartPictureField, { node: nodes.find((n) => n.id === id), field: "" }) : null));
  const fresh = async () => { nodes = [{ id: "A", lookPicture: { picture: { id: "old" }, crop: null, note: "keep me" } }, { id: "B" }]; reads = []; sounds = []; root = createRoot(document.getElementById("r")); await show("A"); };
  const drop = () => React.act(async () => { const e = new dom.window.Event("drop", { bubbles: true, cancelable: true }); e.dataTransfer = {}; document.querySelector("[data-part-picture]").dispatchEvent(e); });
  const arrive = async (i, id) => { reads[i]({ ok: true, blob: id, name: "Picture" }); await tick(); };
  const on = (id) => nodes.find((n) => n.id === id)?.lookPicture?.picture.id;
  const end = () => React.act(async () => root.unmount());

  await fresh(); await drop(); await arrive(0, "new");
  check("part: a picture lands, its note kept", on("A") === "new" && nodes[0].lookPicture.note === "keep me" && sounds.join() === "confirm");
  await end();

  await fresh(); await drop(); await show("B"); await arrive(0, "new");
  check("part: another part selected while it is read: still on A, not B, no sound", on("A") === "new" && on("B") === undefined && !sounds.length, `A=${on("A")} B=${on("B")}`);
  await end();

  await fresh(); await drop(); await show(null); await arrive(0, "new");
  check("part: the plate closed while it is read: still on A", on("A") === "new", `A=${on("A")}`);
  await end();

  await fresh(); await drop(); await show("B"); await show("A"); await arrive(0, "new");
  check("part: A, B, A: still on A", on("A") === "new", `A=${on("A")}`);
  await end();

  await fresh(); await drop(); await show(null); await show("A"); await drop(); await arrive(1, "second"); await arrive(0, "first");
  check("part: an older slow picture never replaces a newer one, even across a closed plate", on("A") === "second", `A=${on("A")}`);
  await end();

  await fresh(); await drop(); await drop(); reads[1]({ ok: false, says: "no" }); await tick(); await arrive(0, "first");
  check("part: a newer drop that was refused does not throw the older one away", on("A") === "first", `A=${on("A")}`);
  await end();

  await fresh(); await drop(); await show("B"); nodes = nodes.filter((n) => n.id !== "A"); await arrive(0, "new");
  check("part: a part deleted meanwhile gets nothing", nodes.length === 1 && on("B") === undefined);
  await end();
}

/* ------------------------------------------------------------ the image route, asked */
{
  const { askImage, REQUEST_MS, KEEP_TRYING_MS } = load("pictures/askImage.ts");
  const real = { fetch: globalThis.fetch, setTimeout, clearTimeout, now: Date.now };
  let now = 0, timers = [], bodies = [], serve;
  const later = (fn, ms) => { const t = { at: now + ms, fn }; timers.push(t); return t; };
  Date.now = () => now; globalThis.setTimeout = later; globalThis.clearTimeout = (t) => { timers = timers.filter((x) => x !== t); };
  globalThis.fetch = (_url, init) => { const body = JSON.parse(init.body); bodies.push(body); return new Promise((ok, no) => {
    init.signal?.addEventListener("abort", () => no(init.signal.reason), { once: true });
    const s = body.cancel ? { ms: 0, json: { ok: true } } : serve(body);
    if (s) later(() => ok(new Response(JSON.stringify(s.json))), s.ms);
  }); };
  /* Runs the clock from timer to timer until the ask is over. */
  const run = async (init = {}, at) => { now = 0; timers = []; bodies = []; let out; askImage({ body: "{}", ...init }).then(async (r) => { out = await r.json(); }, (e) => { out = { threw: e }; });
    for (let i = 0; i < 500 && !out; i++) { for (let k = 0; k < 20; k++) await new Promise((r) => setImmediate(r)); if (out) break; timers.sort((a, b) => a.at - b.at); const t = timers.shift(); if (!t) break; now = t.at; t.fn(); at?.(); } return out; };
  try {
    serve = () => ({ ms: 110_000, json: { ok: true } });
    check("ask: finished at 50 s and 60 s to collect: the picture is not lost", (await run())?.ok === true);
    serve = (b) => (b.resume ? { ms: 100_000, json: { ok: true } } : { ms: 55_000, json: { reason: "pending", pending: ["p1"] } });
    check("ask: the same after a pending answer, with the ids sent back and nothing cancelled", (await run())?.ok === true && bodies[1].resume[0] === "p1" && bodies.length === 2);
    serve = () => null;
    const stalled = await run();
    check("ask: a stalled request still ends, asked once", stalled?.reason === "timeout" && now === REQUEST_MS && bodies.length === 1, JSON.stringify(stalled));
    serve = () => ({ ms: 55_000, json: { reason: "pending", pending: ["p1"] } });
    const never = await run();
    check("ask: never finished: stops by the cap and cancels", never?.reason === "timeout" && now <= KEEP_TRYING_MS + 5_000 && bodies.at(-1).cancel?.[0] === "p1", JSON.stringify(never));
    const gone = new AbortController();
    const left = await run({ signal: gone.signal }, () => { if (now >= 55_000) gone.abort(new Error("left")); });
    check("ask: the caller leaving stops it and cancels", left?.threw?.message === "left" && bodies.at(-1).cancel?.[0] === "p1", String(left?.threw));
  } finally { Object.assign(globalThis, { fetch: real.fetch, setTimeout: real.setTimeout, clearTimeout: real.clearTimeout }); Date.now = real.now; }
  const route = readFileSync(new URL("../src/app/api/studio/image/route.ts", import.meta.url), "utf8");
  const n = (name) => Number(new RegExp(`const ${name} = ([\\d_]+);`).exec(route)?.[1].replaceAll("_", ""));
  check("ask: one request outlasts the route's clock and every picture it may collect", REQUEST_MS >= n("KEEP_ANSWER_MS") + n("MOST_PICTURES") * n("FETCH_MS"), `${REQUEST_MS}`);
}

/* ------------------------------------------------------------ the picture editor */
{
  const none = new Proxy({}, { get: () => () => null });
  const s = load("pastepic/store.ts", { "@/features/agents/park/park": none, "@/features/pasteup/store": { putBlob: async () => {}, getBlob: async () => null }, "@/features/drawpad/sketch": none, "@/features/studio/interface/pick/chipStore": none, "@/features/studio/interface/pick/dropChip": none });
  const first = s.editing();
  s.usePastePic.setState({ steps: [{ url: "blob:x" }] });
  const same = s.editing() === first;
  s.discardPastePic();
  s.usePastePic.setState({ steps: [{ url: "blob:y" }] });
  check("editor: closing it and opening another picture is a different editing", same && s.isOpen() && s.editing() !== first);
  const ask = read("pastepic/PastePic.tsx").split("const ask = async")[1].split("const showWindow")[0];
  check("editor: ask() takes the number before its first wait and live() compares it (source read)", ask.indexOf("const mine = editing()") > 0 && ask.indexOf("const mine = editing()") < ask.indexOf("await ") && /const live = \(\) =>[^;]*editing\(\) === mine/.test(ask));
}

console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
