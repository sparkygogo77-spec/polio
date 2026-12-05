#!/usr/bin/env node
/** 🧪 MODELPIPE: model → report link. No server. node tests/modelpipe.mjs */
import { modelIdOf, reportsOf, newModelId, sizeInBlocks, roundPress, rounds } from "../src/features/modelpipe/pipe.ts";

let bad = 0;
const check = (name, ok, got) => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${ok ? "" : ` — ${JSON.stringify(got)}`}`); };

const url = "http://127.0.0.1:1/lanes/file/models?path=creatures%2Fspider%2Forb%2Fspider_orb.glb";
check("a spider file is the spider", modelIdOf(url) === "spider", modelIdOf(url));
check("the spider links to spider-gait, then mc-spider", reportsOf(url).map((r) => r.id).join() === "spider-gait,mc-spider", reportsOf(url));
check("a spider crab is not a spider", reportsOf("creatures/spidercrab/a.glb").length === 0, reportsOf("creatures/spidercrab/a.glb"));
check("a file outside creatures/ has no link", reportsOf("/models/dark_lantern.glb").length === 0, null);
const id = newModelId("Big cave crab!", new Date("2026-12-05T01:02:03Z"));
check("a new model gets its own id", id === "new-big-cave-crab-1205010203", id);
const size = sizeInBlocks({ w: 200, h: 100 }, { w: 800, h: 400 }, 90, 4);
check("a drawn box reads in blocks", size.w === 4 && size.h === 2, size);
const p = roundPress({ id, words: "crab", realism: true, at: "", w: 4, h: 2 }, 1);
check("the round press is a model-round note with words, size and report", p.kind === "note" && p.target === "model-round" && /Words: crab[^]*Realism: yes[^]*4 blocks[^]*model-new-big/.test(p.text), p);
/* round states from a stand-in report */
const sec = (id, status, ...c) => ({ id, status, claims: c.map((text) => ({ text })) });
check("no report: waiting", rounds(null).one === "waiting", null);
check("report being written: researching", rounds({ status: "working", sections: [sec("looks", "writing")] }).one === "researching", null);
const done = rounds({ status: "done", sections: [sec("queue", "done", "idle", "walk"), sec("extras", "done", "web")] });
check("closed with a queue: done, queue and extras listed", done.one === "done" && done.two === null && done.queue.join() === "idle,walk" && done.extras.join() === "web", done);
check("round 2 asked, not started: waiting", rounds({ status: "done", sections: [sec("queue", "done")] }, "x").two === "waiting", null);
check("round 2 section being written: researching, round 1 stays done", (() => { const r = rounds({ status: "working", sections: [sec("queue", "done"), sec("round2", "writing")] }, "x"); return r.one === "done" && r.two === "researching"; })(), null);
check("round 2 closed: done", rounds({ status: "done", sections: [sec("queue", "done"), sec("round2", "done")] }).two === "done", null);
process.exit(bad ? 1 : 0);
