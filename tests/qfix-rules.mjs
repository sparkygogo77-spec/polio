#!/usr/bin/env node
/**
 * ❓ QFIX items 4 and 5, the plain parts (no server):
 *   node tests/qfix-rules.mjs
 * 4. A question whose asking chat is finished and put away is "its chat ended", not "waiting for you", and sorts last.
 * 5. A Lanterns part (Creatures, Moves …) counts its mobs, not its files.
 * Red on base: src/features/hub/askState.ts does not exist; shelfOf's Creatures count is the file total.
 */
import { askLook, askWords, chatEnded, sortAsks } from "../src/features/hub/askState.ts";
import { shelfOf, unitOf } from "../src/features/agents/coordpanel/files/shelf.ts";

let bad = 0;
const check = (name, ok, got = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : `  (${got})`}`); if (!ok) bad++; };

const chats = [
  { code: "SPIDERHUNT", lane: "spiderhunt", state: "done", hidden: true },
  { code: "SPIDERLOOK", lane: "spiderlook", state: "done", hidden: true },
  { code: "SPIDERHUNT2", lane: "spiderhunt2", state: "work" },
  { code: "OLDONE", lane: "oldone", state: "rest", archived: true },
  { code: "PARKED", lane: "parked", state: "done" },
];
const qs = [
  { id: "a", about: "SPIDERHUNT" },
  { id: "b", about: "SPIDERHUNT2" },
  { id: "c", about: "SPIDERLOOK", answer: "B" },
  { id: "d", about: "OLDONE" },
  { id: "e", about: "PARKED" },
  { id: "f", about: "nobody-known" },
  { id: "g", about: "SPIDERHUNT2", closed: true },
];
check("4a. its chat done and put away: ended, not waiting", askLook(qs[0], chats) === "ended" && askWords("ended") !== "waiting for you", askLook(qs[0], chats));
check("4b. SPIDERHUNT2 (working) is not mixed up with SPIDERHUNT", askLook(qs[1], chats) === "waiting" && !chatEnded(qs[1], chats));
check("4c. an archived chat's question has ended", askLook(qs[3], chats) === "ended");
check("4d. a done chat still on the board still waits (only put-away chats end)", askLook(qs[4], chats) === "waiting");
check("4e. a question nobody can be matched to stays waiting", askLook(qs[5], chats) === "waiting");
check("4f. answered and closed read as before", askLook(qs[2], chats) === "answered" && askLook(qs[6], chats) === "closed");
check("4g. waiting first, ended last", sortAsks(qs, chats).map((q) => q.id).join("") === "befcgad", sortAsks(qs, chats).map((q) => q.id).join(""));

const file = (path, at) => ({ path, name: path.split("/").pop().replace(/\.\w+$/, ""), at });
const boxes = [
  ...Array.from({ length: 40 }, (_, i) => file(`creatures/spider/takes_r${i % 4}/spider_${i}.glb`, i)),
  ...Array.from({ length: 12 }, (_, i) => file(`creatures/shark/shark_${i}.glb`, 100 + i)),
  file("creatures/spidercrab/crab3_a.glb", 200),
  file("movement/webswing/round-6/swing_a.glb", 300),
  file("movement/webswing/round-6/swing_b.glb", 301),
].map((f) => ({ id: f.path, files: [f], newest: f.at }));
const shelf = shelfOf(boxes);
const cre = shelf.find((p) => p.id === "creatures"), mov = shelf.find((p) => p.id === "moves");
check("5a. Creatures counts 3 mobs (spider, shark, crab), not 53 files", cre?.count === 3 && cre.files === 53, `${cre?.count}/${cre?.files}`);
check("5b. Moves counts 1 move with its 2 takes under it", mov?.count === 1 && mov.files === 2 && mov.subjects[0].count === 2, `${mov?.count}/${mov?.files}`);
check("5c. the row's words say what is counted", unitOf("creatures", 3) === "creatures" && unitOf("moves", 1) === "move" && unitOf("trials", 2) === "things");

console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
