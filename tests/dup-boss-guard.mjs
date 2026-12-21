#!/usr/bin/env node
/**
 * 🦖 DUP_BOSS_GUARD_AND_SHADOW (J, 20 Dec: "no reason i should have mini godzilla models here and others at a time my fps
 * is killing me somethings wrong"; "missing my character shadow here, only my doom gauntlets have them"). No server.
 *   1. Boss species cap at 1 per scene (godzilla, doom, titanoboa, leviathan, tyrant, mammoth…), unless forced.
 *   2. Ambient mobs (cows, pigs, villagers, zombies) still spawn in numbers.
 *   3. Generated places never hold more than one boss, across many seeds/windows; ambient mobs still come.
 *   4. The shadow helper sets castShadow on character meshes (skinned too), skips lines, hidden and tagged parts.
 *   5. life.ts calls it on every model it plays.
 *
 *   node tests/dup-boss-guard.mjs
 */
import { readFileSync } from "node:fs";

/* Self-contained checker (header-lib pulls in playwright; this test needs no browser). */
let failed = 0;
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`); };
const done = () => { console.log(failed ? `\n${failed} failed` : "\nall passed"); return failed ? 1 : 0; };
const B = await import("../src/features/creatures/biomegen.ts").catch((e) => ({ __err: e.message }));
const ok = !B.__err && typeof B.canSpawnActor === "function" && typeof B.castCharacterShadows === "function";
check("0. biomegen exports canSpawnActor and castCharacterShadows", ok, B.__err ?? "ok");
if (!ok) process.exit(done());

/* 1. bosses */
const bosses = ["godzilla", "doom", "titanoboa", "leviathan", "tyrant", "mammoth", "mini_godzilla", "godzilla_mini"];
const capped = bosses.every((b) => B.canSpawnActor(b, []) && !B.canSpawnActor(b, ["godzilla"]) && !B.canSpawnActor(b, [{ kind: "cow" }, { kind: "tyrant" }]));
check("1. One boss at a time: a second boss (any species) is refused", capped, bosses.filter((b) => B.canSpawnActor(b, ["godzilla"])).join(",") || "all capped");
check("1b. Forced spawn still allowed", B.canSpawnActor("godzilla", ["godzilla"], { force: true }));

/* 2. ambient */
const ambient = ["cow", "pig", "villager", "zombie", "creeper", "spider", "shark", "crab"];
const herd = Array.from({ length: 12 }, (_, i) => ambient[i % ambient.length]).concat("godzilla");
check("2. Ambient mobs spawn in numbers, even with a boss up", ambient.every((a) => B.canSpawnActor(a, herd)) && ambient.every((a) => !B.isBossKind(a)));

/* 3. generated places */
let worst = 0, total = 0, ambientTotal = 0, places = 0;
for (const seed of ["18", "7", "42", "1234", "godwalk"]) for (const [x, z] of [[0, 0], [400, -300], [-900, 600], [1500, 1500]]) {
  const p = B.generatePlace(seed, x, z, 96);
  const n = p.mobs.filter((m) => B.isBossKind(m.kind)).length;
  worst = Math.max(worst, n); total += p.mobs.length; ambientTotal += p.mobs.length - n; places++;
}
check("3. No generated place holds more than one boss; ambient mobs still populate", worst <= 1 && ambientTotal > places * 3, `${places} places, max bosses ${worst}, mobs ${total} (${ambientTotal} ambient)`);

/* 4. shadow helper on a duck-typed scene graph (no WebGL) */
const node = (o) => ({ visible: true, castShadow: false, userData: {}, children: [], ...o });
const body = node({ isMesh: true, isSkinnedMesh: true, material: { opacity: 1 } });
const head = node({ isMesh: true, material: [{ opacity: 1 }] });
const gauntlet = node({ isMesh: true, castShadow: true, material: {} });
const glow = node({ isMesh: true, material: { transparent: true, opacity: 0 } });
const hitbox = node({ isMesh: true, userData: { noShadow: true }, material: {} });
const hidden = node({ isMesh: true, visible: false, material: {} });
const line = node({ isLine: true, material: {} });
const bone = node({});
const root = node({ children: [node({ children: [body, head, bone] }), gauntlet, glow, hitbox, hidden, line] });
const set = B.castCharacterShadows(root);
check("4. castCharacterShadows sets castShadow on character meshes (skinned too), skips hitboxes/hidden/see-through/lines",
  body.castShadow && head.castShadow && gauntlet.castShadow && !glow.castShadow && !hitbox.castShadow && !hidden.castShadow && !line.castShadow && set === 2,
  JSON.stringify({ set, body: body.castShadow, head: head.castShadow, glow: glow.castShadow, hitbox: hitbox.castShadow }));
/* three-style traverse path */
const t = { traverse(f) { f(this); for (const c of this.kids) f(c); }, kids: [node({ isMesh: true, material: {} })] };
check("4b. Works through Object3D.traverse too; null is safe", B.castCharacterShadows(t) === 1 && t.kids[0].castShadow && B.castCharacterShadows(null) === 0);

/* 5. wired in life.ts */
const life = readFileSync(new URL("../src/features/models/stage/life.ts", import.meta.url), "utf8");
const playFn = life.slice(life.indexOf("export function play("), life.indexOf("export function timelineStage("));
check("5. life.ts play() casts shadows on each model it loads", /castCharacterShadows\(gltf\.scene\)/.test(playFn));

process.exit(done());
