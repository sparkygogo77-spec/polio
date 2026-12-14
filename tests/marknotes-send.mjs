#!/usr/bin/env node
/**
 * 🖍 MARKNOTES (J, 13 Dec 2026: "how am i supposed to send this"): a mark made with Select reaches the coordinator.
 *
 *   node tests/marknotes-send.mjs
 *
 *  1. a picked thing has anchors, all on its box, each facing out;
 *  2. the Helper's old rule (anchors on every stroke) takes them: none is cut by its size and number checks;
 *  3. the Helper saves the mark, and keeps what was picked and the moment it was picked at;
 *  4. a pick with no anchors (an older Builder) is saved too; a drawn line with none is still refused.
 * Red on base: no boxAnchors; the Helper refuses 4 and drops `picked`.
 *
 * Covers: src/features/markup/model/correction.ts, src/features/markup/model/session.ts, helper/server/markup-model.ts
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const C = await import(new URL("../src/features/markup/model/correction.ts", import.meta.url).href);
const H = await import(new URL("../helper/server/markup-model.ts", import.meta.url).href);
check("0. a pick's anchors can be made (boxAnchors)", typeof C.boxAnchors === "function");
if (!C.boxAnchors) process.exit(done());

const picked = { what: "the slide of the gundepth R", kind: "part", box: { min: [-1, -2, 0], max: [1, 2, 0.5] }, parts: ["slide"] };
const an = C.boxAnchors(picked);
const onBox = (p) => p.every((v, i) => v >= picked.box.min[i] - 1e-6 && v <= picked.box.max[i] + 1e-6) && p.some((v, i) => v === picked.box.min[i] || v === picked.box.max[i]);
const out = (a) => a.p.reduce((t, v, i) => t + (v - (picked.box.min[i] + picked.box.max[i]) / 2) * a.n[i], 0) > 0;
check("1. a picked thing has anchors, all on its box, each facing out", an.length === 14 && an.every((a) => onBox(a.p) && out(a) && Math.abs(Math.hypot(...a.n) - 1) < 0.01), JSON.stringify(an[0]));

const camera = { location: [0, -5, 1], target: [0, 0, 0], up: [0, 0, 1], rotation_quaternion: [1, 0, 0, 0], rotation_euler: [0, 0, 0], lens: 35, sensor_width: 36, resolution: [1500, 850] };
const take = { time: 1.71, frame: 7, frames: 20, fps: 24, paused: true };
const press = (anchors, more = {}) => ({ kind: "markup-model", model: { name: "gundepth_R" }, corrections: [{ n: 1, sentence: "Marked the slide", words: "finer cross hatch", camera, strokes: [{ id: 1, shape: "loop", role: "mark", screen: [[0, 0], [1, 1]], anchors, camera, take, ...more }] }] });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "marknotes-"));
const save = (b) => { const r = H.markupModelRow(dir, b, new Date()); return { r, data: r.ok ? JSON.parse(fs.readFileSync(path.join(dir, r.extra.data), "utf8")).corrections[0].strokes[0] : null }; };
try {
  const old = save(press(an));
  check("2. anchors alone are enough: the Helper keeps all of them", old.r.ok && old.data.anchors.length === an.length, old.r.error);
  const a = save(press(an, { picked }));
  check("3. the pick and its moment are kept", a.r.ok && a.data.picked?.what === picked.what && a.data.picked.box.max[2] === 0.5 && a.data.take?.frame === 7 && a.data.take.time === 1.71, a.r.error ?? JSON.stringify(a.data?.picked));
  const b = save(press([], { picked })), c = save(press([]));
  check("4. a pick with no anchors is saved; a drawn line with none is refused", b.r.ok && !c.r.ok, `${b.r.error ?? "ok"} / ${c.r.error ?? "ok"}`);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
process.exit(done());
