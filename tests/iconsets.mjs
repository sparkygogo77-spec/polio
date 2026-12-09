// 🔣 ICONSETS: one question button per pane; the 10 question and 20 helix icons exist, are transparent SVGs with no
// white box; the emoji chip has no white background. Source checks, no server needed.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const mgr = readFileSync(new URL("../src/features/agents/AgentsManager.tsx", import.meta.url), "utf8");
const uses = (mgr.match(/<QuestionsButton /g) || []).length;
assert.equal(uses, 1, `QuestionsButton rendered ${uses} times; the head's is the only one`);
assert.ok(!/leadKeys[^]{0,260}?<QuestionsButton/.test(mgr), "the info line must not carry a question button");
assert.ok(!/rgba\(255,255,255,\.86\)/.test(mgr.slice(mgr.indexOf("function Emoji("), mgr.indexOf("function NameLabel("))), "the emoji chip has a white background");

const dir = (s, f) => new URL(`../public/icons/${s}/${f}.svg`, import.meta.url);
const check = (set, id, vb) => {
  assert.ok(existsSync(dir(set, id)), `${set}/${id}.svg missing`);
  const t = readFileSync(dir(set, id), "utf8");
  assert.ok(t.startsWith("<svg") && t.includes(`viewBox="0 0 ${vb} ${vb}"`), `${set}/${id} is not a ${vb} svg`);
  assert.ok(!/<rect[^>]*width="(100%|24|32)"[^>]*(fill="#?(fff|ffffff|white)")/i.test(t), `${set}/${id} has a white box behind it`);
  assert.ok(!/<rect[^>]*x="0"[^>]*y="0"[^>]*width="(100%|24|32)"/.test(t), `${set}/${id} has a full-size backdrop`);
};
for (let i = 41; i <= 46; i++) check("questions", `q${i}`, 24);
for (let i = 81; i <= 86; i++) { check("helix", `h${i}`, 32); assert.ok(!readFileSync(dir("helix", `h${i}`), "utf8").includes("<animate"), `h${i} must be a still`); }
const idx = JSON.parse(readFileSync(new URL("../public/icons/index.json", import.meta.url), "utf8"));
assert.equal(idx.length, 12);
assert.ok(!existsSync(dir("questions", "q31")) && !existsSync(dir("helix", "h61")), "the old round-4 icons are gone");
console.log("iconsets: ok");
