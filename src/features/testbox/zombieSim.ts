/**
 * 🧟 ZOMBIESAND: the zombies words of a game test (handovers/open/zombiemod/words.md) played in the Test box, tick by
 * tick, with no game. The game plays the same files with its ScriptRunner; every number here comes from
 * `src/features/zombies/rules.ts` and `zombies.json`, so a slider J moves changes both the same way.
 *
 * One tick: the steps (`step`), then one game tick of 0.05 s (`tick`), then the checks (`check`). Zombies are bodies
 * that walk at their exact speed (blocks a second) toward the stand-in, slide along walls, keep 0.6 apart, go to the
 * nearest window from outside, tear a board off every `tear_every` s and climb through once none are left.
 *
 * Imports only rules.ts (with its extension), so Node 24 runs it directly (tests/testbox-zombies.mjs).
 */
import * as R from "../zombies/rules.ts";

type Vec3 = [number, number, number];
type Box = { from: Vec3; to: Vec3; block: string };
type AnyStep = { do: string; [k: string]: unknown };
type AnyCheck = { at: number | "end"; what: string; [k: string]: unknown };
type Mode = string;

/** The zombies words a script may use: a script with any of them gets a zombies game. */
export const ZOMBIE_STEPS = ["round_start", "spawner", "spawn_zombie", "roll", "fire_at", "fire", "reload", "noise", "repair", "buy", "kill", "kill_all"];
export const ZOMBIE_CHECKS = ["round_is", "zombies_total", "spawned_is", "alive_at_most", "spawn_gap_at_least", "tier_share", "speeds_in_band", "speeds_differ", "speed_between", "tier_is", "arrives_sooner", "damage_was", "mob_dead", "points_is", "boards_left", "tear_gaps_at_least", "climbed_in", "player_down", "player_hp", "ammo", "slide_locked", "clip_order", "faced_toward", "never_float", "never_inside", "drops_is"];
export const usesZombies = (script: { steps?: AnyStep[]; checks?: AnyCheck[] }) =>
  (script.steps ?? []).some((s) => ZOMBIE_STEPS.includes(s.do)) || (script.checks ?? []).some((c) => ZOMBIE_CHECKS.includes(c.what));

export const ZOMBIE_HEIGHT = 1.95;
const HALF = 0.3;
const DT = 0.05;
const EYE = 1.62;
/** Where `fire_at` aims on a part: a share of the zombie's height (inside the part's band from rules' partAt). */
const AIM: Record<string, number> = { head: 0.89, body: 0.57, leg_l: 0.18, leg_r: 0.18 };

export type ZombieBody = {
  name: string; p: Vec3; yaw: number; tier: R.Tier; speed: number; clip: string; body: R.Body; alive: boolean;
  idle: boolean; rise: number; swipeCd: number; phase: "go" | "tear" | "climb" | "chase"; window: number; tearT: number;
  started: number; arrived: number; moved: number[]; lastDamage: number | null; round: number; lastY: number;
};
type Window = { at: Vec3; c: Vec3; boards: number; tears: number[]; inward: [number, number] };
/** What a frame shows of the game. */
export type ZombieView = { round: number; points: number; hp: number; down: boolean; mag: number; reserve: number; alive: number; boards: { at: Vec3; boards: number }[] };
export type ZombieMob = { name: string; id: string; p: Vec3; alive: boolean; held: boolean; thrown: boolean; speed: number; yaw: number; tier: string; crawl: boolean; rise: number };

const r2 = (n: number) => Math.round(n * 100) / 100;
const vec = (v: unknown): Vec3 | null => (Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === "number") ? (v as Vec3) : null);
const numOf = (o: { [k: string]: unknown }, k: string, d: number) => (typeof o[k] === "number" ? (o[k] as number) : d);
const strOf = (o: { [k: string]: unknown }, k: string, d = "") => (typeof o[k] === "string" ? (o[k] as string) : d);
/** Minecraft's yaw toward a direction (0 faces +z, -90 faces +x). */
export const yawToward = (dx: number, dz: number) => (Math.atan2(-dx, dz) * 180) / Math.PI;
const angleGap = (a: number, b: number) => { const d = (((a - b) % 360) + 540) % 360 - 180; return Math.abs(d); };

/**
 * One zombies game for one test. `standin` is read through a getter (the stand-in does not move in the zombies tests,
 * but the box's other words might move it).
 */
export function zombieWorld(scene: Box[], N: R.ZombieNumbers, standin: () => Vec3, mode: Mode, holds: string) {
  const G = N.start_gun;
  /** The block at a spot: the last scene box that holds it (later boxes overwrite, as the game places them). */
  const blockAt = (x: number, y: number, z: number): string | null => {
    const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
    for (let i = scene.length - 1; i >= 0; i--) {
      const b = scene[i]!;
      if (bx >= Math.min(b.from[0], b.to[0]) && bx <= Math.max(b.from[0], b.to[0]) && by >= Math.min(b.from[1], b.to[1]) && by <= Math.max(b.from[1], b.to[1]) && bz >= Math.min(b.from[2], b.to[2]) && bz <= Math.max(b.from[2], b.to[2])) return b.block;
    }
    return null;
  };
  const windows: Window[] = [];
  for (const b of scene) {
    if (!/zm_window$/.test(b.block)) continue;
    for (let x = Math.min(b.from[0], b.to[0]); x <= Math.max(b.from[0], b.to[0]); x++)
      for (let y = Math.min(b.from[1], b.to[1]); y <= Math.max(b.from[1], b.to[1]); y++)
        for (let z = Math.min(b.from[2], b.to[2]); z <= Math.max(b.from[2], b.to[2]); z++) {
          const c: Vec3 = [x + 0.5, y, z + 0.5], s = standin();
          const dx = s[0] - c[0], dz = s[2] - c[2];
          /* Inward: along the axis the stand-in is further off on (the wall's normal). */
          const inward: [number, number] = Math.abs(dx) >= Math.abs(dz) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dz) || 1];
          windows.push({ at: [x, y, z], c, boards: N.barricade.boards, tears: [], inward });
        }
  }
  const windowAt = (t: Vec3 | null) => (t ? windows.find((w) => w.at[0] === Math.floor(t[0]) && w.at[1] === Math.floor(t[1]) && w.at[2] === Math.floor(t[2])) ?? null : null);
  /** Solid for a body: any block but air and water, a window only while it has boards. */
  const solid = (x: number, y: number, z: number) => {
    const b = blockAt(x, y, z);
    if (!b || /(^|:)(air|water|cave_air|void_air)$/.test(b)) return false;
    if (/zm_window$/.test(b)) return (windowAt([x, y, z])?.boards ?? 0) > 0;
    return true;
  };
  /** Whether a zombie's box at (x, y, z) fits (its four corners, at the knees and the chest). */
  const fits = (x: number, y: number, z: number) => {
    for (const h of [0.1, 1.0, 1.8]) for (const [ox, oz] of [[-HALF, -HALF], [HALF, -HALF], [-HALF, HALF], [HALF, HALF]] as const) if (solid(x + ox * 0.999, y + h, z + oz * 0.999)) return false;
    return true;
  };
  /** The top of the ground under a spot, at or below its feet (plus a step). */
  const floorUnder = (x: number, y: number, z: number) => {
    for (let yy = Math.floor(y + 0.6); yy > Math.floor(y) - 40; yy--) if (solid(x, yy - 0.5, z)) return yy;
    return -Infinity;
  };

  let quietRand = R.seeded(1);
  let d: R.Director | null = null;
  const quietRound = 1;
  const round = () => d?.round ?? quietRound;
  const rand = () => (d ? d.rand() : quietRand());
  const spawners: Vec3[] = [];
  const zs: ZombieBody[] = [];
  const rolls: R.ZombieRoll[] = [];
  const player = R.freshPlayer(N);
  let points = N.points.start, boardPoints = 0;
  const gun = { mag: G.magazine, reserve: G.reserve, locked: false, refire: 0, reload: null as null | { left: number; total: number; clips: string[]; played: string[] }, lastClips: [] as string[] };
  const spawnTicks: number[] = [];
  let tickNow = 0, mostAlive = 0, mostFloat = 0, mostInside = 0;
  const fired = new Map<AnyStep, number>();
  let legSide = 0;

  const alive = () => zs.filter((z) => z.alive);
  const zombie = (name: string) => zs.find((z) => z.name === name) ?? null;
  const nearWindow = (p: Vec3) => {
    let best = -1, bd = Infinity;
    windows.forEach((w, i) => {
      const s = standin();
      const out = ((p[0] - w.c[0]) * w.inward[0] + (p[2] - w.c[2]) * w.inward[1]) < 0 && ((s[0] - w.c[0]) * w.inward[0] + (s[2] - w.c[2]) * w.inward[1]) > 0;
      const dd = Math.hypot(p[0] - w.c[0], p[2] - w.c[2]);
      if (out && dd < bd) { bd = dd; best = i; }
    });
    return best;
  };
  const make = (name: string, at: Vec3, roll: R.ZombieRoll, hp: number, idle: boolean, yaw: number | null, r: number): ZombieBody => {
    const s = standin();
    const w = nearWindow(at);
    const z: ZombieBody = {
      name, p: [at[0], at[1], at[2]], yaw: yaw ?? yawToward(s[0] - at[0], s[2] - at[2]), tier: roll.tier, speed: roll.speed, clip: roll.clip,
      body: R.freshBody(hp, N), alive: true, idle, rise: Math.round(N.zombie.rise_s / DT), swipeCd: 0, phase: w >= 0 ? "go" : "chase", window: w, tearT: 0,
      started: -1, arrived: -1, moved: [], lastDamage: null, round: r, lastY: at[1],
    };
    zs.push(z);
    return z;
  };
  /** A zombie dies as the game counts it: the team's points, maybe a power-up, maybe the round's end. */
  const die = (z: ZombieBody, pts: number) => {
    if (!z.alive) return;
    z.alive = false;
    if (d) R.zombieDied(d, N, pts);
  };
  /** A sound: zombies within `loud` turn to it, and the idle ones wake. */
  const noise = (at: Vec3, loud: number) => {
    for (const z of alive()) {
      if (z.rise > 0) continue;
      if (Math.hypot(z.p[0] - at[0], z.p[1] - at[1], z.p[2] - at[2]) > loud) continue;
      z.yaw = yawToward(at[0] - z.p[0], at[2] - z.p[2]);
      z.idle = false;
    }
  };
  const shoot = (z: ZombieBody, part: R.Part) => {
    const s = standin(), eye: Vec3 = [s[0], s[1] + EYE, s[2]];
    const hit: Vec3 = [z.p[0], z.p[1] + (z.body.crawling ? 0.3 : AIM[part]! * ZOMBIE_HEIGHT), z.p[2]];
    const dist = Math.hypot(hit[0] - eye[0], hit[1] - eye[1], hit[2] - eye[2]);
    const dmg = R.damageAt(dist, G, part === "head");
    z.lastDamage = dmg;
    const r = R.shotOn(z.body, part, dmg, N);
    points += r.points;
    if (r.legsLost) { const c = R.withTier("crawl", rand, N); z.tier = "crawl"; z.speed = c.speed; z.clip = c.clip; }
    if (r.killed) die(z, r.points);
    noise(s, G.sound_range_blocks);
  };

  const step = (s: AnyStep, t: number): boolean => {
    switch (s.do) {
      case "round_start": {
        const o = R.newDirector(N, numOf(s, "players", 1), numOf(s, "seed", 1), numOf(s, "round", 1));
        d = o.d;
        d.alive = alive().length;
        boardPoints = 0;
        return true;
      }
      case "spawner": { const v = vec(s.target); if (v) spawners.push(v); return true; }
      case "roll": {
        const rr = R.seeded(numOf(s, "seed", 1)), n = numOf(s, "n", 1), r = numOf(s, "round", round());
        for (let i = 0; i < n; i++) rolls.push(R.rollZombie(r, rr, N));
        return true;
      }
      case "spawn_zombie": {
        const at = vec(s.target);
        if (!at) return true;
        const n = numOf(s, "n", 1), cols = Math.max(1, numOf(s, "cols", 1)), name = strOf(s, "mob", "z");
        for (let i = 0; i < n; i++) {
          const r = numOf(s, "round", round());
          const tier = strOf(s, "tier");
          const roll = tier ? R.withTier(tier as R.Tier, rand, N) : R.rollZombie(r, rand, N);
          if (typeof s.speed === "number") roll.speed = s.speed;
          const p: Vec3 = [at[0] + Math.floor(i / cols), at[1], at[2] + (i % cols)];
          make(n > 1 ? `${name}_${i + 1}` : name, p, roll, R.health(r, N), numOf(s, "idle", 0) === 1, typeof s.yaw === "number" ? s.yaw : null, r);
          if (d) d.alive += 1;
        }
        return true;
      }
      case "fire_at": {
        const z = zombie(strOf(s, "mob"));
        if (!z || !z.alive) return true;
        const part = strOf(s, "part", "body"), n = numOf(s, "n", 1);
        for (let i = 0; i < n && z.alive; i++) {
          const p: R.Part = part === "legs" ? (legSide++ % 2 === 0 ? "leg_l" : "leg_r") : (["head", "body", "leg_l", "leg_r"].includes(part) ? part : "body") as R.Part;
          shoot(z, p);
        }
        return true;
      }
      case "fire": {
        if (!/pistol_1911/.test(holds)) return true;
        const n = numOf(s, "n", 1), done = fired.get(s) ?? 0;
        if (done >= n || gun.reload || gun.refire > 0 || gun.mag <= 0) return true;
        gun.mag -= 1; gun.refire = 2; fired.set(s, done + 1);
        if (gun.mag === 0) gun.locked = true;
        noise(standin(), G.sound_range_blocks);
        return true;
      }
      case "reload": {
        if (gun.reload || gun.mag >= G.magazine || gun.reserve <= 0) return true;
        const total = Math.round(G.reload_s / DT);
        gun.reload = { left: total, total, clips: R.reloadClips(gun.locked, N), played: [] };
        return true;
      }
      case "noise": { const v = vec(s.target) ?? standin(); noise(v, numOf(s, "loud", G.sound_range_blocks)); return true; }
      case "repair": {
        const w = windowAt(vec(s.target));
        if (!w || w.boards >= N.barricade.boards) return true;
        w.boards += 1;
        if (boardPoints < N.points.board_cap_per_round) { points += N.points.board; boardPoints += N.points.board; }
        return true;
      }
      case "buy": { const after = R.spend(points, numOf(s, "cost", 0)); if (after !== null) points = after; return true; }
      case "kill": { const z = zombie(strOf(s, "mob")); if (z) die(z, numOf(s, "points", N.points.kill)); return true; }
      case "kill_all": { for (const z of alive()) die(z, numOf(s, "points", N.points.kill)); return true; }
      default: return false;
    }
  };

  /** One game tick: the director, the gun, the player, every zombie. */
  const tick = (t: number) => {
    tickNow = t;
    if (d) {
      const before = d.round;
      for (const e of R.stepDirector(d, DT, N)) {
        if (e.kind === "spawn") {
          const at = spawners.length ? spawners[(e.index - 1) % spawners.length]! : ((): Vec3 => { const s = standin(); return [s[0] + 16, s[1], s[2]]; })();
          make(`spawn_${e.round}_${e.index}`, at, e.zombie, e.hp, false, null, e.round);
          spawnTicks.push(t);
        }
      }
      if (d.round !== before) { boardPoints = 0; spawnTicks.length = 0; }
    }
    if (gun.refire > 0) gun.refire -= 1;
    if (gun.reload) {
      const rl = gun.reload, k = rl.clips.length, done = rl.total - rl.left;
      for (let i = rl.played.length; i < k && done >= Math.floor((i * rl.total) / k); i++) rl.played.push(rl.clips[i]!);
      rl.left -= 1;
      if (rl.left <= 0) {
        while (rl.played.length < k) rl.played.push(rl.clips[rl.played.length]!);
        [gun.mag, gun.reserve] = R.reloadInto(gun.mag, gun.reserve, G.magazine);
        gun.locked = false; gun.lastClips = rl.played; gun.reload = null;
      }
    }
    R.stepPlayer(player, DT, N);
    const s = standin();
    const hurts = mode === "" || mode === "survival" || mode === "adventure";
    const list = alive();
    for (const z of list) {
      if (z.rise > 0) { z.rise -= 1; continue; }
      if (z.idle) continue;
      let target: [number, number];
      let stopAt = 0;
      const w = z.window >= 0 ? windows[z.window]! : null;
      if (z.phase === "go" && w) {
        target = [w.c[0] - w.inward[0] * 0.9, w.c[2] - w.inward[1] * 0.9];
        if (Math.hypot(target[0] - z.p[0], target[1] - z.p[2]) < 0.06) { z.phase = "tear"; z.tearT = 0; }
      } else target = [s[0], s[2]];
      if (z.phase === "tear" && w) {
        z.yaw = yawToward(w.inward[0], w.inward[1]);
        if (w.boards > 0) {
          z.tearT += DT;
          if (z.tearT + 1e-9 >= N.barricade.tear_every) { z.tearT -= N.barricade.tear_every; w.boards -= 1; w.tears.push(t); }
        }
        if (w.boards === 0) z.phase = "climb";
        continue;
      }
      if (z.phase === "climb" && w) {
        target = [w.c[0] + w.inward[0] * 1.0, w.c[2] + w.inward[1] * 1.0];
        if (Math.hypot(target[0] - z.p[0], target[1] - z.p[2]) < 0.06) z.phase = "chase";
      }
      if (z.phase === "chase") { target = [s[0], s[2]]; stopAt = N.zombie.reach - 0.05; }
      const dx = target[0] - z.p[0], dz = target[1] - z.p[2], dd = Math.hypot(dx, dz);
      const want = Math.max(0, Math.min(z.speed * DT, dd - stopAt));
      if (dd > 1e-6) z.yaw = yawToward(dx, dz);
      let moved = 0;
      if (want > 1e-6) {
        const ux = dx / dd, uz = dz / dd;
        /* Straight on; else turned up to 90° either way (round another zombie), else along one axis (a wall). */
        const tries: [number, number][] = [[ux, uz]];
        for (const a of [30, -30, 60, -60, 90, -90]) { const r = (a * Math.PI) / 180; tries.push([ux * Math.cos(r) - uz * Math.sin(r), ux * Math.sin(r) + uz * Math.cos(r)]); }
        tries.push([Math.sign(ux), 0], [0, Math.sign(uz)]);
        for (const [mx, mz] of tries) {
          const nx = z.p[0] + mx * want, nz = z.p[2] + mz * want;
          if (!fits(nx, z.p[1], nz)) continue;
          if (list.some((o) => o !== z && Math.hypot(o.p[0] - nx, o.p[2] - nz) < 2 * HALF && Math.hypot(o.p[0] - nx, o.p[2] - nz) < Math.hypot(o.p[0] - z.p[0], o.p[2] - z.p[2]))) continue;
          moved = Math.hypot(nx - z.p[0], nz - z.p[2]);
          z.p = [nx, z.p[1], nz];
          break;
        }
      }
      /* The ground under it: down a ledge it falls, never hangs. */
      const g = floorUnder(z.p[0], z.p[1], z.p[2]);
      if (g > -Infinity && g < z.p[1]) z.p[1] = Math.max(g, z.p[1] - 0.6);
      else if (g > z.p[1]) z.p[1] = g;
      if (moved > 1e-4) { if (z.started < 0) z.started = t; z.moved.push(moved / DT); if (z.moved.length > 20) z.moved.shift(); }
      const gap = Math.hypot(s[0] - z.p[0], s[2] - z.p[2]);
      if (z.phase === "chase" && gap <= N.zombie.reach + 0.01) {
        if (z.arrived < 0) z.arrived = t;
        if (hurts && !player.down) {
          z.swipeCd -= DT;
          if (z.swipeCd <= 1e-9) { R.swipe(player, N); z.swipeCd = N.zombie.swipe_every; }
        }
      }
    }
    /* What the whole-test checks keep. */
    const now = alive();
    mostAlive = Math.max(mostAlive, now.length);
    for (let i = 0; i < now.length; i++) {
      const a = now[i]!;
      const g = floorUnder(a.p[0], a.p[1], a.p[2]);
      /* Hanging: off the ground and not falling this tick. */
      if (g > -Infinity && a.p[1] - g > 1e-6 && Math.abs(a.p[1] - a.lastY) < 1e-6) mostFloat = Math.max(mostFloat, a.p[1] - g);
      a.lastY = a.p[1];
      for (let j = i + 1; j < now.length; j++) {
        const b = now[j]!;
        if (Math.abs(a.p[1] - b.p[1]) < ZOMBIE_HEIGHT) mostInside = Math.max(mostInside, 2 * HALF - Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]));
      }
      if (!fits(a.p[0], a.p[1], a.p[2])) mostInside = Math.max(mostInside, 0.5);
    }
  };

  const share = (tier: string) => {
    if (!rolls.length) return 0;
    const of = (z: R.ZombieRoll) => (z.tier === "shamble" ? "walk" : z.tier === "super_sprint" ? "sprint" : z.tier);
    return rolls.filter((z) => of(z) === tier).length / rolls.length;
  };

  /** One check: ok and what it saw (`not` turns it round). */
  const check = (c: AnyCheck): { ok: boolean; saw: string } | null => {
    if (!ZOMBIE_CHECKS.includes(c.what)) return null;
    const v = numOf(c, "value", 0);
    const z = zombie(strOf(c, "mob"));
    let ok = false, saw = "";
    switch (c.what) {
      case "round_is": ok = round() === v; saw = `round ${round()}`; break;
      case "zombies_total": { const n = d?.total ?? 0; ok = n === v; saw = `${n} this round`; break; }
      case "spawned_is": { const n = d?.spawned ?? 0; ok = n === v; saw = `${n} spawned`; break; }
      case "alive_at_most": ok = mostAlive <= v; saw = `most alive ${mostAlive}`; break;
      case "spawn_gap_at_least": {
        const gaps = spawnTicks.slice(1).map((x, i) => (x - spawnTicks[i]!) * DT);
        const least = gaps.length ? Math.min(...gaps) : Infinity;
        ok = least + 1e-9 >= v; saw = gaps.length ? `least gap ${r2(least)} s` : "fewer than two spawns"; break;
      }
      case "tier_share": { const sh = share(strOf(c, "tier")); ok = sh >= numOf(c, "min", 0) - 1e-9 && sh <= numOf(c, "max", 1) + 1e-9; saw = `${strOf(c, "tier")} ${Math.round(sh * 1000) / 10} % of ${rolls.length}`; break; }
      case "speeds_in_band": { const bad = rolls.filter((r) => { const [lo, hi] = R.tierBand(r.tier, N); return r.speed < lo - 0.001 || r.speed > hi + 0.001; }); ok = rolls.length > 0 && bad.length === 0; saw = `${bad.length} of ${rolls.length} outside`; break; }
      case "speeds_differ": { const k = Math.min(v, rolls.length); const n = new Set(rolls.slice(0, k).map((r) => r.speed)).size; ok = k === v && n === k; saw = `${n} different of ${k}`; break; }
      case "speed_between": { const sp = z && z.moved.length ? z.moved.reduce((a, b) => a + b, 0) / z.moved.length : 0; ok = sp >= numOf(c, "min", 0) && sp <= numOf(c, "max", Infinity); saw = `${r2(sp)} blocks a second`; break; }
      case "tier_is": ok = z?.tier === strOf(c, "tier"); saw = z ? z.tier : "no zombie"; break;
      case "arrives_sooner": {
        const o = zombie(strOf(c, "other"));
        const a = z && z.arrived >= 0 ? z.arrived - z.started : -1, b = o && o.arrived >= 0 ? o.arrived - o.started : -1;
        ok = a > 0 && b > 0 && b / a >= v; saw = a > 0 && b > 0 ? `${a} ticks against ${b} (${r2(b / a)}×)` : `arrived: ${a > 0 ? "yes" : "no"} / ${b > 0 ? "yes" : "no"}`; break;
      }
      case "damage_was": ok = z?.lastDamage != null && Math.abs(z.lastDamage - v) <= numOf(c, "tol", 0.01); saw = `damage ${z?.lastDamage ?? "none"}`; break;
      case "mob_dead": ok = !!z && !z.alive; saw = z ? (z.alive ? `alive on ${z.body.hp}` : "dead") : "no zombie"; break;
      case "points_is": ok = points === v; saw = `${points} points`; break;
      case "boards_left": { const w = windowAt(vec(c.target)); const b = w?.boards ?? -1; ok = !!w && b >= numOf(c, "min", 0) && b <= numOf(c, "max", N.barricade.boards); saw = w ? `${b} boards` : "no window there"; break; }
      case "tear_gaps_at_least": { const w = windowAt(vec(c.target)); const tt = w?.tears ?? []; const gaps = tt.slice(1).map((x, i) => (x - tt[i]!) * DT); const least = gaps.length ? Math.min(...gaps) : Infinity; ok = !!w && least + 1e-9 >= v; saw = `${tt.length} torn, least gap ${gaps.length ? r2(least) : "-"} s`; break; }
      case "climbed_in": { const w = windowAt(vec(c.target)); const past = w && z ? (z.p[0] - w.c[0]) * w.inward[0] + (z.p[2] - w.c[2]) * w.inward[1] : -Infinity; ok = past > 0.5; saw = w && z ? `${r2(past)} blocks past the window` : "no window or zombie"; break; }
      case "player_down": ok = player.down; saw = player.down ? "down" : `up on ${r2(player.hp)}`; break;
      case "player_hp": ok = player.hp >= numOf(c, "min", 0) - 1e-9 && player.hp <= numOf(c, "max", Infinity) + 1e-9; saw = `health ${r2(player.hp)}`; break;
      case "ammo": ok = gun.mag === numOf(c, "mag", -1) && gun.reserve === numOf(c, "reserve", -1); saw = `${gun.mag} / ${gun.reserve}`; break;
      case "slide_locked": ok = gun.locked; saw = gun.locked ? "locked back" : "forward"; break;
      case "clip_order": { const want = Array.isArray(c.clips) ? (c.clips as string[]).join(",") : ""; ok = gun.lastClips.join(",") === want; saw = gun.lastClips.join(", ") || "no reload yet"; break; }
      case "faced_toward": {
        const s = standin(), to = vec(c.target) ?? s;
        const want = z ? yawToward(to[0] - z.p[0], to[2] - z.p[2]) : 0, gap = z ? angleGap(z.yaw, want) : 180;
        ok = !!z && gap <= numOf(c, "value", 30); saw = `${Math.round(gap)}° off`; break;
      }
      case "never_float": ok = mostFloat <= numOf(c, "value", 0.05); saw = `most ${r2(mostFloat)} in the air`; break;
      case "never_inside": ok = mostInside <= numOf(c, "value", 0.1); saw = `most ${r2(Math.max(0, mostInside))} inside`; break;
      case "drops_is": { const n = d?.dropsThisRound ?? 0; ok = n === v; saw = `${n} power-ups`; break; }
      default: break;
    }
    if (c.not) ok = !ok;
    return { ok, saw };
  };

  const mobs = (): ZombieMob[] => zs.map((z) => ({ name: z.name, id: "lanternring:rotwalker", p: [r2(z.p[0]), r2(z.p[1]), r2(z.p[2])], alive: z.alive, held: false, thrown: false, speed: r2(z.speed), yaw: r2(z.yaw), tier: z.tier, crawl: z.body.crawling, rise: z.rise }));
  const view = (): ZombieView => ({ round: round(), points, hp: r2(player.hp), down: player.down, mag: gun.mag, reserve: gun.reserve, alive: alive().length, boards: windows.map((w) => ({ at: w.at, boards: w.boards })) });

  void tickNow; void quietRound;
  return { step, tick, check, mobs, view, reset: () => { quietRand = R.seeded(1); } };
}
export type ZombieWorld = ReturnType<typeof zombieWorld>;
