/**
 * 🧯 C123 wave 3: the Helper's reads stop with the page and slow down while the PC is silent; no font is asked for in a
 * weight Google refuses (ERR_BLOCKED_BY_ORB); Questions and Rate again draw 40 rows and a "Load more".
 *
 *   node tests/c123-wave3-perf.mjs                                  (the rules, no server)
 *   BASE=http://localhost:3777 node tests/c123-wave3-perf.mjs       (and the real Builder, with a stand-in Helper)
 *   NET=1 …                                                         (and Google's own answer for the five reported fonts)
 *
 * Covers: src/features/agents/since.ts, src/features/agents/feed.ts, src/features/home/helperWatch.ts,
 * src/features/agents/panel/fontboard/fontList.ts, src/features/agents/panel/fontboard/loadFont.ts,
 * src/features/agents/cpages/firstRows.ts, src/features/agents/cpages/QuestionsPage.tsx
 */
import assert from "node:assert/strict";
import { setTimeout as rest } from "node:timers/promises";
import "./lib/ts-resolve.mjs";

let n = 0, bad = 0;
const ok = async (name, f) => { try { await f(); n++; console.log(`PASS ${name}`); } catch (e) { bad++; console.log(`FAIL ${name}\n     ${String(e?.stack ?? e).split("\n").slice(0, 8).join("\n     ")}`); } };

/* A page and a PC that never answers: each request hangs until it is dropped. */
const heard = { document: new Map(), window: new Map() };
const ears = (m) => ({ addEventListener: (k, f) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(f); }, removeEventListener: (k, f) => m.get(k)?.delete(f) });
const kept = new Map([["polio.helper.seen", "1"]]);
globalThis.document = { visibilityState: "visible", hidden: false, ...ears(heard.document), createElement: () => ({ attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }), head: { links: [], appendChild(l) { this.links.push(l); } } };
globalThis.window = Object.assign(globalThis, { ...ears(heard.window) });
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k) };
const net = { flying: new Set(), most: 0, asked: [], mode: "hang" };
globalThis.fetch = (url, init = {}) => {
  net.asked.push(String(url));
  if (net.mode === "refuse") return Promise.reject(new TypeError("Failed to fetch"));
  if (net.mode === "answer") return Promise.resolve(Response.json(String(url).includes("/lanes") ? { feed: { coordinators: [] }, beats: [], now: Date.now() } : { paired: true, commit: "a", doors: [] }));
  return new Promise((_, no) => {
    assert.ok(init.signal, `no way to drop ${url}`);
    net.flying.add(url); net.most = Math.max(net.most, net.flying.size);
    const end = () => { net.flying.delete(url); no(new DOMException("dropped", "AbortError")); };
    if (init.signal.aborted) end(); else init.signal.addEventListener("abort", end, { once: true });
  });
};
const reset = (mode) => { net.asked = []; net.most = 0; net.mode = mode; };

const { backoffMs, pollHelper, wakeHelperPolls } = await import("../src/features/agents/since.ts");
await ok("1. the wait doubles with each miss, to its limit, and is never under its own pace", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 90].map((m) => backoffMs(2500, m)), [2500, 5000, 10000, 20000, 40000, 60000, 60000]);
  assert.equal(backoffMs(60_000, 3, 15_000), 60_000);
});
await ok("2. a silent PC holds one read, not one per tick; leaving drops it and nothing asks again", async () => {
  reset("hang");
  const stop = pollHelper((signal) => fetch("x", { signal }), { every: 5 });
  await rest(80);
  assert.equal(net.asked.length, 1); assert.equal(net.flying.size, 1);
  stop(); await rest(30);
  assert.equal(net.flying.size, 0); assert.equal(net.asked.length, 1);
  assert.equal(heard.document.get("visibilitychange").size, 0);
});
await ok("3. a refusing PC is asked further and further apart; the Helper coming back wakes it", async () => {
  reset("refuse");
  const stop = pollHelper((signal) => fetch("x", { signal }), { every: 20 });
  await rest(400);
  const slow = net.asked.length;
  assert.ok(slow >= 2 && slow <= 6, `${slow} asks in 400 ms, 20 at its own pace`);
  wakeHelperPolls(); assert.equal(net.asked.length, slow + 1);
  stop();
});
await ok("4. a hidden tab asks nothing, and asks once when it shows", async () => {
  reset("answer"); document.visibilityState = "hidden";
  const stop = pollHelper((signal) => fetch("x", { signal }), { every: 1000 });
  await rest(20); assert.equal(net.asked.length, 0);
  document.visibilityState = "visible"; for (const f of heard.document.get("visibilitychange")) f();
  assert.equal(net.asked.length, 1); stop();
});

const F = await import("../src/features/agents/feed.ts");
await ok("5. feed: boards and docks coming and going share their reads; the last to leave drops them all", async () => {
  reset("hang");
  const leave = [F.startLive(), F.dockShown(), F.boardShown(), F.boardShown(), F.managerShown()];
  await rest(20);
  assert.equal(net.flying.size, 3, [...net.flying].join(" ")); // the Helper, the chats, the cost
  leave.slice(1).forEach((f) => f()); await rest(5);
  assert.equal(net.flying.size, 2, "the first host still wants the Helper and the chats");
  leave[0](); leave[0](); await rest(20);
  assert.equal(net.flying.size, 0); assert.equal(F.useLive.getState().helper.state, "checking", "a dropped ask is not an answer");
  const asked = net.asked.length; await rest(3300);
  assert.equal(net.asked.length, asked, "nothing asks after the last one left");
});
await ok("6. feed: coming back starts again, once", async () => {
  reset("answer");
  const leave = F.startLive(); await rest(30);
  assert.equal(F.useLive.getState().helper.state, "paired"); assert.ok(F.useLive.getState().lanes.asked);
  assert.equal(net.asked.filter((u) => u.endsWith("/health")).length, 1);
  leave();
});
const W = await import("../src/features/home/helperWatch.ts");
await ok("7. helperWatch: one look at a time, dropped when the last watcher leaves", async () => {
  reset("hang");
  const a = W.watchHelper(), b = W.watchHelper();
  for (let i = 0; i < 8; i++) for (const f of heard.window.get("focus")) f();
  assert.equal(net.asked.length, 2, "one /health and one /api/version");
  a(); assert.equal(net.flying.size, 2); b(); await rest(5);
  assert.equal(net.flying.size, 0); assert.equal(W.useHelperWatch.getState().s, null, "a dropped look says nothing");
});

const { FONT_LIST, RANGED } = await import("../src/features/agents/panel/fontboard/fontList.ts");
const L = await import("../src/features/agents/panel/fontboard/loadFont.ts");
const FIVE = ["Bowlby One", "Goldman", "Kaushan Script", "Lilita One", "Sacramento"];
await ok("8. fonts: a one-weight family is one plain stylesheet link that Google serves, never the refused range", () => {
  for (const f of FIVE) { L.loadFamily(f); L.loadFamily(f); }
  const links = document.head.links;
  assert.equal(links.length, 5);
  for (const l of links) { assert.equal(l.rel, "stylesheet"); assert.doesNotMatch(l.href, /100\.\.900/); assert.match(l.href, /^https:\/\/fonts\.googleapis\.com\/css2\?family=[\w+]+:wght@400;700&display=swap$/); }
  assert.match(L.firstCssUrl("Inter"), /wght@100\.\.900/);
  for (const f of RANGED) assert.ok(FONT_LIST.some((x) => x.name === f), `${f} is not on the board`);
});

const { PAGE_ROWS, firstRows, firstOfGroups } = await import("../src/features/agents/cpages/firstRows.ts");
await ok("9. rows: 40, then 40 more, to the end; an open question stays; groups are cut across their chats", () => {
  const all = Array.from({ length: 313 }, (_, i) => ({ id: `r${i}` }));
  assert.equal(PAGE_ROWS, 40);
  let asked = PAGE_ROWS; const seen = [];
  for (;;) { const c = firstRows(all, asked); assert.equal(c.rows.length + c.left, 313); seen.push(c.rows.length); if (!c.left) break; asked = c.rows.length + PAGE_ROWS; }
  assert.deepEqual(seen, [40, 80, 120, 160, 200, 240, 280, 313]);
  assert.equal(firstRows(all, 40, "r55").rows.length, 56);
  const groups = [0, 1, 2, 3].map((g) => ({ code: g, mine: all.slice(g * 30, g * 30 + 30) })), cut = firstOfGroups(groups, 40);
  assert.deepEqual(cut.groups.map((g) => g.mine.length), [30, 10]); assert.equal(cut.left, 80);
  assert.deepEqual(firstOfGroups([], 40), { groups: [], left: 0 });
});

if (process.env.NET) {
  const { execFileSync } = await import("node:child_process");
  await ok("10. Google serves the first address asked for each of the five", () => { for (const f of FIVE) assert.match(execFileSync("curl", ["-s", "-o", process.platform === "win32" ? "NUL" : "/dev/null", "-w", "%{http_code} %{content_type}", L.firstCssUrl(f)], { encoding: "utf8" }), /^200 text\/css/, f); });
}

const BASE = process.env.BASE?.replace(/\/$/, "");
if (BASE) {
  /* The browser's side runs in a process of its own: this one has a stand-in page and network. */
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync(process.execPath, ["tests/lib/c123-w3-live.mjs"], { stdio: "inherit", env: { ...process.env, BASE } });
  if (r.status) bad++; else n++;
}
console.log(`\n${n} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
