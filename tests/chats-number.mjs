/**
 * 🔢 Chats at once is a number he presses (J, 12 Dec 2026: "this little slider is constantly flickering end to end … completely
 * remove it"), and the browser slider's knob never jumps. The two real parts in jsdom: no server, no browser, little memory.
 *   node tests/chats-number.mjs
 * Covers: src/features/agents/limits/ChatRoom.tsx, src/features/agents/limits/BrowserRoom.tsx
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const ROOT = dirname(dirname(fileURLToPath(import.meta.url))), req = createRequire(import.meta.url), ts = req("typescript"), { JSDOM } = req("jsdom");
registerHooks({
  resolve(spec, ctx, next) {
    const base = spec.startsWith("@/") ? join(ROOT, "src", spec.slice(2)) : spec.startsWith(".") && ctx.parentURL?.startsWith("file:") ? fileURLToPath(new URL(spec, ctx.parentURL)) : null;
    if (base && !base.includes("node_modules")) for (const e of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) if (existsSync(base + e) && statSync(base + e).isFile()) return { url: pathToFileURL(base + e).href, shortCircuit: true };
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    if (!/\.tsx?$/.test(url) || url.includes("node_modules")) return next(url, ctx);
    return { format: "module", shortCircuit: true, source: ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }, fileName: fileURLToPath(url) }).outputText };
  },
});
let bad = 0;
const check = (n, ok, d = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${n}${d ? ` — ${d}` : ""}`); };
const dom = new JSDOM("<!doctype html><div id=a></div><div id=b></div>", { url: "https://polio-two.vercel.app/builder", pretendToBeVisual: true }), w = dom.window;
for (const k of ["window", "document", "localStorage", "HTMLElement", "Node", "Event", "MouseEvent"]) globalThis[k] = k === "window" ? w : w[k];
Object.defineProperty(globalThis, "navigator", { value: w.navigator, configurable: true });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
/* The Helper: holds each read until the test lets it go, so an old answer can land after a pick. */
const pc = { chatSlots: 5, browserSlots: 4 }, posts = []; let hold = null;
const answer = () => ({ ok: true, chatSlots: pc.chatSlots, browser: { slots: pc.browserSlots, min: 1, max: 4, running: [], waiting: [] } });
globalThis.fetch = async (url, init) => {
  if (!String(url).endsWith("/limits")) throw new Error("no");
  if (init?.method === "POST") { const b = JSON.parse(init.body); posts.push(b); Object.assign(pc, b); } else if (hold) { const was = answer(); await hold; return { ok: true, status: 200, json: async () => was }; }
  const now = answer(); return { ok: true, status: 200, json: async () => now };
};
const React = (await import("react")).default, { act } = await import("react"), { createRoot } = await import("react-dom/client");
const { useLive } = await import("../src/features/agents/feed.ts");
const { ChatRoom } = await import("../src/features/agents/limits/ChatRoom.tsx"), { BrowserRoom } = await import("../src/features/agents/limits/BrowserRoom.tsx");
const wait = (ms) => act(() => new Promise((r) => setTimeout(r, ms))), $ = (s) => w.document.querySelector(s);
const press = (el) => act(async () => { el.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); });
const helper = (state) => act(async () => { useLive.setState((s) => ({ helper: { ...s.helper, state } })); });
await act(async () => { createRoot($("#a")).render(React.createElement(ChatRoom, { here: 2 })); createRoot($("#b")).render(React.createElement(BrowserRoom, {})); });
check("before the number is known the browser row shows no knob", !$("[data-browser-room-slider]"));
let free; hold = new Promise((r) => { free = r; });
await helper("paired"); free(); hold = null; await wait(50);
check("chats: a number and no slider", !$("[data-chat-room] input") && $("[data-chat-room-count]").textContent.trim() === "5", $("[data-chat-room-count]").textContent);
check("its width is held", $("[data-chat-room-count]").style.minWidth === "54px" && $("[data-browser-room-count]").style.minWidth === "54px");
check("the browser knob comes at its real place", $("[data-browser-room-slider]")?.value === "4");
await press($("[data-chat-room-count]"));
check("a press shows 1 to 5, the one now lit", w.document.querySelectorAll("[data-chat-room-set]").length === 5 && $('[data-chat-room-set="5"]').getAttribute("aria-pressed") === "true");
/* A read leaves (saying 5), he presses 3, then the old answer lands. */
hold = new Promise((r) => { free = r; }); await helper("answering");
await press($('[data-chat-room-set="3"]')); await wait(450);
check("pressing 3 saves 3 and puts the numbers away", posts.some((p) => p.chatSlots === 3) && !$("[data-chat-room-pick]") && $("[data-chat-room]").dataset.chatSlots === "3");
free(); hold = null; await wait(60);
check("the old answer does not throw it back to 5", $("[data-chat-room]").dataset.chatSlots === "3");
hold = new Promise((r) => { free = r; }); await helper("paired");
const knob = $("[data-browser-room-slider]");
await act(async () => { Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, "value").set.call(knob, "2"); knob.dispatchEvent(new w.Event("input", { bubbles: true })); }); await wait(300);
free(); hold = null; await wait(60);
check("the browser knob stays where he put it", posts.some((p) => p.browserSlots === 2) && $("[data-browser-room-slider]").value === "2");
await helper("off"); await press($("[data-chat-room-count]"));
check("no Helper: both keep their number, a press opens nothing", $("[data-chat-room]").dataset.chatSlots === "3" && $("[data-browser-room-slider]").value === "2" && !$("[data-chat-room-pick]") && $("[data-chat-room-count]").getAttribute("aria-disabled") === "true");
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
