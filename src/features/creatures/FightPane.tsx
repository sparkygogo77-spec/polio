"use client";
/**
 * ⚔ FIGHTS (J, 2 Dec: "give me good fights"; 1 Dec: "I need a camera shake setting and a radius around each mob that
 * shows not only how far it can see, hear, but also how far it can be heard and the strength of the waves of the camera
 * shake"): the sandbox's fight controls, under World size in the behaviour pane.
 * - Pick sides: each creature's chip goes none → red → blue; Fight sets red against blue. Brawl: everyone, each for itself.
 * - Camera shake: off / low / full. Slow motion. Replay of the last hit.
 * - Rings per creature (◎ on its chip, or All rings): sees, hears, can be heard (louder the heavier and faster), and
 *   its shake wave; a wave runs out on the ground at each hit and heavy step.
 * - Each fighter's health as a bar.
 */
import * as React from "react";
import { viewInterval } from "@/core/lib/atRest";
import type { ModelStage } from "@/features/models/viewer";
import type { ShakeMode } from "./fight";
import { sizeMember } from "@/features/models/stage/fights";

const INK = "#e8f1ff", DIM = "#9fb0c8", EDGE = "rgba(255,255,255,.14)";
const SIDE = { A: "#ff5a5a", B: "#5aa8ff" } as const;
const RING_KEY: [string, string][] = [["sees (cones)", "#7fd4ff"], ["hears", "#5dffa8"], ["can be heard", "#ffd479"], ["feels the ground", "#ff7a2a"], ["strike reach", "#ff5a5a"]];
/** 👁 SENSES: the Settings' rows (1× = the Minecraft numbers, mc.ts). */
const TUNE_ROWS: [string, string, string][] = [["sight", "Sight", "#7fd4ff"], ["hearing", "Hearing", "#5dffa8"], ["heard", "Can be heard", "#ffd479"], ["shake", "Shake", "#ff7a2a"], ["reach", "Strike reach", "#ff5a5a"], ["knock", "Knockback", "#e8f1ff"], ["damage", "Damage", "#ff5a5a"]];
const SAY: Record<string, string> = { approach: "closing in", circle: "circling", windup: "winding up", strike: "striking", recover: "recovering", backoff: "backing off", stagger: "staggered", fight: "fighting" };
const btn = (on = false, tint = "#7fd4ff"): React.CSSProperties => ({ minHeight: 24, padding: "2px 6px", color: on ? "#04121c" : INK, background: on ? tint : "rgba(255,255,255,.06)", border: "1px solid " + (on ? tint : EDGE), font: "inherit", fontWeight: 700, lineHeight: 1.1, borderRadius: 6 });

type FS = ReturnType<ModelStage["fightState"]>;

export function FightPane({ stage, members }: { stage: () => ModelStage | null; members: { id: string; name: string }[] }) {
  const [side, setSide] = React.useState<Record<string, "A" | "B">>({});
  const [fs, setFs] = React.useState<FS | null>(null);
  React.useEffect(() => {
    const t = viewInterval(() => { const st = stage(); if (st?.fightState) { const now = st.fightState(); setFs((was) => (JSON.stringify(now) === JSON.stringify(was) ? was : now)); } }, 300);
    return () => window.clearInterval(t);
  }, [stage]);
  const [settings, setSettings] = React.useState(false);
  const [tune, setTune] = React.useState<Record<string, number>>(() => stage()?.tuning?.() ?? {});
  const st = stage();
  if (!st?.fightState) return null;
  const rings = new Set(st.ringsOn());
  const cycle = (id: string) => setSide((s) => { const n = { ...s }; if (!n[id]) n[id] = "A"; else if (n[id] === "A") n[id] = "B"; else delete n[id]; return n; });
  const a = members.filter((m) => side[m.id] === "A").map((m) => m.id), b = members.filter((m) => side[m.id] === "B").map((m) => m.id);
  const fighters = (fs?.fighters ?? []).filter((f) => f.phase || f.foe || f.hp < f.maxHp);
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? id;
  return (
    <div data-fights="" className="flex flex-col gap-1 rounded-md" style={{ padding: "5px 6px", background: "rgba(255,90,90,.05)", border: "1px solid " + EDGE }}>
      <span style={{ color: INK, fontWeight: 700 }}>⚔ Fights</span>
      <div className="flex flex-wrap gap-1" title="Click a creature to put it on red, then blue, then off; ◎ shows its rings">
        {members.map((m) => {
          const s = side[m.id];
          return (
            <span key={m.id} className="flex items-center" style={{ border: "1px solid " + (s ? SIDE[s] : EDGE), borderRadius: 6, overflow: "hidden" }}>
              <button type="button" data-fight-pick={m.id} data-side={s ?? ""} onClick={() => cycle(m.id)} className="tactile"
                style={{ padding: "2px 6px", color: s ? "#04121c" : INK, background: s ? SIDE[s] : "rgba(255,255,255,.06)", border: "none", font: "inherit", maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</button>
              <button type="button" data-rings={m.id} aria-pressed={rings.has(m.id)} title="Its rings: sees, hears, can be heard, shake" onClick={() => { st.setRings(m.id, !rings.has(m.id)); setFs(st.fightState()); }} className="tactile"
                style={{ padding: "2px 5px", color: rings.has(m.id) ? "#04121c" : DIM, background: rings.has(m.id) ? "#ffd479" : "transparent", border: "none", borderLeft: "1px solid " + EDGE, font: "inherit" }}>◎</button>
            </span>
          );
        })}
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
        <button type="button" data-fight-go="" disabled={!a.length || !b.length} title="Red against blue: each goes for the nearest of the other side" onClick={() => st.matchup(a, b)} className="tactile" style={{ ...btn(), opacity: a.length && b.length ? 1 : 0.5 }}>Fight</button>
        <button type="button" data-brawl="" title="Everyone here, each for itself" onClick={() => st.brawl()} className="tactile" style={btn(false)}>Brawl</button>
        <button type="button" data-fight-stop="" title="No new fights (the ones going on end by themselves)" onClick={() => st.stopFights()} className="tactile" style={btn(false)}>Stop</button>
      </div>
      {/* 🦖 C129FIGHT: each one's size in blocks, nose to tail; Real is its true size, 1,200 the giant test */}
      <div data-fight-sizes="" className="grid items-center gap-1" style={{ gridTemplateColumns: "minmax(0,1fr) 64px auto auto", color: DIM }}>
        {(fs?.fighters ?? []).filter((f) => members.some((m) => m.id === f.id)).map((f) => {
          const put = (long: number | null) => { sizeMember(st, f.id, long); setFs(st.fightState()); };
          return (
            <React.Fragment key={f.id}>
              <span className="truncate" title={nameOf(f.id)}>{nameOf(f.id)}</span>
              <input key={f.long} type="number" data-fight-size={f.id} aria-label={`${nameOf(f.id)}: blocks long`} title="Blocks long: type a size, then Enter" min={0.2} max={3000} defaultValue={Math.round(f.long * 10) / 10}
                onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} onBlur={(e) => { const v = Number(e.currentTarget.value); if (v > 0 && Math.abs(v - f.long) > 0.06) put(v); }}
                style={{ width: "100%", minHeight: 24, padding: "2px 4px", color: INK, background: "rgba(255,255,255,.06)", border: "1px solid " + EDGE, borderRadius: 6, font: "inherit" }} />
              <button type="button" data-fight-real={f.id} title="Back to its real size" onClick={() => put(null)} className="tactile" style={btn(false)}>Real</button>
              <button type="button" data-fight-giant={f.id} title="1,200 blocks long" onClick={() => put(1200)} className="tactile" style={btn(false)}>1,200</button>
            </React.Fragment>
          );
        })}
      </div>
      <div className="flex items-center gap-1" style={{ color: DIM }}>
        <span style={{ flex: "none", width: 82 }}>Camera shake</span>
        {(["off", "low", "full"] as ShakeMode[]).map((m) => (
          <button type="button" key={m} data-shake={m} aria-pressed={fs?.shake === m} onClick={() => { st.setShake(m); setFs(st.fightState()); }} className="tactile" style={{ ...btn(fs?.shake === m), flex: 1, textTransform: "capitalize" }}>{m}</button>
        ))}
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
        <button type="button" data-slowmo="" aria-pressed={!!fs?.slow} title="A quarter speed" onClick={() => { st.setSlow(!st.slow()); setFs(st.fightState()); }} className="tactile" style={btn(!!fs?.slow)}>Slow-mo</button>
        <button type="button" data-replay="" title="The last hit again, slowly (2.5 s before it to 1 s after); it stops on the hit: a spark where it touched, a red arrow the way and as far as it knocked" disabled={!fs?.events.some((e) => e.kind === "hit") || !!fs?.replaying} onClick={() => st.replayLastHit()} className="tactile" style={{ ...btn(!!fs?.replaying, "#ffd479"), opacity: fs?.events.some((e) => e.kind === "hit") ? 1 : 0.5 }}>{fs?.replaying ? "Replaying" : "Replay hit"}</button>
        <button type="button" data-rings="all" aria-pressed={rings.size > 0} onClick={() => { st.setRings("all", rings.size === 0); setFs(st.fightState()); }} className="tactile" style={btn(rings.size > 0, "#ffd479")}>{rings.size ? "Rings off" : "All rings"}</button>
      </div>
      {rings.size ? (
        <div className="flex flex-wrap gap-x-2" style={{ color: DIM }}>
          {RING_KEY.map(([k, c]) => <span key={k}><span style={{ color: c }}>◯</span> {k}</span>)}
        </div>
      ) : null}
      {/* 👁 SENSES (J: "where are my settings to adjust all these rings and values"): every ring and range in one place. */}
      <button type="button" data-fight-settings="" aria-expanded={settings} onClick={() => setSettings(!settings)} className="tactile flex items-center justify-between" style={{ ...btn(settings), justifyContent: "space-between" }}>
        <span>Settings</span><span>{settings ? "▾" : "▸"}</span>
      </button>
      {settings ? (
        <div className="flex flex-col gap-0.5">
          {TUNE_ROWS.map(([k, label, c]) => {
            const v = tune[k] ?? 1;
            return (
              <label key={k} className="grid items-center gap-1" style={{ gridTemplateColumns: "92px 1fr 40px", color: DIM }}>
                <span><span style={{ color: c }}>●</span> {label}</span>
                <input type="range" data-tune={k} min={0} max={4} step={0.05} value={v} onChange={(e) => { st.setTuning({ [k]: Number(e.target.value) }); setTune(st.tuning()); }} />
                <span style={{ color: INK, textAlign: "right" }}>{v.toFixed(2)}×</span>
              </label>
            );
          })}
          <span style={{ color: DIM, lineHeight: 1.3 }}>Each creature&apos;s own sight, cone width, hearing and reach are under Senses in its pane, or drag the round handles in the view (rings on).</span>
          <button type="button" data-tune-reset="" onClick={() => { st.setTuning(null); setTune(st.tuning()); }} className="tactile" style={btn(false, "#ffd479")}>Reset to Minecraft</button>
        </div>
      ) : null}
      {fighters.length ? (
        <div className="grid gap-x-2 gap-y-0.5" style={{ gridTemplateColumns: "auto 1fr auto" }}>
          {fighters.map((f) => (
            <React.Fragment key={f.id}>
              <span style={{ color: f.dead ? DIM : INK, maxWidth: 110, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nameOf(f.id)}</span>
              <span data-fight-hp={f.id} data-value={f.hp} className="relative self-center overflow-hidden rounded" style={{ height: 6, background: "rgba(255,255,255,.08)" }}>
                <span className="absolute inset-y-0 left-0" style={{ width: `${Math.round((f.hp / Math.max(1, f.maxHp)) * 100)}%`, background: f.hp / f.maxHp > 0.5 ? "#5dffa8" : f.hp / f.maxHp > 0.25 ? "#ffd479" : "#ff5a5a" }} />
              </span>
              <span style={{ color: DIM }}>{f.dead ? "dead" : f.fighting ? "fighting" : SAY[f.phase] ?? (f.phase || "—")}</span>
            </React.Fragment>
          ))}
        </div>
      ) : null}
    </div>
  );
}
