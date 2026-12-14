/**
 * 🔊 SOUNDEAR: reads each creature's card (the events its animator marked) and writes `cues.json`: which sound belongs to
 * which second of which clip. Run: node src/features/soundear/make/cues.mjs "C:/Users/…/LanternLive/creatures"
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guessCues, momentOf } from "../earRules.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = process.argv[2];
const CARDS = {
  trex: "trex/trex_r3_t3a_a101", kraken: "kraken/kraken_a101", megalodon: "shark/megalodon_a100", godzilla: "godzilla/godzilla_d02_t6", wasp: "wasp/wasp_r2_u1_s2",
  theropod: "theropods/theropod_t6sa_lab_hybrid", bigfoot: "bigfoot/bigfoot_film_r1", cthulhu: "cthulhu/cthulhu_r1_B",
};
const made = JSON.parse(fs.readFileSync(path.join(HERE, "..", "made.json"), "utf8"));
/** [words in the mark, the moment it is], first that fits; per creature before the common ones. */
const OWN = {
  trex: [[/^feel|jaw opens|wind-up|lunge|looks|blinks|weight|hears|freezes|relaxes|still|head (up|down)|back$/, null], [/sound (roar|roar_long)/, "roar"], [/sound (boom|rumble|startle)|huff|sniff|sip|gasp/, "idle"], [/tears|gulps|rubs|sound tear|^bite$/, "eat"]],
  kraken: [[/jet|mantle pulse|\bink\b|shoots back|pumping/i, "jet"], [/spread \(|writhing/, "roar"], [/beak|slam|crushed|pounce|lunges out|caught/i, "attack"], [/breath out|bubbles|touches|twitches/, "idle"], [/./, null]],
  megalodon: [[/burst|bolts|leaves the water|starts the turn/, "burst"], [/jaws shut|snaps|slap|bump|crashes/i, "attack"], [/jaws wide|cruis/, "idle"], [/./, null]],
  godzilla: [[/roar starts/, "roar"], [/beam fires/, "beam"], [/tip fastest/, "attack"], [/blinks/, "idle"], [/./, null]],
  wasp: [[/buzz_loop|buzz_start/, "idle"], [/buzz_angry/, "roar"], [/^hit$|^bite$/, "attack"], [/steps/, "step"], [/whoosh|venom|grab|clack|buzz_stop|touch/, null]],
  theropod: [[/snap/, "attack"], [/roar/, "roar"]],
  bigfoot: [[/howl/, "howl"], [/roar/, "roar"], [/beat/, "beat"], [/knock/, "knock"], [/^hit$|throw/, "attack"], [/ground|step|release/, "step"], [/grab|pick|leave|knees/, null]],
  cthulhu: [[/wings (beat|clap|fold|crack)|second beat/, "wings"], [/screams/, "roar"], [/ground breaks|sea domes|stars kindle/, "call"], [/hits|fists|lands on both|clap|whips|^bite|swat|spits|head bursts|last three/, "attack"], [/foot (falls|lands|comes)|lands$|hand (comes|catches)/, "step"], [/breath in|growl|heaves|ink pours|feelers shoot/, "idle"], [/./, null]],
};
const COMMON = [[/footfall|foot falls|stomp|stamp|foot lands/, "step"], [/hits the ground|thud|last breath/, null], [/snap|\bhit\b|bite/, "attack"], [/hurt|flinch/, "hurt"]];
/** Where the body meets the ground in a death clip: the thud in its sound goes there. */
const FALL = /hits the ground|^ground$|thud|hands fall|goes limp|^dies|last thrash/;

const about0 = momentOf;

/* ---- a walk with no marks: its feet are followed through the clip, and a footfall is where one comes down ---- */
function readGlb(file) {
  const b = fs.readFileSync(file), n = b.readUInt32LE(12);
  return { j: JSON.parse(b.subarray(20, 20 + n).toString("utf8")), bin: b.subarray(28 + n) };
}
const long = ({ j }, name) => Math.max(0, ...(j.animations ?? []).filter((a) => a.name === name).flatMap((a) => a.samplers.map((x) => j.accessors[x.input].max?.[0] ?? 0)));
function footfalls({ j, bin }, name) {
  const an = (j.animations ?? []).find((a) => a.name === name);
  if (!an) return [];
  const read = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], k = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return Float32Array.from({ length: a.count * k }, (_, q) => bin.readFloatLE(o + q * 4)); };
  const up = new Map(), tracks = new Map();
  j.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => up.set(c, i)));
  for (const c of an.channels) if (c.target.path !== "scale") tracks.set(`${c.target.node}/${c.target.path}`, { t: read(an.samplers[c.sampler].input), v: read(an.samplers[c.sampler].output) });
  const at = (node, what, time) => {
    const tr = tracks.get(`${node}/${what}`), k = what === "rotation" ? 4 : 3;
    if (!tr) return j.nodes[node][what] ?? (k === 4 ? [0, 0, 0, 1] : [0, 0, 0]);
    let i = 0; while (i < tr.t.length - 2 && tr.t[i + 1] <= time) i++;
    const u = Math.max(0, Math.min(1, (time - tr.t[i]) / ((tr.t[i + 1] ?? tr.t[i] + 1) - tr.t[i]))), a = tr.v.subarray(i * k, i * k + k), c = tr.v.subarray(Math.min(i + 1, tr.t.length - 1) * k, Math.min(i + 1, tr.t.length - 1) * k + k);
    const sgn = k === 4 && a[0] * c[0] + a[1] * c[1] + a[2] * c[2] + a[3] * c[3] < 0 ? -1 : 1, m = Array.from(a, (x, q) => x + (sgn * c[q] - x) * u);
    if (k === 4) { const l = Math.hypot(...m); return m.map((x) => x / l); }
    return m;
  };
  const turn = ([x, y, z, w], [a, b, c]) => { const ix = w * a + y * c - z * b, iy = w * b + z * a - x * c, iz = w * c + x * b - y * a, iw = -x * a - y * b - z * c; return [ix * w - iw * x - iy * z + iz * y, iy * w - iw * y - iz * x + ix * z, iz * w - iw * z - ix * y + iy * x]; };
  const high = (node, time) => { let p = [0, 0, 0]; for (let n = node; n !== undefined; n = up.get(n)) { const s = j.nodes[n].scale ?? [1, 1, 1], t = at(n, "translation", time); p = turn(at(n, "rotation", time), p.map((x, i) => x * s[i])).map((x, i) => x + t[i]); } return p[1]; };
  const end = Math.max(...[...tracks.values()].map((x) => x.t.at(-1))), N = Math.round(end * 48), out = [];
  for (const [i, n] of j.nodes.entries()) {
    if (!/(^|_)foot_?(l|r|left|right)$/i.test(n.name ?? "")) continue;
    const y = Array.from({ length: N }, (_, f) => high(i, (f / N) * end)), lo = Math.min(...y), hi = Math.max(...y), line = lo + (hi - lo) * 0.18;
    if (hi - lo < 1e-3) continue;
    for (let f = 0; f < N; f++) if (y[f] <= line && y[(f + N - 1) % N] > line) out.push(Math.round((f / 48) * 100) / 100);
  }
  return out.sort((a, b) => a - b);
}

const out = {};
for (const [thing, file] of Object.entries(CARDS)) {
  const card = JSON.parse(fs.readFileSync(path.join(ROOT, `${file}.card.json`), "utf8")), fps = card.fps || 24, has = (m) => !!made[`${thing}/${m}`];
  const glb = readGlb(path.join(ROOT, `${file}.glb`));
  out[thing] = {};
  for (const clip of card.clips) {
    const e = clip.events, marks = [];
    if (Array.isArray(e)) for (const x of e) { if (Array.isArray(x)) marks.push([String(x[1]), x[0] / fps]); }
    else for (const [w, at] of Object.entries(e ?? {})) for (const a of [at].flat()) marks.push([w, thing === "bigfoot" ? a : a / fps]);
    const seconds = Number(clip.seconds) || long(glb, clip.name) || 4, feet = about0(clip.name) === "step" ? footfalls(glb, clip.name) : [];
    const guess = feet.length ? feet.map((t) => ["step", t]) : guessCues(clip.name, seconds);
    const about = momentOf(clip.name), cues = [];
    if (about === "death") {
      const fall = marks.find(([w]) => FALL.test(w)), hit = made[`${thing}/death`].hit;
      cues.push(["death", fall && Math.abs(fall[1] - hit) < 1.2 ? fall[1] : hit]);
    } else {
      if (about === "hurt") cues.push(["hurt", marks.find(([w]) => /hit|hurt|flinch/i.test(w))?.[1] ?? 0.04]);
      for (const [w, at] of marks) {
        const rule = [...(OWN[thing] ?? []), ...COMMON].find(([re]) => re.test(w));
        const m = rule?.[1];
        if (!m || !has(m) || (about === "hurt" && (m === "attack" && at < 0.5))) continue;
        /* one sound per moment: marks of one instant ("snap", "jaws shut") are the same bite */
        if (!cues.some(([n, t]) => n === m && Math.abs(t - at) < (m === "beat" ? 0.1 : m === "step" ? 0.2 : 0.35))) cues.push([m, at]);
      }
      if (!cues.some(([m]) => m !== "step") || (about && about !== "step" && !cues.length)) { const was = cues.map(([m]) => m); for (const c of guess) if (has(c[0]) && !was.includes(c[0])) cues.push(c); }
    }
    const last = seconds - 0.02;
    /* a walk that ends on the foot it starts with has that footfall once */
    const keep = cues.filter(([m, t], i) => !(clip.loop && t >= last && cues.some(([n, s], j) => j !== i && n === m && s < 0.05))).map(([m, t]) => [m, Math.round(Math.min(t, last) * 100) / 100]).sort((a, b) => a[1] - b[1]);
    if (keep.length) out[thing][clip.name] = keep;
  }
}
fs.writeFileSync(path.join(HERE, "..", "cues.json"), `{\n${Object.entries(out).map(([t, c]) => ` ${JSON.stringify(t)}: {\n${Object.entries(c).map(([n, q]) => `  ${JSON.stringify(n)}: ${JSON.stringify(q)}`).join(",\n")}\n }`).join(",\n")}\n}\n`);
for (const [t, c] of Object.entries(out)) console.log(t, Object.keys(c).length, "clips", JSON.stringify(c).length);
