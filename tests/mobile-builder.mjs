import assert from "node:assert/strict";
import { bridgeQuestions } from "../src/features/mobile/mobileLogic.ts";
import { orbit, pinch, helperOrigin, swipe, answer, rating, note } from "../src/features/mobile/mobileLogic.ts";
import { voteOf } from "../src/features/phone/phone.ts";
import { verdictsOf } from "../helper/server/answered.ts";

const v = { yaw: 0, pitch: 0, zoom: 1 };
assert.ok(orbit(v, 20, 0).yaw < 0);
assert.equal(orbit(v, 0, 900).pitch, 1.55);
assert.equal(orbit(v, 0, -900).pitch, -1.55);
assert.equal(pinch(v, 30, 60).zoom, 2);
assert.equal(pinch(v, 1, 100).zoom, 8);
assert.equal(pinch(v, 100, 1).zoom, 0.4);
assert.equal(pinch(v, 0, 10), v);
for (const key of "ABCD") {
  assert.deepEqual(answer("q", key), { path: "/lanes/answer", body: { id: "q", answer: key } });
  assert.deepEqual(voteOf({ id: "r", sets: [] }, key), { path: "/lanes/press", body: { kind: "choose", target: "r", option: key } });
  for (let n = 1; n <= 10; n++) {
    const { path, body } = rating("r", key, n);
    assert.equal(path, "/lanes/press");
    assert.equal(body.level, n <= 4 ? "bad" : "again");
    assert.equal(verdictsOf([body]).r[key].score, n);
  }
}
for (const n of [0, 2.5, 11, NaN]) assert.throws(() => rating("r", "A", n));
assert.deepEqual(note("r", " hi ").body, { kind: "note", target: "r", text: "hi" });
assert.equal(helperOrigin(""), "http://127.0.0.1:47821");
assert.equal(helperOrigin(" 192.168.0.42/ "), "http://192.168.0.42:47821");
assert.equal(helperOrigin("http://pc.local:4000/"), "http://pc.local:4000");
assert.equal(helperOrigin("https://pc.local/"), "https://pc.local");
for (const s of ["ftp://pc", "http://a@pc", "pc/api", "pc:99999"]) assert.throws(() => helperOrigin(s));
for (const [i, dx, dy, expected] of [[1,-70,4,2],[1,80,0,0],[0,60,0,0],[2,-80,1,2],[1,60,80,1],[1,-40,0,1]]) {
  assert.equal(swipe(i, 3, dx, dy), expected);
}
assert.equal(swipe(0, 0, -60, 0), 0);
const bridge = [1,2,3,4,5].map(i => "**Q" + i + " — Topic:**\nWhich approach?\n- **A. First:** Details\n- **B. Second:** Details").join("\n");
const questions = bridgeQuestions(bridge);
assert.deepEqual(questions.map(q => q.id), ["Q1", "Q2", "Q3", "Q4"]);
assert.deepEqual(questions[3].options[1], {key:"B", label:"Second"});
assert.equal(bridgeQuestions(bridge + "\nAnswered: B").length, 4);
assert.equal(bridgeQuestions("**Q1 — Topic:**\nWhich?\n- **A. Option:** more\nAnswered: A").length, 0);
console.log("Mobile Builder checks passed");
