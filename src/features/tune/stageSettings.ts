/**
 * 🎛 LIVETUNE: the sandbox's and model viewer's own settings, registered once into the registry (`registry.ts`).
 *
 * They read and set the stage in view (bound by `TuneButton` in the sandbox's control row through `bindStage`), the
 * fight and senses multipliers (`creatures/senses.ts` TUNE), and Play's moves (`playtest/physics.ts` TUNE). Each
 * names its owner file: the place to change a default for good once J has found the value he likes.
 *
 * ⚙ PHYSICS and 🦴 RIGBENCH register theirs from their own files with `registerSettings` (same shape).
 */
import type { ModelStage } from "@/features/models/viewer";
import { MC_TUNE, TUNE as SENSE, TUNE_KEYS, setTune as setSense, type Tune as SenseTune } from "@/features/creatures/senses";
import { DEFAULTS as MOVE_DEF, MOVES, TUNE as MOVE } from "@/features/playtest/physics";
import { registerSettings, type Setting, type TuneValue } from "./registry";

let stageNow: () => ModelStage | null = () => null;
/** The stage the settings act on (the sandbox in view). Hands back the unbind. */
export function bindStage(get: () => ModelStage | null): () => void {
  stageNow = get;
  return () => { if (stageNow === get) stageNow = () => null; };
}
export const boundStage = () => { try { return stageNow(); } catch { return null; } };

const num = (v: TuneValue) => Number(v);
/** A setting on the stage: null while no stage is in view. */
function onStage(s: Omit<Setting, "get" | "set">, get: (st: ModelStage) => TuneValue | null, set: (st: ModelStage, v: TuneValue) => void): Setting {
  return { ...s, get: () => { const st = boundStage(); return st ? get(st) : null; }, set: (v) => { const st = boundStage(); if (!st) throw new Error("Open a model in the sandbox first."); set(st, v); } };
}

const VIEWER = "src/features/models/viewer.ts";
const SENSE_LABEL: Record<keyof SenseTune, [string, string]> = {
  sight: ["Sight range", "How far every creature sees (× its own)."],
  hearing: ["Hearing range", "How far every creature hears (× its own)."],
  heard: ["How far steps carry", "How far a creature's own noise is heard (× Minecraft)."],
  shake: ["Hit shake", "How hard the view shakes on a hit (× Minecraft)."],
  reach: ["Reach", "How far a creature reaches to bite or hit (× its own)."],
  knock: ["Knockback", "How far a hit throws (× Minecraft)."],
  damage: ["Damage", "How much a hit takes off (× Minecraft)."],
};

export function stageSettings(): Setting[] {
  const out: Setting[] = [
    /* The creature in view */
    onStage({ key: "creature.size", label: "Size", group: "Creature", hint: "How big the creature in view stands (1 = its file's size).", kind: "number", min: 0.1, max: 5, step: 0.05, unit: "×", def: 1, owner: "src/features/models/stage/places.ts" }, (st) => st.sizeNow(), (st, v) => st.setSize(num(v))),
    onStage({ key: "creature.pace", label: "Pace", group: "Creature", hint: "How fast its clips play (0 stops it).", kind: "number", min: 0, max: 3, step: 0.05, unit: "×", def: 1, owner: VIEWER }, (st) => st.paceNow(), (st, v) => st.setPace(num(v))),
    onStage({ key: "creature.glow", label: "Glow", group: "Creature", hint: "How bright its glowing parts are (only on a model that glows).", kind: "number", min: 0, max: 3, step: 0.05, unit: "×", def: 1, owner: "src/features/models/stage/look.ts" }, (st) => st.glowNow(), (st, v) => st.setGlow(num(v))),
    onStage({ key: "creature.mood", label: "Mood", group: "Creature", hint: "Calm wanders, hunting looks for prey, enraged attacks.", kind: "choice", choices: [{ value: "calm", label: "Calm" }, { value: "hunting", label: "Hunting" }, { value: "enraged", label: "Enraged" }], def: "calm", owner: "src/features/models/stage/life.ts" }, (st) => st.statusNow().mood, (st, v) => st.setMood(String(v) as "calm")),
    /* The world round it */
    onStage({ key: "world.size", label: "World size", group: "World", hint: "How many chunks out the ground goes.", kind: "number", min: 1, max: 12, step: 1, unit: "chunks", def: 2, owner: "src/features/models/stage/places.ts" }, (st) => st.worldSize(), (st, v) => st.setWorldSize(num(v))),
    onStage({ key: "world.shaders", label: "Sun and shadows", group: "World", hint: "Off: plain flat light, faster.", kind: "toggle", def: true, owner: "src/features/models/stage/places.ts" }, (st) => st.shadersNow(), (st, v) => st.setShaders(!!v)),
    onStage({ key: "world.thoughts", label: "Thoughts over heads", group: "World", hint: "The small label over each creature saying what it is doing.", kind: "toggle", def: true, owner: VIEWER }, (st) => st.thoughtsOn(), (st, v) => st.setThoughts(!!v)),
    /* Fights */
    onStage({ key: "fight.shake", label: "Screen shake", group: "Fights", hint: "How much the view shakes when a hit lands.", kind: "choice", choices: [{ value: "off", label: "Off" }, { value: "low", label: "Low" }, { value: "full", label: "Full" }], def: "full", owner: "src/features/models/stage/fights.ts" }, (st) => st.fightState().shake, (st, v) => st.setShake(String(v) as "full")),
    onStage({ key: "fight.slow", label: "Slow motion", group: "Fights", hint: "Everything at a quarter speed.", kind: "toggle", def: false, owner: "src/features/models/stage/fights.ts" }, (st) => st.slow(), (st, v) => st.setSlow(!!v)),
  ];
  /* Senses and fight multipliers: one set for every creature (kept by the stage under polio.sandbox.tune.v1 too). */
  for (const k of TUNE_KEYS) {
    const [label, hint] = SENSE_LABEL[k];
    out.push({ key: `senses.${k}`, label, group: "Senses", hint, kind: "number", min: 0, max: 5, step: 0.05, unit: "×", def: MC_TUNE[k], owner: "src/features/creatures/senses.ts",
      get: () => SENSE[k], set: (v) => { const st = boundStage(); if (st) st.setTuning({ [k]: num(v) }); else setSense({ [k]: num(v) }); } });
  }
  /* The camera */
  out.push(
    onStage({ key: "camera.fov", label: "Field of view", group: "Camera", hint: "Wider sees more round the edges, narrower looks flatter.", kind: "number", min: 15, max: 100, step: 1, unit: "°", def: 40, owner: VIEWER }, (st) => st.camera.fov, (st, v) => { st.camera.fov = num(v); st.camera.updateProjectionMatrix(); st.dirty = true; }),
    onStage({ key: "camera.turn", label: "Turn speed", group: "Camera", hint: "How fast a drag turns the view.", kind: "number", min: 0.1, max: 3, step: 0.05, unit: "×", def: 1, owner: VIEWER }, (st) => st.controls.rotateSpeed, (st, v) => { st.controls.rotateSpeed = num(v); }),
    onStage({ key: "camera.zoom", label: "Zoom speed", group: "Camera", hint: "How fast the wheel or a pinch zooms.", kind: "number", min: 0.1, max: 3, step: 0.05, unit: "×", def: 1, owner: VIEWER }, (st) => st.controls.zoomSpeed, (st, v) => { st.controls.zoomSpeed = num(v); }),
    onStage({ key: "camera.glide", label: "Glide", group: "Camera", hint: "How long the view keeps moving after you let go (0 stops at once).", kind: "number", min: 0, max: 0.5, step: 0.01, def: 0.12, owner: VIEWER }, (st) => (st.controls.enableDamping ? st.controls.dampingFactor : 0), (st, v) => { const x = num(v); st.controls.enableDamping = x > 0; if (x > 0) st.controls.dampingFactor = x; }),
  );
  /* Play's moves (the player in Play): the same sliders Play shows, named by move. */
  for (const m of MOVES) for (const sl of m.sliders) {
    const k = sl.key;
    if (typeof MOVE_DEF[k] !== "number") continue;
    out.push({ key: `play.${k}`, label: `${m.name}: ${sl.label}`, group: "Play moves", hint: m.how, kind: "number", min: sl.min, max: sl.max, step: sl.step, unit: sl.unit, def: MOVE_DEF[k] as number, owner: "src/features/playtest/physics.ts",
      get: () => MOVE[k] as number, set: (v) => { (MOVE as Record<string, number>)[k] = num(v); } });
  }
  return out;
}

let done = false;
/** Once per tab. */
export function registerStageSettings() {
  if (done) return;
  done = true;
  registerSettings(stageSettings());
}
