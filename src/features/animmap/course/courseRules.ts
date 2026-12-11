/**
 * 🎞 ANIMCOURSE (J, 10 Dec 2026: "for the animation map i should have one or 2 different scenarios that showcase the
 * mob walking a course that you setup that displays most types of its movement so if anythings off its visible, as
 * close to simulated as can be efficient so if any updates make part of its course look off i can pause back up and
 * make a note about it"; and, on a list of 18 new croc animations each with its own icon: "that last note was so we
 * can see a ton of these animations and not have to give them their own icon").
 *
 * The course of one model: every move it has, once, end to end on one time line. Each move is a LEG. A leg plays the
 * clip as the file has it, with the file's own travel (its `<name>_motion` node), starting where the leg before it
 * ended and facing the way that one left it: nothing is steered and no speed is guessed, so a foot that slides or a
 * body that jumps between two moves is the file's, and is seen. Only a gait the file made on the spot (a walk with no
 * travel) is carried forward at the pace of its body.
 *
 * The time line is a pure function of the clips: second `t` always shows the same pose at the same place, so J can
 * pause, back up, and the same frame is there again.
 *
 * Import-free (Node runs it in tests/animcourse.mjs).
 */

export type Kind =
  | "idle" | "start" | "walk" | "sneak" | "run" | "stop" | "turn" | "back" | "side" | "swim" | "fly" | "climb" | "jump"
  | "threat" | "attack" | "feed" | "groom" | "rest" | "hurt" | "react" | "death" | "other";

/** What J reads for a kind, and its colour on the time line and on the ground. */
export const KINDS: Record<Kind, { words: string; colour: string }> = {
  idle: { words: "standing", colour: "#8fa3c8" },
  start: { words: "setting off", colour: "#7fd6c2" },
  walk: { words: "walking", colour: "#3ddc84" },
  sneak: { words: "creeping", colour: "#5fbf9a" },
  run: { words: "running", colour: "#b6f23c" },
  stop: { words: "stopping", colour: "#7fd6c2" },
  turn: { words: "turning", colour: "#4fb6ff" },
  back: { words: "backing up", colour: "#6f9bff" },
  side: { words: "side-stepping", colour: "#6f9bff" },
  swim: { words: "swimming", colour: "#38c6e8" },
  fly: { words: "flying", colour: "#9fe3ff" },
  climb: { words: "climbing", colour: "#c8a2ff" },
  jump: { words: "jumping", colour: "#ffd23f" },
  threat: { words: "threatening", colour: "#ff9a3d" },
  attack: { words: "attacking", colour: "#ff4d5e" },
  feed: { words: "feeding", colour: "#e8a96b" },
  groom: { words: "small habits", colour: "#d7c7a0" },
  rest: { words: "resting", colour: "#9c8fd6" },
  hurt: { words: "hurt", colour: "#ff7aa8" },
  react: { words: "caught in a fight", colour: "#ff7aa8" },
  death: { words: "dying", colour: "#8a8f9c" },
  other: { words: "its own move", colour: "#c9d2e3" },
};

/* The first rule that fits names the kind: the rare, exact words come before the common ones. */
const RULES: [Kind, RegExp][] = [
  ["death", /death|(^|_)(die|dies|dying|dead)(_|$)/],
  ["react", /fight_|stuck|wrapped|grabbed|carried|pinned/],
  ["hurt", /hurt|hit_react|knockback|flinch|stagger/],
  ["turn", /(^|_)turn(_|$)|turn_/],
  ["back", /back_?up|back_?off|reverse/],
  ["side", /sidestep|side_step|strafe/],
  ["start", /(walk|run|swim|crawl)_start|takeoff|take_off|get_up|rise_up|uncoil|(^|_)wake|swim_enter|rest_leave|surface/],
  ["stop", /(walk|run|swim|crawl)_stop|(^|_)land(_|$)|lie_down|settle|coil_up|rest_enter|swim_land/],
  ["climb", /climb|wall|ceiling|brachiate|(^|_)hang/],
  ["jump", /leap|bound|pounce|(^|_)hop|breach|jump|drop/],
  ["attack", /bite|strike|attack|claw|swipe|sting|slam|whip|kick|tusk|swing|swat|crush|snap|grab|lunge|constrict|strangle|kill|sink|tear|thrash|(atomic|fire)_?breath|beam|(^|_)ram|sweep/],
  ["swim", /swim|(^|_)jet|drift|wade|dive|glide/],
  ["fly", /(^|_)fly|flap|hover|swoop|dart/],
  ["threat", /threat|roar|trumpet|shriek|(^|_)call|hiss|display|warning|rumble|bellow|stomp|alert|freeze|startle|(^|_)ink/],
  ["run", /(^|_)run|gallop|dash|charge|flee|burst|scuttle|chase/],
  ["sneak", /stalk|creep|sneak|crawl|ambush|lurk|hunt|hide/],
  ["walk", /walk|roam|slither|travel|concertina|patrol/],
  ["feed", /(^|_)eat|feed|drink|graze|swallow|digest|chew/],
  ["rest", /sleep|rest|doze|dormant|(^|_)sit|bask|curl|play_dead|nest|(^|_)den/],
  ["groom", /groom|shake|scratch|rub|dust|bath|yawn|decorate|shed|ear_flap|smell|sniff|look|probe|scan|spin/],
  ["idle", /idle|breathe|(^|_)bob|drum/],
];
export function kindOfClip(name: string): Kind {
  const n = name.toLowerCase();
  for (const [k, re] of RULES) if (re.test(n)) return k;
  return "other";
}

/** Kinds that carry the body over the ground: one of these the file made on the spot is carried at the body's pace. */
export const TRAVELS: readonly Kind[] = ["start", "walk", "sneak", "run", "stop", "back", "side", "swim", "fly"];

const STAGE = /hatchling|juvenile|subadult|adolescent|baby|young|calf|pup|cub|newborn|elder|_egg/i;
const LAYER = /(^|_)layer(_|$)/i;
/** Why a clip is not on the course (null: it is on it). */
export function leftOut(name: string): string | null {
  if (LAYER.test(name)) return "a layer over other moves (a tongue flick, an eyelid), never played alone";
  if (STAGE.test(name)) return "made for another age of this mob";
  return null;
}

/** "croc_belly_run" → "belly run": the mob's own word goes, underscores become spaces. */
export function labelOf(name: string): string {
  const parts = name.split(/[_\s]+/).filter(Boolean);
  return (parts.length > 1 ? parts.slice(1) : parts).join(" ").toLowerCase();
}

/**
 * One clip as the course needs it. `step` is where the file's own travel leaves the body at the clip's end, measured
 * from where it stood at the clip's start, in the body's frame at that start: forward along its nose (`ahead`), to its
 * left (`left`), and how far it has turned (`turn`, radians, left is positive).
 */
export type ClipIn = { name: string; seconds: number; step: { ahead: number; left: number; turn: number } };
export type Scenario = "course" | "home";
export const SCENARIOS: { id: Scenario; label: string; words: string }[] = [
  { id: "course", label: "The course", words: "Every move once, in order from standing to running to its fights, on open ground" },
  { id: "home", label: "Home ground", words: "A day where it lives in the game: wakes, travels, hunts, feeds, rests" },
];

/* The order of a course: from standing still up through its gaits, then what it does, then what is done to it. */
const COURSE_ORDER: Kind[] = ["idle", "start", "walk", "sneak", "run", "stop", "back", "side", "jump", "climb", "swim", "fly", "threat", "attack", "feed", "groom", "other", "rest", "hurt", "react", "death"];
/* The order of a day at home: asleep, up, about, on the hunt, the kill, the meal, then trouble. */
const HOME_ORDER: Kind[] = ["rest", "start", "groom", "idle", "walk", "climb", "swim", "fly", "sneak", "run", "jump", "attack", "feed", "other", "stop", "threat", "back", "side", "hurt", "react", "death"];

export type Pose = { x: number; z: number; yaw: number };
export type Leg = {
  /** Its place on the course, from 1. */ n: number; clip: string; label: string; kind: Kind;
  /** Seconds on the time line where it begins, and how long it lasts (the clip's own length times `plays`). */ at: number; seconds: number; clipSeconds: number;
  /** A short gait is played round more than once so it is seen to cover ground. */ plays: number;
  /** Where it stands and which way it faces as the leg begins (the course's own flat map; x right, z ahead at the start). */ from: Pose;
  /** What one play of the clip adds, in the body's frame. */ step: { ahead: number; left: number; turn: number };
  /** The file made this gait on the spot: the course carries it at the body's pace (blocks a second). 0: the file's own travel. */ carried: number;
};
export type Course = { scenario: Scenario; legs: Leg[]; seconds: number; out: { clip: string; why: string }[]; /** Where the last leg leaves it. */ end: Pose };

/** One step on from a pose: `ahead` along its nose, `left` to its left, then the turn. */
export function stepOn(p: Pose, s: { ahead: number; left: number; turn: number }): Pose {
  const c = Math.cos(p.yaw), n = Math.sin(p.yaw);
  /* yaw 0 faces +z; left of +z is +x turned by +yaw about the up axis. */
  return { x: p.x + n * s.ahead + c * s.left, z: p.z + c * s.ahead - n * s.left, yaw: p.yaw + s.turn };
}

const SHORT = 3;
/**
 * The course for a model's clips. `pace` = blocks a second a gait made on the spot is carried at (a walk; a run goes
 * at twice that, a creep at half, backing up goes backwards). Turns are put between the gaits, left then right, so the
 * line of the course bends instead of running off straight.
 */
export function buildCourse(clips: readonly ClipIn[], scenario: Scenario, pace: number): Course {
  const out: Course["out"] = [];
  const by = new Map<Kind, ClipIn[]>();
  for (const c of clips) {
    if (!(c.seconds > 0)) { out.push({ clip: c.name, why: "an empty clip" }); continue; }
    const why = leftOut(c.name);
    if (why) { out.push({ clip: c.name, why }); continue; }
    const k = kindOfClip(c.name);
    by.set(k, [...(by.get(k) ?? []), c]);
  }
  const far = (c: ClipIn) => Math.hypot(c.step.ahead, c.step.left) / c.seconds;
  /* Inside a kind: the slow before the fast, then by name, so the same file always gives the same course. */
  for (const list of by.values()) list.sort((a, b) => far(a) - far(b) || a.name.localeCompare(b.name));
  const turns = [...(by.get("turn") ?? [])];
  const order = scenario === "home" ? HOME_ORDER : COURSE_ORDER;
  const seq: ClipIn[] = [];
  let gaits = 0;
  for (const k of order) {
    if (k === "turn") continue;
    for (const c of by.get(k) ?? []) {
      seq.push(c);
      /* A turn after every second gait, while there are turns left. */
      if ((k === "walk" || k === "sneak" || k === "run" || k === "swim" || k === "fly") && ++gaits % 2 === 0 && turns.length) seq.push(turns.shift()!);
    }
    /* Whatever turns are left go in before the fights begin. */
    if (k === (scenario === "home" ? "jump" : "side")) while (turns.length) seq.push(turns.shift()!);
  }
  while (turns.length) seq.push(turns.shift()!);
  for (const k of by.keys()) if (!order.includes(k) && k !== "turn") seq.push(...(by.get(k) ?? []));

  const legs: Leg[] = [];
  let at = 0, pose: Pose = { x: 0, z: 0, yaw: 0 };
  for (const c of seq) {
    const kind = kindOfClip(c.name);
    const own = Math.hypot(c.step.ahead, c.step.left);
    const gait = TRAVELS.includes(kind);
    const mult = kind === "run" ? 2 : kind === "sneak" ? 0.5 : kind === "back" ? -0.6 : kind === "side" ? 0 : 1;
    const carried = gait && own < 0.3 && Math.abs(c.step.turn) < 0.2 ? pace * mult : 0;
    const loops = gait && kind !== "start" && kind !== "stop" && kind !== "back" && kind !== "side";
    const plays = loops && c.seconds < SHORT ? Math.min(6, Math.ceil(SHORT / c.seconds)) : 1;
    const step = carried ? { ahead: carried * c.seconds, left: 0, turn: 0 } : c.step;
    legs.push({ n: legs.length + 1, clip: c.name, label: labelOf(c.name), kind, at, seconds: c.seconds * plays, clipSeconds: c.seconds, plays, from: pose, step, carried });
    for (let i = 0; i < plays; i++) pose = stepOn(pose, step);
    at += c.seconds * plays;
  }
  return { scenario, legs, seconds: at, out, end: pose };
}

export type Now = {
  /** The leg (index into `legs`), or -1 on an empty course. */ index: number; leg: Leg | null;
  /** Seconds into the leg, which play of the clip this is (from 0), and seconds into that play. */ into: number; play: number; clipAt: number;
  /** Where the leg's frame stands for this play: the file's own travel is laid on from here. */ base: Pose;
};
/** What plays at second `t` of the course (kept inside the course: past its end is its last frame). */
export function courseAt(c: Course, t: number): Now {
  if (!c.legs.length) return { index: -1, leg: null, into: 0, play: 0, clipAt: 0, base: { x: 0, z: 0, yaw: 0 } };
  const tt = Math.max(0, Math.min(t, c.seconds - 1e-4));
  let lo = 0, hi = c.legs.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (c.legs[mid]!.at <= tt) lo = mid; else hi = mid - 1; }
  const leg = c.legs[lo]!;
  const into = Math.min(tt - leg.at, leg.seconds - 1e-4);
  const play = Math.min(leg.plays - 1, Math.floor(into / leg.clipSeconds));
  let base = leg.from;
  for (let i = 0; i < play; i++) base = stepOn(base, leg.step);
  return { index: lo, leg, into, play, clipAt: into - play * leg.clipSeconds, base };
}

/** "1:07" for 67 seconds; "0:04.3" with tenths when `fine`. */
export function clock(s: number, fine = false): string {
  const t = Math.max(0, s), m = Math.floor(t / 60), r = t - m * 60;
  return `${m}:${fine ? r.toFixed(1).padStart(4, "0") : String(Math.floor(r)).padStart(2, "0")}`;
}

/**
 * What Mark up (and J) is told about a frozen frame: the mob, the scenario, the move by its words and its clip's name,
 * how far into the move and into the whole course. This is the canvas's label, so a mark on it carries it.
 */
export function sayNow(mob: string, c: Course, t: number): string {
  const now = courseAt(c, t);
  if (!now.leg) return `${mob}: no moves to show`;
  const l = now.leg, where = c.scenario === "home" ? "on its home ground" : "on its course";
  return `${mob} ${where}: move ${l.n} of ${c.legs.length}, ${l.label} (${l.clip}, ${KINDS[l.kind].words}), ${now.into.toFixed(2)} s into its ${l.seconds.toFixed(2)} s, at ${clock(Math.min(t, c.seconds), true)} of ${clock(c.seconds, true)}`;
}

/** One frame on or back (a thirtieth of a second), kept on the course. */
export const FRAME = 1 / 30;
export const nudge = (c: Course, t: number, frames: number) => Math.max(0, Math.min(c.seconds - 1e-3, t + frames * FRAME));
/** The start of the leg before (`dir` -1: this leg's own start when more than a third of a second in) or after. */
export function hop(c: Course, t: number, dir: -1 | 1): number {
  const now = courseAt(c, t);
  if (!now.leg) return 0;
  if (dir > 0) return now.index + 1 < c.legs.length ? c.legs[now.index + 1]!.at : now.leg.at;
  return now.into > 0.34 || now.index === 0 ? now.leg.at : c.legs[now.index - 1]!.at;
}

/** A course's line over the ground from its legs alone (straight from leg to leg): for the time line's little map and the tests. */
export function waypoints(c: Course): Pose[] {
  return [...c.legs.map((l) => l.from), c.end];
}
