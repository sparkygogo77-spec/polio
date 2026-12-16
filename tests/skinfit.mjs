#!/usr/bin/env node
/**
 * 🎭 SKINFIT: the sums behind a held thing: what is held and what is not, where the hands go on every gun of the rounds (their
 * parts' real boxes, read off the files), the moves each one shows, the room the three views take, and the two plain people's
 * skins. No browser.
 *
 *   node tests/skinfit.mjs
 */
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { gunFit, heldKind, isHeldRound, moveFor, movesOf, panes, partFile, secondsOf, tour } from "../src/features/models/held/fit.ts";
import { GunState } from "../src/features/play/gunRules.ts";
import { PEOPLE, paintPerson } from "../src/features/skins/people.ts";
import { SIDES, parts, rectOf } from "../src/features/skins/layout.ts";

let fail = 0;
const ok = (c, m, why = "") => { console.log(`${c ? "ok  " : "FAIL"} ${m}${c || !why ? "" : ` (${why})`}`); if (!c) fail++; };
const at = (path) => `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(path)}`;

/* ---- what is held ---- */
const held = [["gundepth_Q", "creatures/gundepth/gundepth_Q.glb", "gun"], ["blockset_C_an94", "creatures/blockset/blockset_C_an94.glb", "gun"], ["arsenal_awm_2_2", "creatures/arsenal/arsenal_awm_2_2.glb", "gun"], ["on_silencer1", "creatures/gun1911b/attach/on_silencer1.glb", "gun"],
  ["arsenal_glove_2", "creatures/arsenal/arsenal_glove_2.glb", "glove"], ["ring_iris", "creatures/rings/ring_iris.glb", "ring"], ["red_lantern_p1a", "lanterns_drill/polish1/red_lantern_p1a.glb", "lantern"], ["red_battery_anim1", "red_battery_final/polish1/red_battery_anim1.glb", "lantern"],
  ["spiderhunt_a", "creatures/spider/behaviours/spiderhunt_a.glb", null], ["mammoth_r3_t1", "creatures/mammoth/mammoth_r3_t1.glb", null], ["ring_forge_light_r2", "kl_assets/ring_forge_light_r2.glb", null], ["godzilla_d02_t1", "creatures/godzilla/godzilla_d02_t1.glb", null]];
for (const [n, p, k] of held) ok(heldKind(n, at(p)) === k, `${n} is ${k ?? "never held"}`, String(heldKind(n, at(p))));
ok(isHeldRound([{ name: "a", url: at(held[0][1]) }, { name: "b", url: at(held[1][1]) }]) && !isHeldRound([{ name: "mammoth", url: at(held[9][1]) }]) && !isHeldRound([]), "a round of guns is a held round, a round of mammoths is not");
ok(partFile(at("creatures/gun1911b/attach/on_sight1.glb")) === at("creatures/gun1911b/attach/attach_sight1.glb") && !partFile(at("creatures/gun1911b/attach/on_fitted.glb")) && !partFile(at(held[0][1])), "an attachment has its own file, the gun with six on has none");

/* ---- the hands: each gun's parts as its file has them [min, max] ---- */
const b = (x0, y0, z0, x1, y1, z1) => ({ min: [x0, y0, z0], max: [x1, y1, z1] });
const GUNS = {
  "1911": [b(-.017, -.005, -.016, .197, .136, .016), { barrel: b(.04, .107, -.007, .197, .121, .007), flash: b(.168, .109, -.004, .178, .119, .005), casing: b(.052, .108, -.006, .075, .12, .006), mag: b(-.016, -.005, -.009, .049, .099, .009), slide: b(-.001, .092, -.012, .195, .136, .012), trigger: b(.064, .073, -.003, .073, .089, .003) }],
  deagle: [b(-.016, -.02, -.018, .27, .15, .018), { barrel: b(.114, .11, -.014, .27, .15, .014), flash: b(.256, .117, -.004, .268, .125, .004), casing: b(.062, .116, -.005, .088, .126, .005), mag: b(-.015, -.02, -.014, .051, .098, .014), slide: b(0, .1, -.016, .248, .149, .016), trigger: b(.073, .055, -.004, .082, .085, .004) }],
  sw1911: [b(-.055, -.04, -.032, .375, .25, .027), { barrel: b(.105, .162, -.018, .375, .198, .018), flash: b(.314, .172, -.008, .333, .188, .008), casing: b(.095, .17, -.01, .147, .19, .01), mag: b(-.01, -.04, -.025, .115, .13, .025), slide: b(0, .15, -.025, .35, .25, .025), trigger: b(.17, .08, -.006, .188, .125, .006) }],
  an94: [b(-.281, -.144, -.043, .844, .231, .091), { barrel: b(.563, .078, -.031, .844, .141, .031), flash: b(.761, .101, -.008, .781, .117, .008), casing: b(.267, .1, -.009, .33, .119, .009), mag: b(.203, -.144, -.031, .337, .075, .031), slide: b(.125, .091, .031, .281, .112, .091), trigger: b(.125, .016, -.008, .138, .063, .008) }],
  awm: [b(-.346, -.102, -.029, .918, .126, .054), { barrel: b(.23, .015, -.02, .918, .057, .02), flash: b(.836, .03, -.006, .848, .042, .006), casing: b(.11, .034, -.006, .178, .046, .006), mag: b(.112, -.062, -.015, .204, .014, .015), slide: b(-.034, .008, -.008, .18, .048, .054), trigger: b(.04, -.036, -.003, .046, -.018, .003) }],
};
for (const [n, [all, p]] of Object.entries(GUNS)) {
  const f = gunFit(all, p), long = n === "an94" || n === "awm";
  ok(f.long === long, `${n}: ${long ? "a rifle" : "a pistol"}`);
  ok(f.grip[0] < p.trigger.min[0] && f.grip[1] < p.trigger.max[1] && f.grip[1] > all.min[1], `${n}: the right fist is behind and under the trigger`, JSON.stringify(f.grip));
  if (!long) ok(f.grip[0] > p.mag.min[0] && f.grip[0] < p.mag.max[0], `${n}: round the magazine, inside the grip`);
  ok(long ? f.off[0] > p.mag.max[0] && f.off[0] < all.max[0] - 0.15 && f.off[0] - f.grip[0] < 0.45 : Math.abs(f.off[0] - f.grip[0]) < 0.05, `${n}: the left one ${long ? "under the barrel, past the magazine, in reach" : "round the same grip"}`, JSON.stringify(f.off));
  ok(f.muzzle[0] >= p.barrel.max[0] - 1e-9 && Math.abs(f.muzzle[1] - (p.flash.min[1] + p.flash.max[1]) / 2) < 1e-9, `${n}: the flash is at the barrel's end`);
  ok(f.sight[1] > all.max[1] - 0.01 && (all.max[0] - all.min[0]) * f.scale > 0.5, `${n}: you look along its top, and it is big enough in the hand`);
}
ok(Math.abs(gunFit(...GUNS["1911"]).scale - 2.6) < 0.06, "the 1911 is drawn as big as it was", String(gunFit(...GUNS["1911"]).scale));

/* ---- its moves ---- */
const gun = movesOf("gun", ["g_idle", "g_fire", "g_fire_last", "g_empty", "g_dry", "g_reload", "g_reload_empty", "g_inspect"]);
ok(gun.map((m) => m.id).join() === "idle,walk,aim,use,reload,g_dry,g_reload_empty,g_inspect", "a gun: idle, walk, aim, fire, reload, then its own", gun.map((m) => m.id).join());
ok(gun[3].label === "Fire" && gun[3].clip === "g_fire" && !gun[3].loop && gun[0].loop, "the shot plays once, the rest goes round");
const glove = movesOf("glove", ["h_open", "h_palm", "h_side", "h_fist", "h_fist_hold", "h_unfist", "h_snap"]), ring = movesOf("ring", ["ring_idle", "ring_power_on", "ring_beam", "ring_fire", "ring_charge", "ring_put_on"]), plain = movesOf("lantern", []);
ok(glove.map((m) => m.label).slice(0, 4).join() === "Idle,Walk,Raise,Fist" && glove.some((m) => m.clip === "h_snap" && m.own), "a gauntlet: raised, a fist, and its snap");
ok(ring.find((m) => m.id === "use").clip === "ring_fire" && ring.find((m) => m.id === "reload").clip === "ring_charge" && ring.find((m) => m.id === "aim").clip === "ring_beam", "a ring: raised it beams, it fires, it charges");
ok(plain.map((m) => m.id).join() === "idle,walk,aim,use" && plain.every((m) => secondsOf(m, 0) > 0.5), "a lantern with no clips still moves: carried, walked with, raised, swung");
ok(tour(gun).map((m) => m.id).join() === "idle,walk,aim,use,use,reload" && tour(gun)[3].aim === false && tour(gun)[4].aim === true, "by itself it fires from the hip, then aimed");
ok(moveFor(gun, "g_inspect")?.id === "g_inspect" && moveFor(gun, "g_fire")?.id === "use" && moveFor(gun, undefined) === null, "a round of moves opens on its own");

/* ---- the three views' room ---- */
/* 🎛 SANDGUN: the big view is yours (or the gun by itself while rating its parts); the other two are square corner boxes on it,
   never on each other; too small a room stacks them as before, nothing over anything */
const hit = (a, c) => a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;
for (const [w, h] of [[1200, 500], [900, 420], [640, 560], [420, 600], [300, 260]]) {
  for (const o of [{}, { main: "alone" }, { alone: "tr", third: "tr" }, { alone: "bl", third: "br" }]) {
    const p = panes(w, h, o), [big, a, b] = p;
    ok(p.length === 3 && new Set(p.map((x) => x.id)).size === 3 && big.id === (o.main ?? "first") && !hit(a, b) && p.every((x) => x.x >= 0 && x.y >= 0 && x.x + x.w <= w + 1 && x.y + x.h <= h + 1 && x.w > 90 && x.h > 90), `${w} by ${h} ${JSON.stringify(o)}: three views, the two small ones apart, none outside`, JSON.stringify(p));
    ok(big.w * big.h > Math.max(a.w * a.h, b.w * b.h) * 2, `${w} by ${h}: the big one is the big one`);
    if (w >= 360 && h >= 240) ok(a.w === a.h && b.w === b.h && big.w === w && big.h === h, `${w} by ${h}: square camera boxes on a view that fills the room`);
  }
}
{ const p = panes(1200, 500); ok(p[1].id === "alone" && p[1].x < 600 && p[1].y < 50 && p[2].id === "third" && p[2].x > 600 && p[2].y < 50, "by itself top left, on you top right"); }

/* ---- a bolt action waits for its bolt; the 1911 keeps its own times ---- */
{
  const s = new GunState(); s.len = { g_fire: 1.87, g_reload: 2.47 };
  s.step(1); const a = s.pull(); s.step(0.5); const early = s.pull(); s.step(1.5); ok(a === "shot" && early === "wait" && s.pull() === "shot", "a bolt action shoots again only when its bolt is home");
  const p = new GunState(); p.step(1); p.pull(); p.step(0.12); ok(p.pull() === "shot", "the 1911 shoots as fast as it did");
}

/* ---- the skins ---- */
const need = parts().flatMap((p) => SIDES.map((s) => rectOf(p, "base", s)));
for (const p of PEOPLE) {
  const { data, info } = await sharp(readFileSync(new URL(`../public/skins/${p.id}.png`, import.meta.url))).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), px = paintPerson(p.id);
  ok(info.width === 64 && info.height === 64 && need.every((r) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (data[(y * 64 + x) * 4 + 3] !== 255) return false; return true; }), `${p.name}: a whole skin, no holes`);
  ok(Buffer.compare(Buffer.from(data), Buffer.from(px)) === 0, `${p.name}: the file is the one painted here`);
}
console.log(fail ? `\n${fail} FAILED` : "\nall green");
process.exit(fail ? 1 : 0);
