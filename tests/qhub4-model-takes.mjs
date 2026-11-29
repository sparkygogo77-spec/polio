// 💬 QHUB4 Part 3 item 3 (J's Builder send 2026-11-29T06:54:40Z: "i would prefer to see the three in model view options
// instead of the video loops, the loop is redundant i prefer the consoleview with the pause and slider"): a round
// option with a model take (.glb) opens in the model view, one or all side by side. No server.
// Run: node tests/qhub4-model-takes.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { modelTake } = await import("../src/features/agents/shownOption.ts");
const H = "http://127.0.0.1:47821";
const t = modelTake({ glb: "C:/Users/Josh/Documents/LanternLive/movement/webswing/round-6/webswing_r6f_f1.glb", model: "webswing_r6f_f1" }, H);
assert.ok(t, "a Lanterns take is found");
assert.equal(t.name, "webswing_r6f_f1");
assert.equal(t.url, `${H}/projects/model?project=lanterns&path=${encodeURIComponent("movement/webswing/round-6/webswing_r6f_f1.glb")}`, "read through the Helper's Lanterns project");
assert.equal(modelTake({ glb: "C:\\Users\\Josh\\Documents\\LanternLive\\a\\b.glb" }, H)?.name, "b", "Windows slashes too; the name from the file");
assert.equal(modelTake({ glb: "D:/elsewhere/x.glb" }, H), null, "a file outside Lanterns is not served");
assert.equal(modelTake({}, H), null, "no take: a picture as before");

const lanes = readFileSync(new URL("../src/features/agents/lanes.ts", import.meta.url), "utf8");
assert.match(lanes, /glb\?: string/, "a round option keeps its .glb");
const swap = readFileSync(new URL("../src/features/agents/RoundSwap.tsx", import.meta.url), "utf8");
assert.match(swap, /data-swap-model=/, "the big view opens the option in the model view");
assert.match(swap, /data-round-models=/, "and all the takes side by side");
console.log("qhub4-model-takes: all checks passed");
