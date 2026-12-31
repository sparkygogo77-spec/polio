#!/usr/bin/env node
/**
 * 🌫 SANDREAL3 (coordinator 83, 11 Dec 2026; J: "the first person lab is seperate from the other sandbox, import it into
 * the other sandbox"; "my lantern models are acting like mobs lol"; "my size and all these settings should autosave for
 * me"). No page: the sandbox's own code in Node.
 *
 *   node tests/sandreal3.mjs
 *
 * A. Lanterns, rings and items are told from creatures by name and file (a croc, Godzilla, a spider crab are not items).
 * B. A lantern in the sandbox has no mind: 20 s on, it says nothing over itself and has not moved; a creature beside it
 *    still lives (base: "curious → wander", "keeps with its kind → follow").
 * C. A model's pace and glow are kept per file the moment they change, and come back (size was already kept).
 * D. The first-person lab rides on the creature sandbox's Play: its rig takes the sandbox's rider slot, reads the
 *    player's feet and look from the sandbox's player, and the sandbox's own hand steps aside while it rides.
 *
 * Covers: src/features/creatures/behave.ts, src/features/creatures/guest.ts, src/features/creatures/sizes.ts, src/features/models/stage/labride.ts
 */
import "./lib/node-ts.mjs";
import { withParts } from "./stagesplit-src.mjs";
import * as THREE from "three";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { loadGlb } from "./lib/glb-read.mjs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
globalThis.self = globalThis;
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.window ??= { setTimeout, clearTimeout, addEventListener() {}, removeEventListener() {}, localStorage: globalThis.localStorage };
const B = await import("../src/features/creatures/behave.ts");
const G = await import("../src/features/creatures/guest.ts");
const S = await import("../src/features/creatures/sizes.ts");

/* A */
{
  const items = [["dark", "/models/dark_lantern.glb"], ["red_lantern_t2", "lanterns/red_lantern_t2.glb"], ["classic_lantern_p1", ""], ["ring_construct", ""], ["x", "http://127.0.0.1:47821/projects/model?project=lanterns&path=lanterns%2Fblue_lantern_p3.glb"], ["trident_tool", ""]];
  /* J's whole library sits in Documents/LanternLive and the Helper's project is "lanterns": folders never make an item */
  const beasts = [["croc_r3_t1", "C:\\Users\\J\\Documents\\LanternLive\\creatures\\croc\\croc_r3_t1.glb"], ["godzilla_d02_t5", "http://127.0.0.1:47821/projects/model?project=lanterns&path=creatures%2Fgodzilla%2Fgodzilla_d02_t5.glb"], ["crab5_reef", "creatures/spidercrab/takes_r5/crab5_reef.glb"], ["spider_orb", ""], ["theropod_t6p_lab_hybrid", ""], ["string_worm", ""], ["kraken", "kraken_t6.glb"]];
  const wrong = [...items.filter(([n, u]) => !B.isItem(n, u)), ...beasts.filter(([n, u]) => B.isItem(n, u))].map(([n, u]) => `${n} ${u}`);
  check("A. lanterns, rings and items are told from creatures by name and file", wrong.length === 0, wrong.length ? `wrong: ${wrong.join(", ")}` : `${items.length} items, ${beasts.length} creatures`);
}

/* B */
{
  const lanternFile = new URL("../public/models/dark_lantern.glb", import.meta.url);
  const croc = join(homedir(), "Documents", "LanternLive", "creatures", "croc", "croc_r3_t1.glb");
  if (!existsSync(lanternFile)) console.log("B. skipped: no public/models/dark_lantern.glb");
  else {
    const ground = () => 0;
    const lg = await loadGlb(lanternFile);
    const lantern = new G.Guest("l", "dark_lantern", "/models/dark_lantern.glb", lg.scene, lg.animations, true, 0, 3, false);
    new THREE.Scene().add(lantern.root);
    lantern.place(5, 5, ground);
    const from = lantern.base.clone();
    const said = new Set();
    let beast = null, beastSaid = new Set();
    if (existsSync(croc)) { const cg = await loadGlb(croc); beast = new G.Guest("c", "croc_r3_t1", "creatures/croc/croc_r3_t1.glb", cg.scene, cg.animations, true, 0, 4, false); new THREE.Scene().add(beast.root); beast.place(-10, 0, ground); }
    for (let i = 0; i < 20 * 30; i++) {
      lantern.step(1 / 30, ground); said.add(lantern.thinks());
      if (beast) { beast.step(1 / 30, ground); beastSaid.add(beast.thinks()); }
    }
    const moved = lantern.base.distanceTo(from);
    check("B. a lantern has no mind (says nothing, never moves); a creature beside it still lives",
      lantern.item && !lantern.auto && [...said].every((t) => t === "") && moved < 0.01 && (!beast || (!beast.item && [...beastSaid].some((t) => t && t !== "waking up"))),
      `lantern: item ${lantern.item}, says ${JSON.stringify([...said])}, moved ${moved.toFixed(3)} · croc: ${beast ? [...beastSaid].slice(0, 3).join(" | ") : "no file here"}`);
  }
}

/* C */
{
  const url = "http://127.0.0.1:47821/projects/model?project=lanterns&path=creatures%2Ftheropods%2Ftheropod_t6p_lab_hybrid.glb";
  S.saveSize(url, 2.5); S.saveSetting(url, "pace", 0.6); S.saveSetting(url, "glow", 1.8);
  const other = "creatures/theropods/theropod_t6p_lab_hybrid.glb";
  const back = { size: S.savedSize(other), ...S.savedSettings(other) };
  S.saveSetting(url, "pace", 1);
  check("C. a model's size, pace and glow are kept per file the moment they change, and come back (1 forgets)",
    back.size === 2.5 && back.pace === 0.6 && back.glow === 1.8 && S.savedSettings(other).pace === undefined && S.savedSettings(other).glow === 1.8,
    `kept ${JSON.stringify(back)} · pace set back to 1: ${JSON.stringify(S.savedSettings(other))}`);
}

/* D */
{
  const R = await import("../src/features/models/stage/labride.ts");
  const fake = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), isDirty: false, flyer: { feet: 10, player: { x: 3, y: 11.62, z: -4, pitch: 0.4 } } };
  const host = R.labHost.call(fake);
  const rider = { view3() {}, overlay() {} };
  host.rider = rider;
  const rides = R.labRider.call(fake) === rider && fake.isDirty;
  host.input.pitch = 0;
  const feet = host.player.pos;
  host.rider = null;
  const off = R.labRider.call(fake) === null;
  /* the sandbox's draw and hand read the rider (viewer.ts draw, flycam.ts playDress / chargeFrame); its panel left the bar on 19 Dec (HOTBARINV, "remove FpLab/ViewBar clutter"): Held alone is the way in */
  const { readFileSync } = await import("node:fs");
  const viewer = withParts(new URL("../", import.meta.url), "src/features/models/viewer.ts"), fly = readFileSync(new URL("../src/features/models/stage/flycam.ts", import.meta.url), "utf8"), bar = readFileSync(new URL("../src/features/models/ViewBar.tsx", import.meta.url), "utf8");
  const wired = /rider\.view3\(this\.camera\)/.test(viewer) && /rider\?\.overlay\(this\.renderer\)/.test(viewer) && /kit\.show\(playing && !this\.labRider\(\)\)/.test(fly) && /st\.flyer\.hand = true;\s*setHand\(true\)/.test(bar) && !/<LabPanel/.test(bar);
  check("D. the first-person lab rides on the creature sandbox's Play (rider slot, the player's feet and look; its hand steps aside)",
    rides && off && fake.flyer.player.pitch === 0 && feet[0] === 3 && Math.abs(feet[1] - 10) < 1e-9 && feet[2] === -4 && wired,
    `rides ${rides} · feet ${feet.map((v) => v.toFixed(2)).join(",")} · pitch levelled ${fake.flyer.player.pitch} · off ${off} · drawn, hand and panel wired ${wired}`);
}

process.exit(done());
