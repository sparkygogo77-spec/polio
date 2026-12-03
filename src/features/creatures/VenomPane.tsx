"use client";
/**
 * 🕷 SPIDERACT (J, 3 Dec 2026: "I should be able to customize the acidity and destruction and texture and consistency of
 * its venom and the damage and effects"; "an animation of the spider missing each type of leg"): the selected spider's
 * venom settings and its legs, in the sandbox pane. Six venoms to try as buttons (each a different thing), one slider
 * per thing J named, Spit now, and a button per leg that tears it off (it never grows back).
 */
import * as React from "react";
import type { ModelStage } from "@/features/models/viewer";
import { TEXTURES, VENOM_TAKES, type Venom } from "./venom";

const INK = "#fff", DIM = "rgba(255,255,255,.62)", EDGE = "rgba(255,255,255,.16)";
const chip = (on: boolean): React.CSSProperties => ({ color: on ? INK : DIM, background: on ? "rgba(155,226,45,.22)" : "rgba(255,255,255,.06)", border: `1px solid ${on ? "rgba(155,226,45,.7)" : EDGE}`, borderRadius: 6, padding: "1px 6px", font: "inherit", cursor: "pointer" });

function Row({ label, attr, max, value, shown, title, set }: { label: string; attr: string; max: number; value: number; shown: string; title: string; set: (v: number) => void }) {
  return (
    <label className="flex items-center gap-2" style={{ color: DIM }} title={title}>
      <span style={{ width: 76, flex: "none" }}>{label}</span>
      <input type="range" data-venom-slider={attr} min={0} max={max} step={max > 1 ? 0.5 : 0.01} value={value} onChange={(e) => set(Number(e.target.value))} className="min-w-0 flex-1" />
      <span style={{ width: 34, flex: "none", textAlign: "right", color: INK }}>{shown}</span>
    </label>
  );
}

/** Whether a sandbox member has anything to show here (it spits, or it has legs to lose). */
export const hasVenomPane = (stage: ModelStage | null, id: string): boolean => { const s = stage?.venomState?.(id); return !!s && (s.can || !!s.legs); };

export function VenomPane({ stage, id }: { stage: () => ModelStage | null; id: string }) {
  const [, tick] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => { const t = setInterval(tick, 500); return () => clearInterval(t); }, []);
  const s = stage()?.venomState?.(id) ?? null;
  if (!s || (!s.can && !s.legs)) return null;
  const v = s.venom, pc = (x: number) => `${Math.round(x * 100)}%`;
  const set = (p: Partial<Venom>) => { stage()?.setVenom(p); tick(); };
  const take = VENOM_TAKES.find((t) => JSON.stringify(t.venom) === JSON.stringify(v))?.id ?? "";
  return (
    <div data-venom-pane={id} className="flex flex-col gap-1">
      {s.can ? (
        <>
          <div data-venom-takes="" className="flex flex-wrap gap-1">
            {VENOM_TAKES.map((t) => <button key={t.id} type="button" data-venom-take={t.id} aria-pressed={take === t.id} title={t.hint} style={chip(take === t.id)} onClick={() => set(t.venom)}>{t.label}</button>)}
          </div>
          <Row label="Acidity" attr="acidity" max={1} value={v.acidity} shown={pc(v.acidity)} title="How fast a puddle eats down into the ground, and how hard it burns" set={(x) => set({ acidity: x })} />
          <Row label="Destruction" attr="destruction" max={1} value={v.destruction} shown={pc(v.destruction)} title="How wide and deep the hole gets (0: no hole)" set={(x) => set({ destruction: x })} />
          <Row label="Consistency" attr="consistency" max={1} value={v.consistency} shown={v.consistency < 0.34 ? "thin" : v.consistency < 0.67 ? "runny" : "thick"} title="Thin: a wide spray of small drops, soon gone. Thick: one heavy glob, a puddle that stays" set={(x) => set({ consistency: x })} />
          <Row label="Damage" attr="damage" max={20} value={v.damage} shown={`${v.damage}`} title="Health taken when the spit hits (a creature has 20)" set={(x) => set({ damage: x })} />
          <div className="flex flex-wrap items-center gap-1" style={{ color: DIM }}><span style={{ width: 76, flex: "none" }}>Texture</span>
            {TEXTURES.map((t) => <button key={t} type="button" data-venom-texture={t} aria-pressed={v.texture === t} style={chip(v.texture === t)} onClick={() => set({ texture: t })}>{t}</button>)}
          </div>
          <div className="flex flex-wrap items-center gap-x-2" style={{ color: DIM }}><span style={{ width: 76, flex: "none" }}>Effects</span>
            {([["burn", "Burns", "The puddle hurts what stands in it"], ["slow", "Slows", "What it hits or stands in it moves at half pace"], ["smoke", "Smoke", "Puddles smoke"], ["glow", "Glow", "The venom glows"]] as const).map(([k, label, hint]) => (
              <label key={k} className="flex items-center gap-1" title={hint}><input type="checkbox" data-venom-effect={k} checked={v.effects[k]} onChange={(e) => set({ effects: { ...v.effects, [k]: e.target.checked } })} />{label}</label>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" data-venom-spit="" title="It stops and spits: at what it fights, else at the ground ahead" style={chip(s.holding)} onClick={() => { stage()?.spit(id); tick(); }}>Spit now</button>
            <span data-venom-now="" style={{ color: DIM }}>{s.spits} spits · {s.melted} blocks melted{s.slowed.length ? ` · slowed: ${s.slowed.length}` : ""}</span>
          </div>
        </>
      ) : null}
      {s.legs ? (
        <div data-legs-pane="" className="flex flex-col gap-1" style={{ borderTop: s.can ? `1px solid ${EDGE}` : undefined, paddingTop: s.can ? 4 : 0 }}>
          <span data-legs-now={s.legs.legs} style={{ color: INK }}>Legs: <b>{s.legs.legs}</b> of {s.legs.all.length}{s.legs.lost.length ? <span style={{ color: DIM }}> · lost for good: {s.legs.lost.map((k) => s.legs!.names[k]).join(", ")} · walks at {Math.round(s.legs.speed * 100)}%</span> : <span style={{ color: DIM }}> · a croc or crab bite can tear one off; it never grows back</span>}</span>
          <div className="flex flex-wrap gap-1">
            {s.legs.all.map((k) => { const gone = s.legs!.lost.includes(k); return <button key={k} type="button" data-leg-rip={k} disabled={gone} title={gone ? "Gone for good" : `Tear off its ${s.legs!.names[k]}`} style={{ ...chip(false), opacity: gone ? 0.4 : 1, textDecoration: gone ? "line-through" : undefined }} onClick={() => { stage()?.ripLeg(id, k); tick(); }}>{s.legs!.names[k]!.replace(" leg", "")}</button>; })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
