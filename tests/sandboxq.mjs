import assert from "node:assert/strict";
import fs from "node:fs";
const L = await import("../src/features/models/takeLayout.ts");
// side by side: centred, same row, even
const s = L.sideBySide(6);
assert.equal(s.length, 6);
assert.ok(Math.abs(s.reduce((a, b) => a + b.x, 0)) < 1e-9);
assert.ok(s.every((x) => x.z === 0 && !x.floating));
// laser rises from the floor, ends at the top
assert.equal(L.laserProgress(0), 0);
assert.equal(L.laserProgress(5000), 1);
assert.equal(L.laserPlane(0.5, 2).y, 1);
assert.equal(L.laserPlane(1, 2).glow, 0);
// small ones float, big ones stand; grounding puts them down
assert.ok(L.floatsAtArrival(0.5) && !L.floatsAtArrival(3));
assert.ok(L.arrive(0.5, 10).y > 0 && L.arrive(3, 10).y === 0);
assert.ok(L.grounded(s.map((x) => ({ ...x, floating: true, y: 1 })), new Set([2])).filter((x) => !x.floating).length === 1);
assert.equal(L.cycle(0, 3, -1), 2);
assert.equal(L.cycle(2, 3), 0);
// iteration bug: picking the same count again re-sets the chip (store bumps `at`)
const st = fs.readFileSync("src/features/markup/store.ts", "utf8");
assert.match(st, /useIterations = create<\{ n: Iterations; at: number \}>/);
assert.match(fs.readFileSync("src/features/agents/panel/IterPick.tsx", "utf8"), /at: s\.at \+ 1/);
assert.match(fs.readFileSync("src/features/agents/panel/MessageVoid.tsx", "utf8"), /s\.at === was\.at/);
// sandbox store opens takes side by side
assert.match(fs.readFileSync("src/features/creatures/sandbox.ts", "utf8"), /compareTakes/);
console.log("sandboxq ok");

assert.match(fs.readFileSync("src/features/agents/AgentsManager.tsx", "utf8"), /cubesOf\(feed, cols\), \[feed, cols\]/);
console.log("sandboxq2 ok");
