#!/usr/bin/env node
/**
 * 🖼 PROMPTPICS3 (J, 7 Dec: "images that i paste … should be possible for all types of purposes in every prompt box"):
 *   1. an external agent's say line takes pictures: the Helper saves them beside the agent, the inbox line names them,
 *      the words' `[pic N]` read `[picture n]`; a task typed with pictures carries a `pictures:` line;
 *   2. the runner (agents/ext-agent.mjs) reads that task line and loads the pictures for the model;
 *   3. a 3D mark's own pictures go with its mark in the model mark-up: saved beside it, named in its words.
 * No server, no browser: Node 24 runs the Helper's .ts files directly.
 *   node tests/promptpics3.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sayTo, startTask, namePics, picturesOf } from "../helper/server/ext.ts";
import { markupModelRow } from "../helper/server/markup-model.ts";

let failed = 0;
const check = (name, fn) => { try { fn(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); } };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const pic = { mime: "image/png", data: PNG.toString("base64") };

/* 1. the Helper's ext doors, in a throwaway Pleo folder */
const pleo = fs.mkdtempSync(path.join(os.tmpdir(), "promptpics3-"));
check("1. namePics numbers [pic N] in order", () => assert.equal(namePics("a [pic 7] b [pic 3] c [pic 7]"), "a [picture 1] b [picture 2] c [picture 1]"));
check("1. a bad picture is refused", () => assert.equal(typeof picturesOf([{ mime: "image/gif", data: "AAAA" }]), "string"));
check("1. say with a picture: saved, named on the inbox line", () => {
  const r = sayTo(pleo, "ergo", { text: "make it like this [pic 4]", pictures: [pic] });
  assert.equal(r.ok, true, JSON.stringify(r));
  const line = JSON.parse(fs.readFileSync(path.join(pleo, "agents", "ext", "ergo", "inbox.jsonl"), "utf8").trim());
  assert.equal(line.text, "make it like this [picture 1]");
  assert.equal(line.pictures.length, 1);
  assert.match(line.pictures[0], /^agents\/ext\/ergo\/pics\/.+-say-1\.png$/);
  assert.ok(fs.readFileSync(path.join(pleo, line.pictures[0])).equals(PNG));
});
check("1. say with only a picture still goes", () => assert.equal(sayTo(pleo, "ergo", { text: "", pictures: [pic] }).ok, true));
check("1. say with no words and no picture is refused", () => assert.equal(sayTo(pleo, "ergo", { text: " " }).ok, false));
let taskFile = "";
check("1. a typed task with a picture writes a pictures: line", () => {
  const r = startTask(pleo, "ergo", { brief: "a lamp like [pic 2]", pictures: [pic], capUSD: 1, steps: 5 }, new Date(), () => 1);
  assert.equal(r.ok, true, JSON.stringify(r));
  taskFile = path.join(pleo, "agents", "ext", "ergo", "tasks", r.task);
  const text = fs.readFileSync(taskFile, "utf8");
  assert.match(text, /^capUSD: 1\nsteps: 5\npictures: agents\/ext\/ergo\/pics\/.+-task-1\.png\n\na lamp like \[picture 1\]\n$/);
});

/* 2. the runner reads it (its pictures must sit under the real agents/ext, so one is put there and taken away) */
const RUNNER = path.resolve(import.meta.dirname, "..", "..", "agents", "ext-agent.mjs");
if (fs.existsSync(RUNNER)) {
  const { parseTask, loadPictures } = await import(pathToFileURL(RUNNER).href);
  check("2. the runner's parseTask reads the pictures line", () => assert.equal(parseTask(taskFile).pictures.length, 1));
  const real = path.resolve(path.dirname(RUNNER), "ext", "promptpics3-test", "pics");
  fs.mkdirSync(real, { recursive: true });
  fs.writeFileSync(path.join(real, "a.png"), PNG);
  try {
    check("2. the runner loads a saved picture for the model", () => {
      const got = loadPictures(["agents/ext/promptpics3-test/pics/a.png", "agents/ext/promptpics3-test/pics/../../config.json", "handovers/x.png"]);
      assert.equal(got.length, 1);
      assert.equal(got[0].mime, "image/png");
      assert.ok(got[0].bytes.equals(PNG));
    });
  } finally { fs.rmSync(path.dirname(real), { recursive: true, force: true }); }
} else console.log("skip 2. the runner is not on this PC");

/* 3. a 3D mark's own pictures */
check("3. a mark's pictures are saved beside it and named in its words", () => {
  const cam = { location: [0, -5, 1], target: [0, 0, 0], rotation_quaternion: [1, 0, 0, 0], lens: 50, resolution: [800, 600] };
  const handovers = path.join(pleo, "handovers");
  const r = markupModelRow(handovers, { model: { name: "lamp.glb" }, corrections: [{ n: 1, sentence: "Make this bigger", words: "like [pic 5]", camera: cam,
    strokes: [{ shape: "line", camera: cam, anchors: [{ p: [0, 0, 0], n: [0, 0, 1], on: true }] }], pictures: [{ ...pic, tag: 5 }] }] }, new Date());
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  const dir = path.join(handovers, "open", "markup");
  const files = fs.readdirSync(dir, { recursive: true }).map(String);
  assert.ok(files.some((f) => /-model-c1-j1\.png$/.test(f)), files.join(","));
  const data = files.filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")))[0];
  assert.equal(data.corrections[0].words, "like [picture 1]");
  assert.equal(data.corrections[0].pictures.length, 1);
});

fs.rmSync(pleo, { recursive: true, force: true });
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
