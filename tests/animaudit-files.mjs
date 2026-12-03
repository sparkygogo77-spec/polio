#!/usr/bin/env node
/**
 * 🎞 ANIMAUDIT: every clip of a creature file measured as numbers, the way the Builder plays it (no browser, no server).
 *
 * The Builder plays a travelling clip IN PLACE (the `<name>_motion` travel and turn dropped, `guest.ts` inPlaceOf) and
 * moves the creature itself at the clip's own speed (net travel / length). So per clip this prints:
 *   kind      what the brain takes it for (`life.ts` kindOf: move / rest / act / skip)
 *   speed     blocks a second the Builder walks it at (net travel / length)
 *   bend      how far the file's own travel strays from a steady straight line (blocks): the Builder cannot follow it
 *   side      degrees between this clip's travel and the creature's front (it would walk sideways)
 *   slideF    planted feet's speed over the ground in the FILE's own clip, as a share of its speed (model-file sliding)
 *   slideB    the same as the BUILDER plays it (in place + steady speed): higher than slideF = playback's doing
 *   stride    the speed at which the planted feet would stand still (what the walk should be played at)
 *   snap      the largest jump of any part between the last frame and the first (blocks; a loop that pops)
 *   lift      how far the lowest point leaves the ground over the clip (blocks; a hover or a sink)
 *
 *   node tests/animaudit-files.mjs <file.glb> [more.glb] [--json out.json] [--clips a,b]
 */
import { writeFileSync } from "node:fs";
import { loadGlb } from "./lib/glb-read.mjs";
import { kindOf, inPlaceTravel, clipLoops, strideOf } from "../src/features/creatures/life.ts";

const args = process.argv.slice(2);
const jsonAt = args.indexOf("--json"), jsonOut = jsonAt >= 0 ? args.splice(jsonAt, 2)[1] : null;
const clipAt = args.indexOf("--clips"), only = clipAt >= 0 ? new Set(args.splice(clipAt, 2)[1].split(",")) : null;
/* --old: as the Builder played before 🎞 ANIMAUDIT (travel flattened, moved along the creature's one front). */
const oldAt = args.indexOf("--old"), OLD = oldAt >= 0 ? (args.splice(oldAt, 1), true) : false;
const SKIP = /prey|prop|chunk|fish|splash|silk|dragline|web|thread|strand|rope|victim|boat|raft|wall|dock|bubble|blood|ink|egg|brood|baby|nest|fruit|vine|trunk|tree|boulder|snow|wolf|debris|dust|spear/i;
const r2 = (n) => Math.round(n * 100) / 100;
const all = {};

for (const path of args) {
  const { scene, animations, THREE } = await loadGlb(path);
  const file = path.split(/[\\/]/).pop();
  scene.updateMatrixWorld(true);
  let motion = null;
  scene.traverse((o) => { if (!motion && /_motion$/i.test(o.name)) motion = o; });
  if (!motion) { console.log(`${file}: no <name>_motion node`); continue; }
  const mName = THREE.PropertyBinding.sanitizeNodeName(motion.name);
  /* Body parts: meshes under the motion node that are not props. */
  const parts = [];
  motion.traverse((o) => {
    if (!o.isMesh) return;
    for (let p = o; p && p !== motion; p = p.parent) if (SKIP.test(p.name)) return;
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    const corners = [];
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) corners.push(new THREE.Vector3(x, y, z));
    parts.push({ o, corners });
  });
  const v = new THREE.Vector3();
  /** Each part's 8 corners in the motion node's parent frame (the world the creature stands in), at the pose now. */
  const pose = () => { scene.updateMatrixWorld(true); return parts.map((p) => p.corners.map((c) => { v.copy(c).applyMatrix4(p.o.matrixWorld); return [v.x, v.y, v.z]; })); };
  const size = (() => { const b = new THREE.Box3(); for (const p of parts) b.expandByObject(p.o); const s = b.getSize(new THREE.Vector3()); return { h: s.y, l: Math.max(s.x, s.z) }; })();

  const facts = animations.map((c) => {
    const pt = c.tracks.find((k) => k.name === `${mName}.position`), qt = c.tracks.find((k) => k.name === `${mName}.quaternion`), t = pt?.values, n = t ? t.length / 3 : 0;
    if (!OLD) return { name: c.name, duration: c.duration, raw: t && n > 1 ? [t[(n - 1) * 3] - t[0], 0, t[(n - 1) * 3 + 2] - t[2]] : [0, 0, 0], travel: t && n > 1 ? strideOf(pt.times, t, qt?.times, qt?.values).travel : [0, 0, 0] };
    return { name: c.name, duration: c.duration, travel: t && n > 1 ? [t[(n - 1) * 3] - t[0], t[(n - 1) * 3 + 1] - t[1], t[(n - 1) * 3 + 2] - t[2]] : [0, 0, 0] };
  });
  let forward = null, best = 0;
  for (const f of facts) { const far = Math.hypot(f.travel[0], f.travel[2]); if (kindOf(f) === "move" && far > best) { best = far; forward = Math.atan2(f.travel[0], f.travel[2]); } }
  const mostTracks = Math.max(...animations.map((c) => c.tracks.length));
  const rows = [];
  const bodyNode = (() => { let b = null; scene.traverse((o) => { if (!b && /_(root|body)$/i.test(o.name)) b = o; }); return b ?? motion; })();
  const reach = Math.max(0.3, new THREE.Box3().setFromObject(bodyNode).getSize(new THREE.Vector3()).length() * 0.12);
  for (let ci = 0; ci < animations.length; ci++) {
    const clip = animations[ci], f = facts[ci];
    if (only && !only.has(clip.name)) continue;
    const kind = kindOf(f), far = Math.hypot(f.travel[0], f.travel[2]), speed = f.duration > 0 ? far / f.duration : 0;
    const row = { clip: clip.name, kind, len: r2(f.duration), tracks: clip.tracks.length, speed: r2(speed) };
    if (kind === "rest" && !clipLoops(clip.tracks.filter((t) => !t.name.startsWith(mName + ".")).map((t) => ({ name: t.name, values: t.values, size: t.getValueSize() })), reach)) row.once = true;
    if (clip.tracks.length < mostTracks * 0.3) row.thin = true;
    const N = Math.max(8, Math.min(160, Math.round(f.duration * 30)));
    const sample = (c, keepTravel) => {
      const mixer = new THREE.AnimationMixer(scene);
      const a = mixer.clipAction(c); a.play();
      const frames = [], roots = [];
      for (let i = 0; i <= N; i++) {
        mixer.setTime(Math.min(f.duration * (i / N), f.duration - 1e-4));
        frames.push(pose());
        roots.push([motion.position.x, motion.position.y, motion.position.z]);
      }
      mixer.stopAllAction(); mixer.uncacheRoot(scene);
      void keepTravel;
      return { frames, roots };
    };
    const own = sample(clip, true);
    /* The Builder's in-place copy. */
    const k = clip.clone();
    k.tracks = k.tracks.filter((t) => t.name !== `${mName}.quaternion`).map((t) => {
      if (t.name !== `${mName}.position`) return t;
      const qt = clip.tracks.find((x) => x.name === `${mName}.quaternion`); const nt = t.clone(); nt.values = !OLD && kind === "move" ? strideOf(t.times, t.values, qt?.times, qt?.values).sway : inPlaceTravel(t.times, t.values, false); return nt;
    });
    const inPlace = sample(k, false);
    /* bend: the file's travel against a steady straight line. */
    if (far > 0.3) {
      let bend = 0;
      for (let i = 0; i <= N; i++) { const u = i / N, r = own.roots[i], r0 = own.roots[0]; bend = Math.max(bend, Math.hypot(r[0] - r0[0] - (f.raw ?? f.travel)[0] * u, r[2] - r0[2] - (f.raw ?? f.travel)[2] * u)); }
      row.bend = r2(bend);
      if (forward !== null) { let d = Math.abs(Math.atan2(f.travel[0], f.travel[2]) - forward) * 180 / Math.PI; if (d > 180) d = 360 - d; row.side = Math.round(d); }
    }
    /* Ground and feet from the in-place frames: the lowest corner of each part. */
    const low = (fr) => fr.map((corners) => { let m = corners[0]; for (const c of corners) if (c[1] < m[1]) m = c; return m[1]; });
    const lows = inPlace.frames.map(low);
    const floorEach = lows.map((l) => Math.min(...l));
    const ground = Math.min(...floorEach);
    row.lift = r2(Math.max(...floorEach) - ground);
    const tol = Math.max(0.04, size.h * 0.03);
    const dt = f.duration / N;
    /* A foot is a part that comes down to the ground and lifts off it again in this clip (a belly that drags is not). */
    const steps = parts.map((_, p) => { let lo = Infinity, hi = -Infinity; for (const l of lows) { lo = Math.min(lo, l[p]); hi = Math.max(hi, l[p]); } return lo <= ground + tol && hi - lo > tol * 3; });
    row.feet = steps.filter(Boolean).length;
    const slide = (frames, vx, vz) => {
      void 0;
      /* A part is planted on a frame when its lowest corner is at the ground on that frame and the next; its bottom
         face (the 4 lowest corners' middle) should then stand still over the ground. */
      let sum = 0, n = 0, sx = 0, sz = 0;
      const foot = (corners) => { const s = [...corners].sort((a, b) => a[1] - b[1]).slice(0, 4); return [(s[0][0] + s[1][0] + s[2][0] + s[3][0]) / 4, (s[0][2] + s[1][2] + s[2][2] + s[3][2]) / 4]; };
      for (let i = 0; i < N; i++) for (let p = 0; p < parts.length; p++) {
        if (!steps[p] || lows[i][p] > ground + tol || lows[i + 1][p] > ground + tol) continue;
        const a = foot(frames[i][p]), b = foot(frames[i + 1][p]);
        const dx = (b[0] - a[0]) / dt + vx, dz = (b[1] - a[1]) / dt + vz;
        sum += Math.hypot(dx, dz); sx += (b[0] - a[0]) / dt; sz += (b[1] - a[1]) / dt; n++;
      }
      return n ? { mean: sum / n, back: [sx / n, sz / n], n } : null;
    };
    if (kind === "move" && speed > 0.05) {
      const dirOwn = OLD && forward !== null ? [Math.sin(forward), Math.cos(forward)] : [f.travel[0] / far, f.travel[2] / far];
      const sF = slide(own.frames, 0, 0, far / f.duration);
      const sB = slide(inPlace.frames, dirOwn[0] * speed, dirOwn[1] * speed);
      if (sF) row.slideF = r2(sF.mean / speed);
      if (sB) { row.slideB = r2(sB.mean / speed); row.stride = r2(-(sB.back[0] * dirOwn[0] + sB.back[1] * dirOwn[1])); row.planted = Math.round((sB.n / (N * parts.length)) * 100); }
      /* 🎬 ANIMPOLISH: where the planted feet push the body (heading, blocks a second), measured in place: the line and pace a walk should travel. */
      { const sI = slide(inPlace.frames, 0, 0); if (sI) { row.footDir = Math.round(Math.atan2(-sI.back[0], -sI.back[1]) * 180 / Math.PI); row.footSpeed = r2(Math.hypot(sI.back[0], sI.back[1])); } }
    }
    /* snap: last frame against the first, in place. */
    {
      const a = inPlace.frames[0], b = inPlace.frames[N];
      let snap = 0, at = "";
      for (let p = 0; p < parts.length; p++) for (let c = 0; c < 8; c++) { const d = Math.hypot(a[p][c][0] - b[p][c][0], a[p][c][1] - b[p][c][1], a[p][c][2] - b[p][c][2]); if (d > snap) { snap = d; at = parts[p].o.name; } }
      row.snap = r2(snap); if (snap > size.l * 0.03) row.snapAt = at;
      /* the largest move of any part between two frames next to each other (a pop inside the clip), in blocks a second */
      let pop = 0, popAt = "", popT = 0;
      for (let i = 0; i < N; i++) for (let p = 0; p < parts.length; p++) { const x = inPlace.frames[i][p][0], y = inPlace.frames[i + 1][p][0]; const d = Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) / dt; if (d > pop) { pop = d; popAt = parts[p].o.name; popT = i * dt; } }
      row.pop = r2(pop); row.popAt = `${popAt}@${r2(popT)}`;
    }
    rows.push(row);
  }
  all[file] = { size: { h: r2(size.h), l: r2(size.l) }, parts: parts.length, forward: forward === null ? null : Math.round(forward * 180 / Math.PI), rows };
  console.log(`\n== ${file}: ${parts.length} parts, ${r2(size.h)} tall, ${r2(size.l)} long, front ${all[file].forward}°`);
  console.log("clip | kind | len | speed | bend | side | slideF | slideB | stride | planted% | feet | snap | lift | pop");
  for (const r of rows) console.log([r.clip + (r.thin ? " (thin)" : ""), r.kind + (r.once ? " once" : ""), r.len, r.speed, r.bend ?? "", r.side ?? "", r.slideF ?? "", r.slideB ?? "", r.stride ?? "", r.planted ?? "", r.feet, r.snap + (r.snapAt ? ` ${r.snapAt}` : ""), r.lift, `${r.pop} ${r.popAt}`, r.footDir === undefined ? "" : `feet ${r.footDir}° ${r.footSpeed}/s`].join(" | "));
}
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(all, null, 1));
