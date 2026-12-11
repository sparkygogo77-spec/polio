/**
 * 📺 TESTBOX: a game test (🎥 TESTVIEW's `livetests/<name>.json`) replayed in the Builder, tick by tick, with no game.
 *
 * The same script the mod runs (scene boxes, a stand-in, mobs, steps per tick range, checks) is played here with a small
 * stand-in physics: ground from the scene's blocks, a slide that follows the steps down, a walk with gravity, a jump, a
 * turn, the web line's grab / swing / let go, and a mob sent to a spot. It is a picture of what the test does, not the
 * game's own physics: the box says "simulated" on it, and the game's own result stays the one shown in the list.
 *
 * 🧟 ZOMBIESAND: a script with zombies words (handovers/open/zombiemod/words.md) also plays a zombies game
 * (`zombieSim.ts`), given the round mode's numbers (`zombies.json`) as the second argument.
 *
 * Imports only zombieSim.ts and rules.ts (with their extensions), so Node 24 runs it directly (tests/testbox.mjs).
 */
import { usesZombies, zombieWorld, ZOMBIE_STEPS, type ZombieView } from "./zombieSim.ts";
import type { ZombieNumbers } from "../zombies/rules.ts";

export type Vec3 = [number, number, number];
export type SceneBox = { from: Vec3; to: Vec3; block: string };
export type Step = { at?: number; from?: number; to?: number | Vec3; do: string; mob?: string; target?: Vec3; [k: string]: unknown };
export type Check = { at: number | "end"; what: string; value?: number; mob?: string; why?: string; [k: string]: unknown };
export type TestScript = {
  title: string; lane?: string; ticks: number; scene: SceneBox[];
  standin: { at: Vec3; yaw?: number; pitch?: number; hold?: string; mode?: string };
  mobs?: { name: string; id: string; at: Vec3; egg?: boolean }[];
  steps: Step[]; checks?: Check[];
  camera?: { at: Vec3; look: Vec3 };
};
/** One tick as the box draws it. `yaw` in Minecraft degrees (0 faces +Z, -90 faces +X). */
export type MobState = { name: string; id: string; p: Vec3; alive: boolean; held: boolean; thrown: boolean; speed: number; /** 🧟 a zombie's facing, tier, legs gone, ticks left rising */ yaw?: number; tier?: string; crawl?: boolean; rise?: number };
export type Frame = { tick: number; p: Vec3; yaw: number; pitch: number; ground: boolean; air: number; held: string | null; mobs: MobState[]; did: string[]; /** 🧟 the zombies game, when the test plays one */ zm?: ZombieView };
export type CheckResult = { tick: number; what: string; why: string; ok: boolean; saw: string };
export type Run = { frames: Frame[]; checks: CheckResult[]; result: "pass" | "fail" };

const SPRINT = 0.28;
const GRAVITY = 0.08;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** The top of the highest block under (x, z) whose top is at or below y + a step (0.6), or -Infinity. */
export function groundAt(scene: SceneBox[], x: number, z: number, y: number, step = 0.6): number {
  let top = -Infinity;
  for (const b of scene) {
    const [x0, x1] = [Math.min(b.from[0], b.to[0]), Math.max(b.from[0], b.to[0]) + 1];
    const [z0, z1] = [Math.min(b.from[2], b.to[2]), Math.max(b.from[2], b.to[2]) + 1];
    if (x < x0 || x >= x1 || z < z0 || z >= z1) continue;
    const [y0, y1] = [Math.min(b.from[1], b.to[1]), Math.max(b.from[1], b.to[1]) + 1];
    /* The block column's tops at or under the feet (plus a step up). */
    const t = Math.min(y1, Math.floor(y + step));
    if (t > y0 && t > top) top = t;
  }
  return top;
}

/** Whether a block fills the space at (x, y, z): what stops a move. */
export function solidAt(scene: SceneBox[], x: number, y: number, z: number): boolean {
  return scene.some((b) => x >= Math.min(b.from[0], b.to[0]) && x < Math.max(b.from[0], b.to[0]) + 1
    && y >= Math.min(b.from[1], b.to[1]) && y < Math.max(b.from[1], b.to[1]) + 1
    && z >= Math.min(b.from[2], b.to[2]) && z < Math.max(b.from[2], b.to[2]) + 1);
}

const forward = (yaw: number): Vec3 => { const a = (yaw * Math.PI) / 180; return [-Math.sin(a), 0, Math.cos(a)]; };
const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const num = (s: Step, k: string, d: number) => (typeof s[k] === "number" ? (s[k] as number) : d);

/** The steps that run on tick t: `at` t, or t inside `from`..`to`. */
export function stepsAt(script: TestScript, t: number): Step[] {
  return script.steps.filter((s) => (typeof s.at === "number" ? s.at === t : typeof s.from === "number" && typeof s.to === "number" && t >= s.from && t <= s.to));
}

/** Plays the script: frame 0 is the start, frame n is after tick n. */
export function simulate(script: TestScript, zombieNumbers?: ZombieNumbers): Run {
  const scene = script.scene ?? [];
  let p: Vec3 = [...script.standin.at];
  /* 🧟 ZOMBIESAND: the test's zombies game, when it uses zombies words (and the numbers came with it). */
  const zw = usesZombies(script) && zombieNumbers ? zombieWorld(scene, zombieNumbers, () => p, script.standin.mode ?? "", script.standin.hold ?? "") : null;
  let yaw = script.standin.yaw ?? 0, pitch = 0, vy = 0, air = 0, mostAir = 0, blocked = 0;
  let held: string | null = null;
  const mobs: (MobState & { start: Vec3; v: Vec3 })[] = (script.mobs ?? []).map((m) => ({ name: m.name, id: m.id, p: [...m.at], start: [...m.at], v: [0, 0, 0], alive: true, held: false, thrown: false, speed: 0 }));
  const onGround = () => { const g = groundAt(scene, p[0], p[2], p[1]); return g > -Infinity && p[1] - g < 0.06; };
  const snap = (): boolean => {
    const g = groundAt(scene, p[0], p[2], p[1]);
    if (g > -Infinity && p[1] - g < 1.05 && vy <= 0) { p[1] = g; vy = 0; return true; }
    return false;
  };
  const frame = (tick: number, did: string[]): Frame => ({ tick, p: [r2(p[0]), r2(p[1]), r2(p[2])], yaw: r2(yaw), pitch: r2(pitch), ground: onGround(), air, held, mobs: [...mobs.map(({ name, id, p: mp, alive, held: h, thrown, speed }) => ({ name, id, p: [r2(mp[0]), r2(mp[1]), r2(mp[2])] as Vec3, alive, held: h, thrown, speed: r2(speed) })), ...(zw ? zw.mobs() : [])], did, ...(zw ? { zm: zw.view() } : {}) });
  const frames: Frame[] = [frame(0, [])];
  const checks: CheckResult[] = [];
  let swing: number[] = [];

  const check = (c: Check, t: number) => {
    /* 🧟 a zombies check goes to the zombies game. */
    const z = zw?.check(c);
    if (z) { checks.push({ tick: t, what: c.what, why: c.why ?? c.what, ok: z.ok, saw: z.saw }); return; }
    const mob = mobs.find((m) => m.name === c.mob);
    const v = c.value ?? 0;
    let ok = false, saw = "";
    switch (c.what) {
      case "x_at_least": ok = p[0] >= v; saw = `x ${r2(p[0])}`; break;
      case "max_air_ticks": ok = mostAir <= v; saw = `most air ${mostAir} tick(s)`; break;
      case "never_blocked": ok = blocked === 0; saw = `${blocked} block(s) in the way`; break;
      case "on_ground": ok = onGround(); saw = ok ? "on the ground" : "in the air"; break;
      case "held": ok = !!mob?.held; saw = ok ? "held" : "not held"; break;
      case "reeled_within": { const d = mob ? dist(mob.p, [p[0], p[1] + 1.62, p[2]]) : Infinity; ok = d <= v; saw = `${r2(d)} blocks from the eye`; break; }
      case "thrown": ok = !!mob?.thrown; saw = ok ? "thrown" : "not thrown"; break;
      case "throw_speed_at_least": { const s = Math.max(0, ...mobs.map((m) => m.speed)); ok = s >= v; saw = `speed ${r2(s)} b/t`; break; }
      case "mob_alive": ok = !!mob?.alive; saw = ok ? "alive" : "gone"; break;
      case "mob_moved_at_least": { const d = mob ? Math.hypot(mob.p[0] - mob.start[0], mob.p[2] - mob.start[2]) : 0; ok = d >= v; saw = `moved ${r2(d)}`; break; }
      default: saw = `this box does not know the check "${c.what}"`;
    }
    checks.push({ tick: t, what: c.what, why: c.why ?? c.what, ok, saw });
  };

  for (let t = 1; t <= script.ticks; t++) {
    const did: string[] = [];
    let slid = false, moved = false;
    for (const s of stepsAt(script, t)) {
      did.push(s.do);
      if (zw && ZOMBIE_STEPS.includes(s.do)) { zw.step(s, t); continue; }
      switch (s.do) {
        case "slide": {
          slid = true;
          const until = typeof s.until_x === "number" ? s.until_x : Infinity;
          if (p[0] >= until) break;
          const f = forward(yaw), sp = num(s, "speed", SPRINT);
          const nx = p[0] + f[0] * sp, nz = p[2] + f[2] * sp;
          if (solidAt(scene, nx, p[1] + 0.5, nz)) { blocked++; break; }
          p = [nx, p[1], nz]; moved = true;
          if (!snap()) { vy -= GRAVITY; p[1] += vy; snap(); }
          break;
        }
        case "walk": {
          const f = forward(yaw), sp = num(s, "speed", SPRINT);
          const nx = p[0] + f[0] * sp, nz = p[2] + f[2] * sp;
          if (!solidAt(scene, nx, p[1] + 0.5, nz)) { p = [nx, p[1], nz]; moved = true; }
          break;
        }
        case "jump": if (onGround()) vy = num(s, "power", 0.42); break;
        case "turn": {
          yaw += num(s, "yaw", 0);
          pitch = Math.max(-90, Math.min(90, pitch + num(s, "pitch", 0)));
          if (typeof s.pitch_min === "number") pitch = Math.max(s.pitch_min, pitch);
          swing.push(num(s, "yaw", 0));
          break;
        }
        case "grab": { const m = mobs.find((x) => x.name === s.mob); if (m) { m.held = true; held = m.name; } break; }
        case "let_go": {
          const m = mobs.find((x) => x.name === held);
          if (m) {
            /* The throw: the swing's last turns, as the line's end speed (3 blocks out, degrees a tick to blocks a tick). */
            const turned = swing.slice(-6).reduce((a, b) => a + Math.abs(b), 0) / Math.max(1, Math.min(6, swing.length));
            m.speed = Math.min(3.2, (turned * Math.PI / 180) * 3 * 2.2);
            const f = forward(yaw);
            m.v = [f[0] * m.speed, 0.4, f[2] * m.speed]; m.held = false; m.thrown = true;
          }
          held = null; swing = [];
          break;
        }
        case "mob_walk": {
          const m = mobs.find((x) => x.name === s.mob), to = (Array.isArray(s.target) ? s.target : Array.isArray(s.to) ? s.to : null) as Vec3 | null;
          if (m && to) {
            const d = Math.hypot(to[0] - m.p[0], to[2] - m.p[2]), sp = 0.1 * num(s, "speed", 1);
            if (d > 1.5) { m.p = [m.p[0] + ((to[0] - m.p[0]) / d) * Math.min(sp, d), m.p[1], m.p[2] + ((to[2] - m.p[2]) / d) * Math.min(sp, d)]; }
          }
          break;
        }
        default: break;
      }
    }
    /* Gravity on the stand-in when no step held it to the ground. */
    if (!slid) {
      if (vy > 0 || !onGround()) { vy -= GRAVITY; p[1] += vy; if (vy <= 0) snap(); }
      air = onGround() ? 0 : air + 1;
      mostAir = Math.max(mostAir, air);
    }
    void moved;
    /* A held mob is reeled to 3 blocks in front of the eye; a thrown one flies with gravity until it lands. */
    for (const m of mobs) {
      if (m.held) {
        const f = forward(yaw), want: Vec3 = [p[0] + f[0] * 2.4, p[1] + 1.2, p[2] + f[2] * 2.4];
        m.p = [m.p[0] + (want[0] - m.p[0]) * 0.25, m.p[1] + (want[1] - m.p[1]) * 0.25, m.p[2] + (want[2] - m.p[2]) * 0.25];
      } else if (m.thrown && (m.v[0] || m.v[2] || m.v[1])) {
        m.p = [m.p[0] + m.v[0], m.p[1] + m.v[1], m.p[2] + m.v[2]];
        m.v = [m.v[0] * 0.91, m.v[1] - GRAVITY, m.v[2] * 0.91];
        const g = groundAt(scene, m.p[0], m.p[2], m.p[1]);
        if (g > -Infinity && m.p[1] <= g) { m.p[1] = g; m.v = [0, 0, 0]; }
        if (m.p[1] < -20) m.v = [0, 0, 0];
      }
    }
    /* 🧟 one game tick of the zombies game (0.05 s), after the steps and before the checks, as the game's runner does. */
    zw?.tick(t);
    for (const c of (script.checks ?? []).filter((c) => c.at === t)) check(c, t);
    if (t === script.ticks) for (const c of (script.checks ?? []).filter((c) => c.at === "end")) check(c, t);
    frames.push(frame(t, did));
  }
  return { frames, checks, result: checks.every((c) => c.ok) ? "pass" : "fail" };
}

/** Plain words for a frame: what the box writes under the picture. */
export function frameWords(f: Frame): string {
  /* 🧟 a zombies game: its round, points, health and gun first; many zombies are counted, not listed. */
  if (f.zm) {
    const z = f.zm, up = f.mobs.filter((m) => m.alive && m.tier);
    const game = `round ${z.round} · ${z.points} points · health ${z.hp}${z.down ? " (down)" : ""} · 1911 ${z.mag} / ${z.reserve}${z.boards.length ? ` · boards ${z.boards.map((b) => b.boards).join(", ")}` : ""}`;
    const who = up.length > 4 ? `${up.length} zombies up` : up.map((m) => `${m.name} (${m.rise ? "rising" : m.crawl ? "crawling" : m.tier} ${m.speed} b/s) at ${m.p.map((n) => n.toFixed(1)).join(", ")}`).join(" · ");
    return `tick ${f.tick} · ${game}${f.did.length ? ` · ${f.did.join(", ")}` : ""}${who ? ` · ${who}` : ""}`;
  }
  const mobs = f.mobs.map((m) => `${m.name}${m.held ? " (held)" : m.thrown ? " (thrown)" : ""} at ${m.p.map((n) => n.toFixed(1)).join(", ")}`).join(" · ");
  return `tick ${f.tick} · stand-in at ${f.p.map((n) => n.toFixed(1)).join(", ")}${f.ground ? "" : " (in the air)"}${f.did.length ? ` · ${f.did.join(", ")}` : ""}${mobs ? ` · ${mobs}` : ""}`;
}
