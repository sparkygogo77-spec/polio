"use client";
/**
 * 👑 DOOM_BOSS_COOP_LAB: the floating Doom boss box. It runs the real server-side fight (doomBossCoop.ts) at 20 ticks a
 * second: HP bar with the 65% / 30% phase lines, a phase picker, what he is doing right now (telegraph crackle, twin-beam
 * targets, chunk timer, vent window, stagger), buttons to shoot the anchors / capacitors / Doom himself, the AI partner switch,
 * J's Lantern shield and cover, and one-click copies of the multiplayer snapshot and the Unreal sim-spec.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Copy, GripVertical, Pause, Play, RotateCcw, X } from "lucide-react";
import { Button, Switch } from "@/core/ui";
import {
  DOOM_BOSS_SIM_SPEC, DoomBossFight, PHASE_2_AT, PHASE_3_AT, PHASE_NAMES, TIMINGS, WINGMAN_ID, exportBossSnapshot,
  type BossEvent, type BossPhase,
} from "./doomBossCoop";

import { useModHub } from "./modHubPresets";

const TICK = 1 / 20;
const ME = "J";
const MODE_WORDS: Record<string, string> = {
  hover: "hovering", beam_telegraph: "charging twin beams", beam_fire: "firing twin beams",
  lift_rip: "ripping a chunk", lift_carry: "holding the chunk", lift_recover: "recovering",
  nova_pull: "pulling debris in", nova_vent: "palms open: VENT", staggered: "STAGGERED", nova_recover: "recovering", defeated: "defeated",
};
const name = (id: string | null) => (id === WINGMAN_ID ? "partner" : id ?? "—");
const say = (e: BossEvent): string | null => {
  switch (e.type) {
    case "telegraph": return `Green crackle: beams on ${name(e.left as string)} + ${name(e.right as string)}`;
    case "cover_break": return `${String(e.id).replace("cover_", "")}'s cover broke`;
    case "player_hit": return `${name(e.id as string)} hit by ${e.source} for ${e.taken}`;
    case "phase": return `Phase ${e.phase}: ${e.name}`;
    case "lift_rip": return `Ripped chunk #${e.liftedChunkSeed}`;
    case "anchor_break": return `${e.id === "anchor_a" ? "Anchor A" : "Anchor B"} broken by ${name(e.by as string)}`;
    case "implode": return "Chunk imploded on Doom: underbelly open";
    case "throw": return `Chunk thrown at ${name(e.at as string)}`;
    case "vent_open": return "Vent open: shoot both capacitors!";
    case "capacitor_break": return `${e.side} capacitor broken by ${name(e.by as string)}`;
    case "stagger": return "Doom staggered: punish him";
    case "nova_detonate": return "Monarch Nova detonated";
    case "defeated": return "Doom defeated";
    default: return null;
  }
};

export function DoomBossCoopPanel({ onClose }: { onClose: () => void }) {
  const wingman = useModHub(state => state.config.mobs.boss.wingman);
  const fight = React.useRef<DoomBossFight>(null as unknown as DoomBossFight);
  if (!fight.current) fight.current = new DoomBossFight({ seed: 1, wingman });
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const [running, setRunning] = React.useState(true);
  const [at, setAt] = React.useState({ x: 0, y: 0 });
  const [log, setLog] = React.useState<string[]>([]);
  const [note, setNote] = React.useState("");

  const take = React.useCallback((ev: BossEvent[]) => {
    const lines = ev.map(say).filter((x): x is string => !!x);
    if (lines.length) setLog((l) => [...lines.reverse(), ...l].slice(0, 8));
    redraw();
  }, []);

  React.useEffect(() => {
    if (fight.current.s.wingman !== wingman) take(fight.current.setWingman(wingman));
  }, [wingman, take]);

  React.useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => take(fight.current.step(TICK)), TICK * 1000);
    return () => window.clearInterval(id);
  }, [running, take]);

  const drag = React.useRef<{ x: number; y: number } | null>(null);
  const copy = async (what: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setNote(`${what} copied.`); } catch { setNote(`Couldn't reach the clipboard (browser blocked it).`); }
  };

  const f = fight.current, s = f.s, me = f.player(ME), cover = f.coverOf(ME);
  const hpPct = (s.hp / s.maxHp) * 100;
  const restart = () => { fight.current = new DoomBossFight({ seed: (s.seed + 1) >>> 0, wingman: s.wingman }); setLog([]); redraw(); };
  const chip = (on: boolean, text: string, color = "#7dff8a") => (
    <span className="rounded px-1.5 py-0.5 text-[11px]" style={{ background: on ? `${color}33` : "rgba(255,255,255,.06)", color: on ? color : "rgba(255,255,255,.45)" }}>{text}</span>
  );

  const box = <div role="dialog" aria-label="Doom boss co-op" data-doom-boss-coop onWheel={(ev) => ev.stopPropagation()}
    onPointerDown={(ev) => ev.stopPropagation()}
    style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
    className="fixed right-4 top-20 z-[60] flex max-h-[80vh] w-80 flex-col overflow-hidden rounded-xl border border-white/10 bg-black/70 text-small text-white shadow-2xl backdrop-blur-md">
    <div className="flex cursor-grab items-center gap-1 border-b border-white/10 px-2 py-1.5" onPointerDown={e => {
      if (e.button !== 0 || (e.target as Element).closest("button")) return;
      drag.current = { x: e.clientX - at.x, y: e.clientY - at.y };
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
      onLostPointerCapture={() => { drag.current = null; }}
      onPointerMove={e => {
        if (drag.current && e.currentTarget.hasPointerCapture(e.pointerId))
          setAt({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y });
      }}>
      <GripVertical className="size-3.5 opacity-60" />
      <span className="font-bold text-[#7dff8a]">👑 Doom boss (co-op)</span>
      <button aria-label={running ? "Pause" : "Run"} className="ml-auto rounded p-0.5 hover:bg-white/10" onClick={() => setRunning((r) => !r)}>
        {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      </button>
      <button aria-label="Restart" className="rounded p-0.5 hover:bg-white/10" onClick={restart}><RotateCcw className="size-3.5" /></button>
      <button aria-label="Close" className="rounded p-0.5 hover:bg-white/10" onClick={onClose}><X className="size-3.5" /></button>
    </div>
    <div className="space-y-2 overflow-y-auto p-2">
      {/* HP + phase */}
      <div>
        <div className="flex items-baseline justify-between text-[11px]">
          <span className="font-semibold">Phase {s.phase}: {PHASE_NAMES[s.phase]}</span>
          <span className="opacity-70">{Math.round(s.hp)} / {s.maxHp}</span>
        </div>
        <div className="relative mt-1 h-2.5 overflow-hidden rounded bg-white/10" data-doom-hp={Math.round(hpPct)}>
          <div className="h-full rounded" style={{ width: `${hpPct}%`, background: s.phase === 1 ? "#7dff8a" : s.phase === 2 ? "#ffd27a" : "#ff6a5a" }} />
          <div className="absolute inset-y-0 w-px bg-white/70" style={{ left: `${PHASE_2_AT * 100}%` }} />
          <div className="absolute inset-y-0 w-px bg-white/70" style={{ left: `${PHASE_3_AT * 100}%` }} />
        </div>
        <div className="mt-1 grid grid-cols-3 gap-1">
          {([1, 2, 3] as BossPhase[]).map((p) => (
            <Button key={p} size="xs" variant={s.phase === p ? "default" : "ghost"} data-doom-phase={p} onClick={() => take(f.jumpToPhase(p))}>Phase {p}</Button>
          ))}
        </div>
      </div>

      {/* what he's doing */}
      <div className="rounded bg-white/5 p-1.5">
        <div className="text-[11px] font-semibold" data-doom-mode={s.mode}>{MODE_WORDS[s.mode]} <span className="opacity-60">· cape: {s.cape === "regal_cloak" ? "regal cloak" : "flight billow"} · hover {s.hover}</span></div>
        <div className="mt-1 flex flex-wrap gap-1">
          {s.phase === 1 && <>
            {chip(s.beams.crackle, `crackle ${s.mode === "beam_telegraph" ? Math.max(0, TIMINGS.telegraph - s.modeT).toFixed(1) + "s" : ""}`)}
            {chip(!!s.beams.leftTarget, `L → ${name(s.beams.leftTarget)}`, "#4ad8ff")}
            {chip(!!s.beams.rightTarget, `R → ${name(s.beams.rightTarget)}`, "#4ad8ff")}
            {chip(s.beams.firing, "firing", "#ff6a5a")}
          </>}
          {s.phase === 2 && <>
            {chip(!!s.chunk, s.chunk ? `chunk 7×7×5 · implode ${s.chunk.implosionT.toFixed(1)}s` : "no chunk", "#ffd27a")}
            {chip(s.underbellyT > 0, `underbelly ${s.underbellyT.toFixed(1)}s`, "#ff6a5a")}
          </>}
          {s.phase === 3 && <>
            {chip(s.mode === "nova_pull", `pull ${s.mode === "nova_pull" ? Math.max(0, TIMINGS.novaPull - s.modeT).toFixed(1) + "s" : ""}`, "#ffd27a")}
            {chip(s.ventOpen, `vent ${s.ventOpen ? Math.max(0, TIMINGS.novaVent - s.modeT).toFixed(1) + "s" : ""}`, "#ff6a5a")}
            {chip(s.mode === "staggered", `stagger ${s.mode === "staggered" ? Math.max(0, TIMINGS.stagger - s.modeT).toFixed(1) + "s" : ""}`)}
          </>}
          {chip(f.damageMult() !== 1, `damage ×${f.damageMult()}`, "#ffffff")}
        </div>
      </div>

      {/* shoot things */}
      <div className="grid grid-cols-2 gap-1">
        <Button size="xs" data-doom-hit="" disabled={s.mode === "defeated"} onClick={() => take(f.damageBoss(ME, 50))}>Hit Doom (50)</Button>
        <Button size="xs" variant="ghost" disabled={s.mode === "defeated"} onClick={() => take(f.damageBoss(ME, 150))}>Big hit (150)</Button>
        {(["anchor_a", "anchor_b"] as const).map((id) => { const a = s.anchors.find((x) => x.id === id); return (
          <Button key={id} size="xs" variant="ghost" data-doom-anchor={id} disabled={!a?.alive || s.mode !== "lift_carry"} onClick={() => take(f.shootAnchor(id, ME))}>
            {id === "anchor_a" ? "Anchor A" : "Anchor B"} {a ? (a.alive ? `(${a.hp})` : "✕") : ""}
          </Button>); })}
        {(["left", "right"] as const).map((side) => (
          <Button key={side} size="xs" variant="ghost" data-doom-capacitor={side} disabled={!s.ventOpen || s.capacitors[side] <= 0} onClick={() => take(f.shootCapacitor(side, ME))}>
            {side === "left" ? "Left" : "Right"} capacitor {s.phase === 3 ? (s.capacitors[side] > 0 ? `(${s.capacitors[side]})` : "✕") : ""}
          </Button>))}
      </div>

      {/* co-op + J */}
      <div className="space-y-1 rounded bg-white/5 p-1.5">
        <label className="flex items-center justify-between">AI co-op partner<Switch checked={s.wingman} onCheckedChange={(v) => useModHub.getState().patchConfig({ mobs: { boss: { wingman: v } } })} /></label>
        <label className="flex items-center justify-between">Green Lantern shield (J)<Switch checked={!!me?.shield} onCheckedChange={(v) => { f.setShield(ME, v); redraw(); }} /></label>
        {s.players.map((p) => { const c = f.coverOf(p.id); return (
          <div key={p.id} className="flex items-center gap-1 text-[11px]" data-doom-player={p.id}>
            <span className="w-14 truncate">{name(p.id)}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded bg-white/10"><div className="h-full bg-[#7dff8a]" style={{ width: `${(p.hp / p.maxHp) * 100}%` }} /></div>
            <span className="w-16 text-right opacity-70">{p.down ? "down" : `${Math.round(p.hp)} hp`}</span>
            <span className="w-20 text-right opacity-70">cover {c?.broken ? "broken" : `${c?.integrity ?? 0}%`}</span>
          </div>); })}
        <div className="grid grid-cols-3 gap-1">
          <Button size="xs" variant="ghost" onClick={() => take(f.damagePlayer(ME, 20))}>Hurt J 20</Button>
          <Button size="xs" variant="ghost" onClick={() => { f.healPlayers(); redraw(); }}>Heal all</Button>
          <Button size="xs" variant="ghost" disabled={!cover} onClick={() => { f.resetCover(); redraw(); }}>New cover</Button>
        </div>
      </div>

      {/* export */}
      <div className="grid grid-cols-2 gap-1">
        <Button size="xs" variant="ghost" data-doom-copy-snapshot="" onClick={() => copy("Snapshot", JSON.stringify(exportBossSnapshot(f)))}><Copy className="size-3" />Snapshot JSON</Button>
        <Button size="xs" variant="ghost" data-doom-copy-spec="" onClick={() => copy("Unreal sim-spec", JSON.stringify(DOOM_BOSS_SIM_SPEC, null, 2))}><Copy className="size-3" />Unreal sim-spec</Button>
      </div>
      {note && <p role="status" className="text-[11px] opacity-70">{note}</p>}

      {log.length > 0 && <ul className="space-y-0.5 border-t border-white/10 pt-1 text-[11px] opacity-80" data-doom-log="">
        {log.map((l, i) => <li key={`${i}-${l}`}>{l}</li>)}
      </ul>}
    </div>
  </div>;
  return typeof document === "undefined" ? box : createPortal(box, document.body);
}
