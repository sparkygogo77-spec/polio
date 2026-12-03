#!/usr/bin/env node
/**
 * 🕷 SPIDERACT: the sandbox brain never picks a cave clip by itself (J, 3 Dec on spider_orb: "oh my?" with the spider on
 * its back, legs up; "what the hell is it climbing"; "its eating cows the weird way"), and the spider eats as it walks.
 *   1. `factsOf` reads a clip's climb, tip and props off its tracks;
 *   2. sortClips leaves out a sleep planned up a cave wall (tips past 75° and climbs), a tour that climbs onto the ceiling,
 *      a wake that starts on the ceiling, and a kill that moves its prey cow; the walk, idle and feed stay;
 *   3. with J's real spider_orb.glb (if this PC has it): no clip the brain can pick tips the body over 75° or moves the cow,
 *      and the feed layer is still there to eat with;
 *   4. the stage's eat goes on the move: life.ts's eat walks at the slowest move with the eat clip on top (source check).
 *
 *   node tests/spideract-life.mjs
 *
 * Red on base: life.ts has no factsOf / needsPlace; the eat action rests.
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const L = await import("../src/features/creatures/life.ts");
const ok1 = typeof L.factsOf === "function" && typeof L.needsPlace === "function";
check("1. life.ts reads a clip's climb, tip and props (factsOf, needsPlace)", ok1);
if (!ok1) process.exit(done());

/* Quaternion keys (x,y,z,w) for a tip about x by a degrees. */
const tip = (deg) => { const h = (deg * Math.PI) / 360; return [Math.sin(h), 0, 0, Math.cos(h)]; };
const track = (name, rows) => ({ name, values: Float32Array.from(rows.flat()) });
const clip = (name, duration, tracks) => ({ name, duration, tracks });
const M = "spider_motion", B = "spider_root", COW = "spider_prey_cow";
const clips = [
  clip("spider_walk", 6, [track(`${M}.position`, [[0, 0, 0], [0, 0, -24], [0, 0, -48]]), track(`${B}.quaternion`, [tip(0), tip(3), tip(0)])]),
  clip("spider_idle", 4, [track(`${B}.quaternion`, [tip(0), tip(2)])]),
  clip("spider_sleep_hall", 20, [track(`${M}.position`, [[0, 0, 0], [0, 30, -20], [-8, 44, -50]]), track(`${B}.quaternion`, [tip(0), tip(90), tip(175)])]),
  clip("spider_travel_tour", 28, [track(`${M}.position`, [[0, 0, 0], [0, 15, 10], [3, 30, 20]]), track(`${B}.quaternion`, [tip(0), tip(90), tip(170)])]),
  clip("spider_wake_pounce", 6, [track(`${M}.position`, [[0, 0, 0], [5, -6, 1], [12, -13, 4]]), track(`${B}.quaternion`, [tip(0), tip(24), tip(0)])]),
  clip("spider_kill_snare_wrap", 22, [track(`${B}.quaternion`, [tip(0), tip(0)]), track(`${COW}.position`, [[0, -50, 0], [0, 0, -3], [0, 0, -3]])]),
  clip("spider_layer_fangs_feed", 1.5, [track("spider_fang_L.quaternion", [tip(0), tip(20), tip(0)])]),
];
const facts = clips.map((c) => L.factsOf(c, M, B, [COW]));
const by = Object.fromEntries(facts.map((f) => [f.name, f]));
check("1b. facts: the hall sleep climbs 44 and tips 175°, the kill moves its cow, the walk stays flat and upright",
  by.spider_sleep_hall.rise === 44 && by.spider_sleep_hall.tilt === 175 && by.spider_kill_snare_wrap.props === true && by.spider_walk.rise === 0 && by.spider_walk.tilt <= 3,
  JSON.stringify(facts.map(({ name, rise, tilt, props }) => ({ name, rise, tilt, props }))));
const sort = L.sortClips(facts);
const all = [...sort.moves, ...sort.rests, ...sort.acts];
check("2. the brain's own picks: walk, idle and the feed; no hall sleep, tour, ceiling wake or cow kill",
  sort.moves.join() === "spider_walk" && sort.rests.join() === "spider_idle" && sort.acts.join() === "spider_layer_fangs_feed" && !all.some((n) => /sleep_hall|tour|wake|kill/.test(n)),
  JSON.stringify(sort));

/* 3. J's real file, read straight from the .glb (its motion, body and cow tracks). */
const FILE = join(homedir(), "Documents", "LanternLive", "creatures", "spider", "orb", "spider_orb.glb");
if (existsSync(FILE)) {
  const b = readFileSync(FILE), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString("utf8")), bin = b.subarray(20 + n + 8);
  const read = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], comp = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
    const size = a.componentType === 5126 ? 4 : a.componentType === 5122 || a.componentType === 5123 ? 2 : 1, stride = v.byteStride || comp * size, off = (v.byteOffset || 0) + (a.byteOffset || 0);
    const out = new Float32Array(a.count * comp);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < comp; c++) {
      const p = off + k * stride + c * size;
      out[k * comp + c] = a.componentType === 5126 ? bin.readFloatLE(p) : a.componentType === 5122 ? Math.max(-1, bin.readInt16LE(p) / 32767) : a.componentType === 5120 ? Math.max(-1, bin.readInt8(p) / 127) : bin.readUInt16LE(p) / 65535;
    }
    return out;
  };
  const names = j.nodes.map((x) => x.name);
  const cows = names.filter((x) => /_prey/.test(x));
  const real = j.animations.map((an) => {
    let dur = 0;
    const tracks = [];
    for (const ch of an.channels) {
      const s = an.samplers[ch.sampler], t = read(s.input);
      dur = Math.max(dur, t[t.length - 1]);
      const nm = names[ch.target.node];
      if (nm === M || nm === B || cows.includes(nm) || /fang/.test(nm)) tracks.push({ name: `${nm}.${ch.target.path === "rotation" ? "quaternion" : ch.target.path === "translation" ? "position" : "scale"}`, values: read(s.output) });
    }
    return L.factsOf({ name: an.name, duration: dur, tracks }, M, B, cows);
  });
  const rs = L.sortClips(real), picks = [...rs.moves, ...rs.rests, ...rs.acts];
  const bad = real.filter((f) => picks.includes(f.name) && ((f.tilt > 75 && f.rise > 1.5) || f.props));
  check("3. J's spider_orb.glb: nothing the brain picks by itself tips onto a wall or moves the cow; walk, idle and feed stay",
    !bad.length && picks.includes("spider_walk") && picks.includes("spider_idle") && picks.includes("spider_layer_fangs_feed"),
    `picks ${picks.join(" ")}; left out ${real.filter((f) => !picks.includes(f.name)).map((f) => `${f.name}(${f.rise}/${f.tilt}°${f.props ? "/cow" : ""})`).join(" ")}`);
} else console.log("  --   3. skipped: no spider_orb.glb on this PC");

/* 4. The stage eats on the move (source check of the stage's life part). */
const src = readFileSync(new URL("../src/features/models/stage/life.ts", import.meta.url), "utf8");
const eat = src.match(/function eatOnTheMove[\s\S]*?\n}/)?.[0] ?? "";
check("4. the stage's eat walks on at the slowest move with the eat clip on top, and keeps feeding while it walks",
  /lifeMove\(slow\)/.test(eat) && /layerClip\(e\)/.test(eat) && /case "eat":[\s\S]{0,400}eatOnTheMove/.test(src) && /L\.eat\.left -= t/.test(src));

process.exit(done());
