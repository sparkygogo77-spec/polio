"use client";
/**
 * 🧠 INTELLIGENT_MOBS_LAB: the floating AI lab box over the sandbox you Play in. One click spawns J's test set (civilians,
 * cows, pigs and three secret agents) in front of you; switches show the brain: each mob's view cone (green when it sees
 * you), the ghost where it thinks you are, the arc of where it heard you (wide far away, narrow close up) and the radio links
 * between agents. The read-out lists every mob's state; the log keeps the latest callouts ("Contact, north-east, thirty out").
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { GripVertical, X } from "lucide-react";
import { Button, Switch } from "@/core/ui";
import type { PlayKit } from "./kit";
import { DEBUG_FLAGS, DEBUG_LABELS, IntelligentMobsLab, SPECIES, type DebugFlag, type Species } from "./intelligentMobs";

const KEY = "polio.intelligentMobs.debug.v1";
const SINGLES: Species[] = ["villager", "cow", "pig", "mib_agent", "knight", "blacksmith", "wizard"];
const STATE_WORDS: Record<string, string> = {
  idle: "idle", wander: "wandering", flee: "fleeing", panic: "panicking", freeze: "frozen", hands_up: "hands up", scatter: "running off",
  alert: "alert", investigate: "checking a sound", search: "searching", engage: "fighting", flank: "flanking", radio: "on the radio", dead: "down",
};
const loadDebug = (): Partial<Record<DebugFlag, boolean>> => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; } };

export function IntelligentMobsPanel({ kit, onClose }: { kit?: PlayKit | null; onClose: () => void }) {
  const [lab, setLab] = React.useState<IntelligentMobsLab | null>(null);
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const [at, setAt] = React.useState({ x: 0, y: 0 });
  const [voices, setVoices] = React.useState(true);
  const [words, setWords] = React.useState(true);

  React.useEffect(() => {
    if (!kit) return;
    const l = new IntelligentMobsLab(kit);
    for (const [k, v] of Object.entries(loadDebug())) if ((DEBUG_FLAGS as readonly string[]).includes(k)) l.setDebug(k as DebugFlag, !!v);
    l.start(); setLab(l);
    const id = window.setInterval(redraw, 250);
    return () => { window.clearInterval(id); l.dispose(); setLab(null); };
  }, [kit]);
  React.useEffect(() => { if (lab) { lab.voices.on = voices; lab.voices.speak = words; } }, [lab, voices, words]);

  const drag = (e: React.PointerEvent) => {
    const sx = e.clientX - at.x, sy = e.clientY - at.y;
    const move = (m: PointerEvent) => setAt({ x: m.clientX - sx, y: m.clientY - sy });
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const flag = (f: DebugFlag, on: boolean) => {
    lab?.setDebug(f, on);
    try { localStorage.setItem(KEY, JSON.stringify(lab?.debug ?? {})); } catch { /* this visit only */ }
    redraw();
  };
  /* the first click also wakes the browser's sound (it stays silent until you press something) */
  const act = (fn: (l: IntelligentMobsLab) => void) => { if (!lab) return; lab.voices.unlock(); fn(lab); redraw(); };

  const live = !!lab?.live, info = lab?.info() ?? [];
  const box = <div role="dialog" aria-label="Intelligent mobs" data-intelligent-mobs onWheel={(ev) => ev.stopPropagation()}
    onPointerDown={(ev) => ev.stopPropagation()}
    style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
    className="fixed bottom-4 left-4 z-[60] flex max-h-[78vh] w-80 flex-col overflow-hidden rounded-xl border border-white/10 bg-black/70 text-small text-white shadow-2xl backdrop-blur-md">
    <div className="flex cursor-grab items-center gap-1 border-b border-white/10 px-2 py-1.5" onPointerDown={drag}>
      <GripVertical className="size-3.5 opacity-60" />
      <span className="font-bold text-[#4ad8ff]">🧠 Intelligent mobs</span>
      <span className="ml-auto rounded bg-white/10 px-1.5 text-[11px]">{info.length} out</span>
      <button aria-label="Close" className="rounded p-0.5 hover:bg-white/10" onClick={onClose}><X className="size-3.5" /></button>
    </div>
    <div className="space-y-2 overflow-y-auto p-2">
      {!live && <p className="rounded bg-amber-500/15 px-2 py-1 text-amber-200">Press Play in the sandbox first.</p>}
      <div className="grid grid-cols-2 gap-1">
        <Button size="xs" disabled={!live} onClick={() => act((l) => l.spawnPreset())}>Spawn test set</Button>
        <Button size="xs" disabled={!live} variant="ghost" onClick={() => act((l) => l.clear())}>Clear all</Button>
      </div>
      <div className="flex flex-wrap gap-1">{SINGLES.map((s) =>
        <Button key={s} size="xs" variant="ghost" disabled={!live} onClick={() => act((l) => l.spawn(s, 10))}>+ {SPECIES[s].label}</Button>)}
        <Button size="xs" variant="ghost" disabled={!live} title="Rolls a role: about 1 in 10 is a secret agent" onClick={() => act((l) => l.spawnRolled())}>+ Random villager</Button>
      </div>

      <div className="rounded-lg bg-white/5 p-1.5">
        <div className="mb-1 font-bold opacity-80">Brain view</div>
        {DEBUG_FLAGS.map((f) => <label key={f} className="flex items-center justify-between py-0.5">
          {DEBUG_LABELS[f]}<Switch checked={!!lab?.debug[f]} disabled={!lab} onCheckedChange={(v) => flag(f, v)} />
        </label>)}
        <label className="flex items-center justify-between py-0.5">Radio sound<Switch checked={voices} onCheckedChange={setVoices} /></label>
        <label className="flex items-center justify-between py-0.5">Spoken callouts<Switch checked={words} onCheckedChange={setWords} /></label>
        <p className="mt-1 opacity-60">Green cone: sees you. Red ghost: where it saw you. Orange: a guess by ear. Blue: a teammate&apos;s radio call.</p>
      </div>

      <div className="rounded-lg bg-white/5 p-1.5">
        <div className="mb-1 flex justify-between font-bold opacity-80"><span>Mobs</span>{lab && lab.hurt > 0 && <span className="text-red-300">You took {lab.hurt}</span>}</div>
        {info.length === 0 && <p className="opacity-60">None yet.</p>}
        {info.map((m) => <div key={m.id} className="flex items-center gap-1 py-px">
          <span className="w-24 truncate">{m.label}</span>
          <span className={m.hostile ? "text-red-300" : "opacity-80"}>{STATE_WORDS[m.state] ?? m.state}</span>
          <span className="ml-auto text-[11px] opacity-70">{m.sees ? "👁 sees you" : m.memory ? `${m.memory.via === "sight" ? "saw" : m.memory.via === "radio" ? "told" : "heard"} ${m.memory.age}s` : ""}</span>
        </div>)}
      </div>

      <div className="rounded-lg bg-white/5 p-1.5">
        <div className="mb-1 font-bold opacity-80">What they said and did</div>
        {(lab?.log ?? []).length === 0 && <p className="opacity-60">Point a gun (hold right mouse), swing, or fire near them.</p>}
        {(lab?.log ?? []).map((l, i) => <div key={i} className="py-px opacity-90">{l.text}</div>)}
      </div>
    </div>
  </div>;
  return typeof document === "undefined" ? box : createPortal(box, document.body);
}
