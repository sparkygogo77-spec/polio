#!/usr/bin/env node
/**
 * 🧭 C96-MENU-03 (J's sandbox screenshot, 17 Dec): one rating and Send in view, Models here folded on entry, the cursor
 * notice gives way to the controls. Pure rules under Node, plus the parts only this patch has in the source.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/menu96.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { hintMode, foldOnEntry, railRates, HINT_YIELDS } from "../src/features/models/float/consoleLook.ts";

const rail = { left: 425, top: 180, right: 462, bottom: 820 }; // the 10..1 rail where J's screenshot had it
const w = { full: 480, short: 120 };
assert.equal(hintMode(400, 180, 22, w, []), "full", "nothing in the way: the whole line");
assert.equal(hintMode(400, 180, 22, w, [rail]), "off", "the rail sits on its middle: out of sight");
assert.equal(hintMode(300, 180, 22, w, [rail]), "short", "the short line clears the rail");
assert.equal(hintMode(400, 180, 22, { full: 0, short: 0 }, [rail]), "full", "not measured yet: drawn whole, then measured");
assert.equal(hintMode(400, 180, 22, w, [{ left: 0, top: 400, right: 900, bottom: 500 }]), "full", "a panel lower down is no clash");
for (const s of ["[data-rate-rail]", "[data-sandrounds-bar]", "[data-sandbox-panel][data-open]"]) assert(HINT_YIELDS.includes(s), s);

assert.deepEqual(foldOnEntry(["world", "models", "mob"]), ["world", "mob"]);
assert.deepEqual(foldOnEntry(["world"]), ["world"]);


const take = { round: "astra96-four-8s", key: "A" };
assert.equal(railRates({ question: "astra96-four-8s", option: "A" }, take), true, "the rail rates this take: one rating");
assert.equal(railRates({ question: "astra96-four-8s/guns", option: "A" }, take), true, "a set of its round");
assert.equal(railRates({ question: "hand:lantern", option: "dark_lantern" }, take), false, "a lantern in the hand: the drawer still rates the take");
assert.equal(railRates({ question: "astra96-four-8s", option: "B" }, take), false, "another option");
assert.equal(railRates(null, take), false);

const src = (p) => fs.readFileSync(new URL(`../src/features/models/${p}`, import.meta.url), "utf8");
assert.match(src("float/RateDrawer.tsx"), /data-rate-drawer-in-round/, "the drawer hands rating to the round");
assert.match(src("float/RateDrawer.tsx"), /\) : <FocusRating key=\{JSON\.stringify\(\[focus\.id, focus\.url, active\.question, active\.option\]\)\} name=\{cleanName\} target=\{active\} begin=\{begin\} \/>\}/, "with no round out the drawer still rates");
/* The cursor notice was taken off the view on 19 Dec (225a93867, HOTBARINV): it must not come back over the rail without its fit. */
assert.doesNotMatch(src("ViewBar.tsx"), /PlayHint|data-model-play-mode/, "no cursor notice lies over the rail");
assert.match(src("float/FloatModels.tsx"), /foldOnEntry\(p\.open\)/, "Models here folds on entry");
console.log("PASS one rating and Send in view, Models here folded on entry, the cursor notice yields");
