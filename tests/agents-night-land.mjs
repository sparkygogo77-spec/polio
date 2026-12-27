// Covers: src/features/agents/gen/genStore.ts, src/features/agents/queue/next/NextCard.tsx, src/features/agents/cpages/Conversation.tsx
// node --import ./tests/lib/ts-resolve.mjs tests/agents-night-land.mjs
// A paid file that arrives slowly is kept, a stalled one is not; Queue both survives its card closing; a private draft keeps its reader.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { registerHooks } from "node:module";
import ts from "typescript";
import * as jsx from "react/jsx-runtime";
import "./lib/ts-resolve.mjs";

const SITE = new URL("../site.config.ts", import.meta.url).href;
registerHooks({ resolve: (spec, ctx, next) => next(spec === "@site" ? SITE : /^next\/[\w-]+$/.test(spec) ? spec + ".js" : spec, ctx),
  load: (url, ctx, next) => (/\.css$|\/version\/updates\.ts$/.test(url) ? { format: "module", source: "export default {}; export const UPDATES = 0;", shortCircuit: true } : next(url, ctx)) });
const read = (f) => readFileSync(new URL("../src/features/agents/" + f, import.meta.url), "utf8");
const pass = (s) => console.log("PASS " + s);

/* 1. Downloads */
const { fetchBlob } = await import("../src/features/agents/gen/genStore.ts");
const server = createServer((q, r) => {
  if (q.url === "/bad") { r.writeHead(500); r.end("oops"); return; }
  r.writeHead(200, { "content-type": "video/mp4" });
  let n = 0;
  const t = setInterval(() => { r.write("ab"); if (++n === 8 && q.url === "/slow") { clearInterval(t); r.end(); } if (n === 2 && q.url === "/stall") clearInterval(t); }, 100);
  r.on("close", () => clearInterval(t));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const at = `http://127.0.0.1:${server.address().port}`;
const slow = await fetchBlob(at + "/slow", 400);
assert.equal(await slow.text(), "ab".repeat(8)); assert.equal(slow.type, "video/mp4");
pass("a file slower than the limit is kept whole while it keeps arriving");
await assert.rejects(fetchBlob(at + "/stall", 400)); pass("a stalled file is given up");
await assert.rejects(fetchBlob(at + "/bad", 400), /500/); pass("an error page is never the file");
server.closeAllConnections(); server.close();

/* A small stand-in for React: the real component code runs, its state is kept here, its effects by hand. */
function mount(file, name, props, modules) {
  const slots = []; let i = 0, effects = [], tree;
  const slot = (init) => { const k = i++; if (!(k in slots)) slots[k] = init(); return k; };
  const same = (a, b) => a && b && a.length === b.length && a.every((v, n) => Object.is(v, b[n]));
  const React = {
    useState: (v) => { const k = slot(() => (typeof v === "function" ? v() : v)); return [slots[k], (x) => { slots[k] = typeof x === "function" ? x(slots[k]) : x; }]; },
    useRef: (v) => slots[slot(() => ({ current: v }))],
    useMemo: (f) => f(), useCallback: (f, d) => { const k = slot(() => ({ f, d })); if (!same(slots[k].d, d)) slots[k] = { f, d }; return slots[k].f; },
    useSyncExternalStore: (_s, get) => get(),
    useEffect: (f, d) => { const k = slot(() => ({})); if (!same(slots[k].d, d)) effects.push(() => { slots[k].off?.(); slots[k] = { d, off: f() }; }); },
  };
  React.useLayoutEffect = React.useEffect;
  const { outputText } = ts.transpileModule(read(file), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } });
  const out = {};
  new Function("exports", "require", outputText)(out, (k) => (k === "react" ? React : k === "react/jsx-runtime" ? jsx : modules[k] ?? {}));
  const render = () => { i = 0; tree = out[name](props); const run = effects; effects = []; run.forEach((f) => f()); };
  const look = (test, n) => { if (Array.isArray(n)) { for (const c of n) { const hit = look(test, c); if (hit) return hit; } return null; } if (!n?.props) return null; return test(n) ? n : look(test, n.props.children); };
  const find = (test) => look(test, tree);
  return { render, find, unmount: () => slots.forEach((s) => s?.off?.()) };
}
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
globalThis.window = Object.assign(globalThis, { innerWidth: 1000, innerHeight: 800 });
globalThis.document = { hidden: true, body: {}, addEventListener() {}, removeEventListener() {} };

/* 2. Queue both, then the card shuts and the pane goes */
{
  const queued = [], two = [{ id: "a", code: "A" }, { id: "b", code: "B" }];
  const card = mount("queue/next/NextCard.tsx", "NextIcon", { chat: { id: "c", code: "C" }, feed: null }, {
    "react-dom": { createPortal: (n) => n }, "../Neon": { queueNeon: async (b) => { queued.push(b); return { words: "ok" }; } },
    ...Object.fromEntries([...read("queue/next/NextCard.tsx").matchAll(/import (?:type )?\{([^}]+)\} from "([^"]+)"/g)].filter((m) => !/react|Neon$/.test(m[2])).map((m) => [m[2], {
      nextCards: () => two, shownCards: (all) => all, codeOf: (x) => x.code, readClosed: () => [], isAlt: () => false, wantsNext: () => true, neonBrief: (l) => l[0].code, guidance: () => "", RATINGS: [], SANS: "", HELPER_ORIGIN: "" }])),
  });
  card.render();
  const icon = card.find((n) => n.props["data-next-icon"]);
  icon.props.ref.current = { getBoundingClientRect: () => ({ left: 0, bottom: 0 }), contains: () => false };
  icon.props.onClick({ stopPropagation() {} }); card.render();
  const both = card.find((n) => "data-next-both" in n.props);
  both.props.onClick(); both.props.onClick();
  await new Promise((r) => setTimeout(r, 100));
  icon.props.onClick({ stopPropagation() {} }); card.render(); card.unmount();
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal(queued.filter((q) => q === "B").length, 1, JSON.stringify(queued));
  pass("Queue both still queues the second after its card closes, once however often it is pressed");
}

/* 3. The Notes draft's reader */
{
  const src = read("cpages/Conversation.tsx");
  assert.match(src, /JSON\.stringify\(\{draft:typed,quote:typedTo,target:whoTo,recipient\}\)/);
  assert.match(src, /typeof old\.recipient==="string" && old\.recipient\) setRecipient\(old\.recipient\)/);
  assert.match(src, /whoTo==="group" && \(recipient!=="all" \|\|/);
  pass("a group draft is saved with its reader, and the reader is always shown (source check)");
}
process.exit(0);
