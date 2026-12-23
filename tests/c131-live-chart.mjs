import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import "./lib/ts-resolve.mjs";
import { controlLook, iconPosition, lineAppearance, namePopup } from "../src/features/usage/live/chartEras.ts";

const ids = ["running", "resting", "zoomed"];
for (const [pointer, keyboard, expected] of [
  [undefined, undefined, undefined],
  ["resting", undefined, "resting"],
  [undefined, "running", "running"],
  ["zoomed", "running", "zoomed"],
  [undefined, "running", "running"],
  [undefined, undefined, undefined],
]) {
  for (const id of ids) {
    const { showName, opacity } = lineAppearance(id, pointer, keyboard);
    assert.equal(showName, id === expected);
    if (!expected || id === expected) assert.equal(opacity, 1);
    else assert.ok(opacity > 0 && opacity < 1);
  }
}

for (const [panel, height, radius] of [[385, 170, 9], [1100, 380, 16]]) {
  const width = panel - 64;
  const icons = [];
  for (let i = 0; i < 18; i++) {
    const icon = iconPosition({ x: width, y: height - 36, r: radius }, icons, width + 18, height - 22);
    assert.ok(icon.x >= radius && icon.x + radius <= width + 18);
    assert.ok(icon.y >= radius && icon.y + radius <= height - 22);
    for (const p of icons) assert.ok(Math.hypot(icon.x - p.x, icon.y - p.y) >= icon.r + p.r);
    icons.push(icon);
  }
  for (const x of [0, width / 2, width, width + 18]) {
    for (const y of [0, height / 2, height - 1]) {
      const box = namePopup(x, y, width, height, icons.map(p => ({ ...p, y: p.y + 22 })));
      assert.ok(box.left >= 0 && box.maxWidth > 0 && box.left + box.maxWidth <= width);
      assert.ok(box.top >= 0 && box.top + box.height <= height);
      assert.ok(box.top > y || box.top + box.height < y);
    }
  }
}
/* A line made of two chats: each place on it is named after its own chat, as the card under the chart is. */
const { chatAt, clockOf, linesOf, unshown } = await import("../src/features/usage/live/liveMath.ts");
const now = Date.parse("2026-12-23T12:00:00Z"), min = 60_000;
const step = (at, turn) => ({ at, turn, kind: "tool", tool: "Read", what: "Read", tokens: 1000 });
const chatOf = (id, from) => ({ id, label: id, emoji: "G", colour: id === "GODZILLA" ? "#ff0000" : "#00ff00", kind: "lane", runBy: null, model: "Opus 5.6", effort: "low", weekPct: null,
  steps: [step(now - from * min, 1), step(now - (from - 1) * min, 1), step(now - (from - 2) * min, 2)],
  turns: [{ n: 1, at: now - from * min, by: "J" }, { n: 2, at: now - (from - 2) * min, by: "J" }] });
const chats = [chatOf("GODZILLA", 20), chatOf("GODZILLA2", 10)];
const [line, ...others] = linesOf(chats, clockOf(chats, now), now);
assert.deepEqual([line.chats, others.length], [["GODZILLA", "GODZILLA2"], 0]);
for (const p of line.pts.filter((q) => q.i >= 0)) assert.equal(chatAt(line, p.u), p.chat);
assert.equal(chatAt(line, line.pts.at(-1).u, { chat: "GODZILLA" }), "GODZILLA", "a mark says whose it is");
const turns = line.marks.filter((m) => m.kind === "J");
assert.ok(turns.length && unshown(turns, []).length === turns.length, "a turn of J's without room is still a dot");

/* Out of sight, the turn and back buttons keep the Tab key: nothing of display or visibility, in the rule and on the drawn page. */
assert.deepEqual([controlLook(false), controlLook(true)], [{ opacity: 0, pointerEvents: "none" }, { opacity: 1 }]);
const { createElement } = await import("react"), { renderToStaticMarkup } = await import("react-dom/server");
/* The site's own settings file, which the app's bundler finds by tsconfig's "@site", and next/* by its file. */
const SITE = new URL("../site.config.ts", import.meta.url).href;
registerHooks({ resolve: (spec, ctx, next) => next(spec === "@site" ? SITE : /^next\/[\w-]+$/.test(spec) ? spec + ".js" : spec, ctx) });
const { LiveChart } = await import("../src/features/usage/live/LiveChart.tsx");
const html = renderToStaticMarkup(createElement(LiveChart, { chats, now, week: [], height: 300 }));
const keys = [...html.matchAll(/<span([^>]*)><button[^>]*data-live-(turn|back)=/g)];
assert.ok(keys.some((k) => k[2] === "turn") && keys.some((k) => k[2] === "back"), "both kinds are on the page before anything is pointed at");
for (const [, span] of keys) { assert.match(span, /opacity:0/); assert.doesNotMatch(span, /display:none|visibility/); }

console.log("Live chart inspection, clustered icons and popup bounds passed at 385px and 1100px.");
