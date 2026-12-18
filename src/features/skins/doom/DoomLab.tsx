"use client";

import * as React from "react";
import { Crosshair, Orbit, Sun, Zap, ChevronsRight, RotateCcw, X, ScanFace, Wind } from "lucide-react";
import { RateTen } from "@/features/verdict/RateTen";
import { levelOfScore } from "@/features/verdict/verdictRules";
import { sendVerdict, useVerdictLog, useVerdicts } from "@/features/verdict/verdictStore";
import { Stage } from "./stage";
import css from "./DoomLab.module.css";

const powers = [
  { key: "gauntlet", name: "Gauntlet", icon: Zap, guide: "Hold and sweep across stone to carve a 3-block trench." },
  { key: "twin", name: "Twin beams", icon: ChevronsRight, guide: "Hold to fire both palms. Aim at the base of a tower." },
  { key: "sphere", name: "Power sphere", icon: Orbit, guide: "Hold for 1.2 s, then release to launch at the pointer." },
  { key: "nova", name: "Nova", icon: Sun, guide: "Hold for 1.8 s, then release to blast everything nearby." },
] as const;

function Scores({ name, topic }: { name: string; topic: string }) {
  const question = "doom-monarch-range-v1-" + topic;
  const [option, setOption] = React.useState("Overall");
  const scores = useVerdicts(s => s.all[question]);
  const score = scores?.[option]?.score;
  const waiting = useVerdictLog(s => s.outbox.some(o => o.question === question && o.option === option));
  const aspects = topic === "mask" ? ["Overall", "Mask", "Animation", "Effects", "Cape"] :
    topic === "flight" ? ["Overall", "Animation", "Effects", "Physics"] : ["Overall", "Animation", "Effects", "Physics", "Destruction"];
  return <section className={css.scores} data-rate-doom={topic}>
    <h3>Rate {name}</h3>
    <div className={css.row}>{aspects.map(a => <button key={a} aria-pressed={a === option} onClick={() => setOption(a)}>{a}{scores?.[a]?.score ? " · " + scores[a]?.score : ""}</button>)}</div>
    <RateTen label={name + " " + option} score={score} onRate={n => {
      void sendVerdict(question, option, levelOfScore(n), "Doctor Doom · Monarch · " + name + " · " + option,
        { score: n, answer: false, several: true });
    }} />
    <small role="status">{waiting ? "Saved here · waiting for Helper" : score ? "Saved in Builder" : "Choose an aspect and score it from 1 to 10."}</small>
  </section>;
}

export default function DoomLab({ close }: { close: () => void }) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const host = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<Stage | null>(null);
  const [selected, select] = React.useState(0);
  const [special, review] = React.useState<"mask" | "flight" | null>(null);
  const [state, setState] = React.useState("Loading armour…");
  const [reset, restart] = React.useState(0);
  const [slow, setSlow] = React.useState(false);
  const [stats, read] = React.useState<Stage["stats"]>();
  const power = powers[selected]!;
  const choose = React.useCallback((index: number) => {
    const g = stage.current;
    if (!g) return;
    g.cancelCast();
    g.power = powers[index]!.key;
    if (special === "mask") g.camera(false);
    review(null);
    select(index);
    host.current?.focus();
  }, [special]);

  React.useEffect(() => {
    const el = dialog.current!;
    if (document.pointerLockElement) document.exitPointerLock();
    el.showModal();
    return () => el.close();
  }, []);
  React.useEffect(() => {
    const el = host.current!;
    setState("Loading armour…");
    read(undefined);
    setSlow(false);
    select(0);
    review(null);
    let g: Stage;
    try { g = new Stage(el); }
    catch { setState("WebGL 2 is unavailable. Enable graphics acceleration and retry."); return; }
    stage.current = g;
    g.onBad = () => setState("Armour failed to load. Use Reset to retry.");
    g.onReady = () => { setState(""); el.focus(); };
    g.onRead = () => read(g.stats);
    const stop = () => g.cancelCast();
    window.addEventListener("blur", stop);
    return () => { window.removeEventListener("blur", stop); stage.current = null; g.dispose(); };
  }, [reset]);
  React.useEffect(() => {
    const el = host.current!;
    const keys = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      if (/^Digit[1-4]$/.test(e.code)) choose(Number(e.code.slice(-1)) - 1);
      if (e.code === "KeyM" || e.code === "KeyH") { stage.current?.camera(true); review("mask"); }
    };
    el.addEventListener("keydown", keys);
    return () => el.removeEventListener("keydown", keys);
  }, [choose]);

  return <dialog ref={dialog} data-doom-lab="" className={css.lab} onCancel={e => { e.preventDefault(); close(); }} aria-label="Doctor Doom sandbox"
    onPointerDown={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
    <div className={css.shell}>
      <header><span>BUILDER &nbsp; / &nbsp; SANDBOX</span><h2>Doctor Doom</h2>
        <a href="/builder?sandbox=wild&seed=678230662">Creature world ↗</a>
        <button aria-label="Close Doom" onClick={close}><X size={18}/></button></header>
      <main>
        <div className={css.view} tabIndex={0} ref={host} aria-label="Aim and hold to cast" />
        {state && <div className={css.loading}>{state}</div>}
        <div className={css.meter} data-depth={stats?.depth} data-broken={stats?.broken} data-shots={stats?.shots} data-bursts={stats?.bursts}>
          <b>{stats?.broken ?? 0}</b> blocks broken　 <b>{stats?.depth ?? 0}</b> deep　 <b>{stats?.airborne ?? 0}</b> fragments
        </div>
        <div className={css.guide}>
          <strong>{special === "mask" ? "Mask view" : power.name}</strong> &nbsp; {special === "mask" ? "M toggles the full suit. Choose a power to return to aim view." : power.guide}
          <div><i style={{width: Math.round((stats?.charge ?? 0)*100)+"%"}} /></div>
        </div>
      </main>
      <aside>
        <div className={css.actions}>
          <button aria-pressed={slow} onClick={() => { if (stage.current) stage.current.slow = !slow; setSlow(!slow); host.current?.focus(); }}>0.3× Slow motion</button>
          <button onClick={() => restart(r => r + 1)}><RotateCcw size={14}/> Reset range</button>
        </div>
        <h3>Powers</h3>
        <div className={css.grid}>{powers.map(({key, name, icon: Icon}, i) =>
          <button key={key} aria-pressed={power.key === key && !special} onClick={() => choose(i)}>
            <Icon size={17}/>{name}<kbd>{i + 1}</kbd>
          </button>)}</div>
        <div className={css.row}>
          <button aria-pressed={special === "mask"} onClick={() => { stage.current?.camera(true); review("mask"); host.current?.focus(); }}><ScanFace size={15}/> Mask view</button>
          <button onClick={() => { stage.current?.toggleSuit(); review("mask"); host.current?.focus(); }}>{stats?.mask ? "Suit off" : "Suit on"}</button>
          <button aria-pressed={stats?.flight} onClick={() => { stage.current?.camera(false); stage.current?.toggleFly(); review("flight"); host.current?.focus(); }}><Wind size={15}/>{stats?.flight ? "Land" : "Fly"}</button>
          <button aria-label="Aim view" title="Aim view" onClick={() => { stage.current?.camera(false); choose(selected); }}><Crosshair size={15}/></button>
        </div>
        <Scores key={special ?? power.key} name={special === "mask" ? "the suit" : special === "flight" ? "flight" : power.name} topic={special ?? power.key}/>
        <p>WASD to move · Space to jump or rise · Shift to descend · M to change suit · Right-drag to orbit · Ctrl + wheel to zoom</p>
      </aside>
    </div>
  </dialog>;
}
