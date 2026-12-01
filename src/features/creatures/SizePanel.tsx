"use client";
/**
 * 🕳 SIMROOM (J, 1 Dec 2026: "I want the spider to have new leg types too, maybe we'll make it smaller which is why I
 * want sliders for all of that"): sliders per creature in the room's control pane, applied live.
 *
 * - The live spider: size, height, upper leg, lower leg, leg thickness (brain.ts `Build`).
 * - A model put in the room: size, height, thickness, and one slider per part kind its nodes are named for (leg, arm,
 *   claw, coxa … tarsus; every femur together), so 🦵 SPIDERLEGS' segments and 🦀 CRAB2's arms each get their own.
 * Kept per creature or model name in this browser and put back each time it is in the room. "Copy for its card" puts
 * the numbers on the clipboard as a `sim_build` block for its .card.json (the Helper does not write cards yet).
 */
import * as React from "react";
import { Copy, RotateCcw } from "lucide-react";
import { BUILD, BUILD_RANGE, buildOf, setBuild, type Build, type Creature, type World } from "./brain";
import type { CreatureStage } from "./CreatureStage";
import { kindsOf } from "./room";

const KEEP = "polio.creatures.build.v1";
type Kept = Record<string, Record<string, number>>;
export function readBuilds(): Kept { try { return JSON.parse(localStorage.getItem(KEEP) ?? "{}") as Kept; } catch { return {}; } }
function keepBuild(name: string, b: Record<string, number> | null) {
  const all = readBuilds();
  if (b) all[name] = b; else delete all[name];
  try { localStorage.setItem(KEEP, JSON.stringify(all)); } catch { /* this visit only */ }
}
/** The key a creature's build is kept under: one for every spider (they are one kind), one per rival kind. */
export const creatureKey = (c: Creature) => (c.name.startsWith("Rival") ? "creature:rival" : "creature:spider");
const MODEL_RANGE = { min: 0.25, max: 3 };
const PART_RANGE = { min: 0.4, max: 2.2 };
const label = (k: string) => k[0]!.toUpperCase() + k.slice(1);

/** Kept builds put back on whatever is in the room and has none yet (called on the room's tick). */
export function applyKept(w: World, stage: CreatureStage | null) {
  const kept = readBuilds();
  for (const c of w.creatures) { const b = kept[creatureKey(c)]; if (b && !c.build) setBuild(c, b as Partial<Build>); }
  for (const m of stage?.models ?? []) { const b = kept[`model:${m.name}`]; if (b && !Object.keys(m.build).length) stage!.setModelBuild(m.name, b); }
}

export function SizePanel({ w, stage, c, redraw }: { w: World; stage: CreatureStage | null; c: Creature | null; redraw: () => void }) {
  const models = stage?.models ?? [];
  const targets = [...(c ? [{ id: creatureKey(c), name: c.name }] : []), ...models.map((m) => ({ id: `model:${m.name}`, name: m.name }))];
  const [pick, setPick] = React.useState("");
  const [note, setNote] = React.useState("");
  const t = targets.find((x) => x.id === pick) ?? targets[0];
  if (!t) return <div data-creatures-sizes="" style={{ color: "rgba(255,255,255,.7)", fontSize: 10.5 }}>Nothing in the room to size yet.</div>;
  const model = t.id.startsWith("model:") ? models.find((m) => `model:${m.name}` === t.id) ?? null : null;

  const rows: { key: string; label: string; hint: string; min: number; max: number; value: number }[] = [];
  if (model) {
    const b = model.build;
    rows.push({ key: "size", label: "Size", hint: "The whole model", ...MODEL_RANGE, value: b.size ?? 1 });
    rows.push({ key: "height", label: "Height", hint: "Stretch it up (it stays on the floor)", min: 0.5, max: 2.5, value: b.height ?? 1 });
    if (model.parts.length) rows.push({ key: "thick", label: "Thickness", hint: "Every leg, arm and claw thicker or thinner", min: 0.4, max: 2.5, value: b.thick ?? 1 });
    for (const k of kindsOf(model)) rows.push({ key: k, label: label(k), hint: `Every part named ${k} (left and right together): its length`, ...PART_RANGE, value: b[k] ?? 1 });
  } else if (c) {
    const b = buildOf(c);
    for (const k of Object.keys(BUILD) as (keyof Build)[]) rows.push({ key: k, label: BUILD_RANGE[k].label, hint: BUILD_RANGE[k].hint, min: BUILD_RANGE[k].min, max: BUILD_RANGE[k].max, value: b[k] });
  }
  const current = (): Record<string, number> => Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const set = (key: string, v: number) => {
    if (model) { stage!.setModelBuild(model.name, { [key]: v }); keepBuild(t.id, { ...model.build }); }
    else {
      /* Every creature of this kind takes it (two spiders stay alike). */
      for (const x of w.creatures) if (creatureKey(x) === t.id) setBuild(x, { [key]: v } as Partial<Build>);
      if (c) keepBuild(t.id, { ...buildOf(c) });
    }
    setNote(""); redraw();
  };
  const reset = () => {
    if (model) { model.build = {}; keepBuild(t.id, null); }
    else { for (const x of w.creatures) if (creatureKey(x) === t.id) setBuild(x, BUILD); keepBuild(t.id, null); }
    setNote(""); redraw();
  };
  const copy = () => {
    const v = current(), round = (n: number) => Math.round(n * 100) / 100;
    const sim_build = model
      ? { size: round(v.size ?? 1), height: round(v.height ?? 1), thickness: round(v.thick ?? 1), parts: Object.fromEntries(kindsOf(model).map((k) => [k, round(v[k] ?? 1)])) }
      : { size: round(v.size ?? 1), height: round(v.height ?? 1), leg_segments: { femur: round(v.femur ?? 1), tibia: round(v.tibia ?? 1) }, leg_thickness: round(v.thick ?? 1) };
    const text = JSON.stringify({ sim_build }, null, 2);
    (window as unknown as { __creatureCard?: string }).__creatureCard = text;
    void navigator.clipboard?.writeText(text).then(() => setNote("Copied: paste it into its card"), () => setNote("Copy blocked: the numbers are in the box below"));
  };

  return (
    <div data-creatures-sizes={t.id} style={{ color: "#fff", fontSize: 10.5 }}>
      {targets.length > 1 ? (
        <select data-creatures-size-target="" value={t.id} onChange={(e) => setPick(e.target.value)} title="Whose sizes"
          style={{ height: 20, width: "100%", borderRadius: 5, fontSize: 10.5, fontWeight: 700, color: "#fff", border: "1px solid rgba(255,255,255,.2)", background: "rgba(255,255,255,.07)", marginBottom: 4 }}>
          {targets.map((x) => <option key={x.id} value={x.id} style={{ background: "#120c1e" }}>{x.name}</option>)}
        </select>
      ) : null}
      {rows.map((r) => (
        <label key={r.key} data-creatures-size={r.key} title={r.hint} className="flex items-center gap-1" style={{ height: 20 }}>
          <span style={{ width: 74, flex: "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.label}</span>
          <input type="range" min={r.min} max={r.max} step={0.05} value={r.value} onChange={(e) => set(r.key, Number(e.target.value))} style={{ flex: 1, minWidth: 0 }} />
          <b style={{ width: 34, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>×{r.value.toFixed(2)}</b>
        </label>
      ))}
      {model && !model.parts.length ? <div style={{ opacity: 0.7, marginTop: 2 }}>No legs, arms or claws named in this model: size and height only.</div> : null}
      <div className="flex gap-1" style={{ marginTop: 4 }}>
        <button type="button" data-creatures-size-reset="" className="tactile inline-flex items-center gap-1" title="Back to as it was made" onClick={reset}
          style={{ height: 20, padding: "0 7px", borderRadius: 5, fontWeight: 700, color: "#fff", border: "1px solid rgba(255,255,255,.2)", background: "rgba(255,255,255,.07)" }}><RotateCcw style={{ width: 11, height: 11 }} />Reset</button>
        <button type="button" data-creatures-size-copy="" className="tactile inline-flex items-center gap-1" title="These numbers as a sim_build block for its .card.json" onClick={copy}
          style={{ height: 20, padding: "0 7px", borderRadius: 5, fontWeight: 700, color: "#fff", border: "1px solid rgba(255,207,93,.6)", background: "rgba(255,207,93,.16)" }}><Copy style={{ width: 11, height: 11 }} />Copy for its card</button>
      </div>
      {note ? <div data-creatures-size-note="" style={{ marginTop: 3, color: "#ffcf5d" }}>{note}</div> : null}
    </div>
  );
}
