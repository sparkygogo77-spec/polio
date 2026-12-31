// node --import ./tests/lib/ts-resolve.mjs tests/hotbar-under-panel.mjs
// Covers: src/features/play/handRules.ts, src/features/play/PlayBar.tsx
// An open ability panel (the ring's, with Drop Black Hole) reaches the middle of the view: the hotbar stands above the foot bar
// as before and does not climb over the panel, which made the panel shrink to a strip and the two trade places for ever.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { hotbarLift } from "../src/features/play/handRules.ts";

/* the list the hotbar really looks through */
const THROUGH = /const LOOK_THROUGH = "([^"]+)"/.exec(readFileSync(new URL("../src/features/play/PlayBar.tsx", import.meta.url), "utf8"))[1];
const { document } = new JSDOM("<div id='host'><canvas></canvas><div id='foot'></div><div id='bar'></div><div data-physics-stack=''><section><button></button></section></div></div>").window;
const q = (s) => document.querySelector(s), host = q("#host"), bar = q("#bar"), view = { bottom: 700, height: 700 };
const under = (...at) => hotbarLift(view, host, (y) => [...at.filter(([, top, bottom]) => y >= top && y < bottom).map(([el]) => el), q("canvas"), host], THROUGH, (e) => bar.contains(e));
const foot = [q("#foot"), 660, 700], panel = [q("button"), 260, 660];
const alone = under(foot);
assert.ok(alone > 42 && alone <= 46, "above the foot bar");
assert.equal(under(foot, panel), alone, "an open ability panel does not lift it");
assert.ok(under(foot, [q("#foot"), 600, 660]) > 102, "a second row at the foot still does");
assert.equal(under(), 6, "nothing there: the view's own edge");
console.log("PASS the hotbar keeps its place under an open ability panel");
