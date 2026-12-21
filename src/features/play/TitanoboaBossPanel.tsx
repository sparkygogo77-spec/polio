"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GripVertical, Pause, Play, RotateCcw, X } from "lucide-react";
import { Button, CopyButton, Switch } from "@/core/ui";
import {
  createBoa, hearBoa, hitBoaScale, setBoaWingman, stepBoa,
  TITANOBOA_SIM_SPEC as spec, type BoaState,
} from "./titanoboaBoss";

const hz = spec.ticksPerSecond;
const json = JSON.stringify(spec, null, 2);
const chip = "rounded bg-elevated px-2 py-1 tabular-nums";

function Lake({ s }: { s: BoaState }) {
  const { joints, wave, sonar } = s;
  const xs = [...joints.map(j => j[0]), ...s.players.map(p => p.x)];
  const zs = [...joints.map(j => j[2]), ...s.players.map(p => p.z)];
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const width = Math.max(190, Math.max(...xs) - Math.min(...xs) + 48, (Math.max(...zs) - Math.min(...zs) + 48) * 1.8);
  const submerged = s.phase === "stalk_submerged";
  const [x, , z] = joints[0]!;
  return <svg role="img" aria-label="Lake sonar showing the twenty segments and both players"
    className="w-full rounded-lg bg-accent-soft text-accent" viewBox={`${cx-width/2} ${cz-width/3.6} ${width} ${width/1.8}`}>
    {[30, 60, 90, 120, 150].map(r => <circle key={r} cx={64} cy={0} r={r} stroke="currentColor" opacity=".15" fill="none" />)}
    {sonar && submerged && <circle cx={sonar.x} cy={sonar.z} r={6 + (s.tick - sonar.tick) % 28}
      fill="none" stroke="currentColor" strokeDasharray="4 3" />}
    {wave && s.tick - wave.tick < 16 && <circle cx={wave.x} cy={wave.z} r={spec.breach_lunge.shockRadius * (s.tick - wave.tick + 1) / 16}
      fill="none" stroke="var(--warn)" strokeWidth={2} />}
    <g opacity={submerged ? 0.43 : 1}>
      {spec.spine.roles.map((role, i) => {
        const [a,,b] = joints[i]!, [c,,d] = joints[i+1]!;
        return <line key={role} x1={a} y1={b} x2={c} y2={d} stroke={i % 2 ? "var(--up)" : "currentColor"}
          strokeWidth={spec.spine.width} strokeLinecap="round"><title>{role}</title></line>;
      }).reverse()}
      <circle cx={x} cy={z} r={s.phase === "breach_lunge" ? 7 : 3} fill={s.phase === "breach_lunge" ? "var(--down)" : "var(--fg)"} />
    </g>
    {s.phase === "co_op_coil" && spec.co_op_coil.weakSegments.map((index, i) => {
      const [a,,b] = joints[index]!, [c,,d] = joints[index+1]!;
      return s.broken & (1 << i) ? null : <g key={index} transform={`translate(${(a+c)/2} ${(b+d)/2})`}>
        <circle r={7} fill="var(--warn)" style={{ filter: "drop-shadow(0 0 4px var(--warn))" }} />
        <text textAnchor="middle" y={3} fontSize={9} fill="var(--panel)">{i ? "B" : "A"}</text>
      </g>;
    })}
    {s.players.map(p => <g key={p.id} transform={`translate(${p.x} ${p.z})`}>
      <circle r={5} fill={p.id === s.victim ? "var(--down)" : "var(--fg)"} stroke="var(--panel)" />
      <text y={-8} textAnchor="middle" fontSize={9} stroke="var(--panel)" strokeWidth={2} paintOrder="stroke" fill="var(--fg)">{p.id}</text>
    </g>)}
  </svg>;
}

export function TitanoboaBossPanel({ onClose }: { onClose: () => void }) {
  const [s, set] = useState(() => createBoa());
  const [paused, pause] = useState(false);
  const [pos, move] = useState<{ left: number; top: number }>();
  const drag = useRef<[number, number]>([0, 0]);
  function update(action: (state: BoaState) => void) {
    set(prev => {
      const next = structuredClone(prev);
      action(next);
      return next;
    });
  }
  const stopped = paused || !s.hp || !s.players[0]!.hp;
  useEffect(() => {
    if (stopped) return;
    const timer = window.setInterval(() => update(stepBoa), 1000 / hz);
    return () => window.clearInterval(timer);
  }, [stopped]);

  if (typeof document === "undefined") return null;
  const grip = s.phase === "co_op_coil";
  const stalk = s.phase === "stalk_submerged";
  const remaining = ((grip ? spec.co_op_coil.ticks : spec.breach_lunge.jawTicks) - s.age) / hz;
  const status = !s.hp ? "Titanoboa defeated" : !s.players[0]!.hp ? "J down · Reset to retry"
    : grip ? `J trapped · Mate has ${remaining.toFixed(2)}s to break both scales`
    : !stalk ? `Jaws open · Snap in ${remaining.toFixed(2)}s`
    : s.sonar ? "Submerged · Tracking J" : s.outcome ? `J ${s.outcome} · Submerged` : "Submerged · Listening for splashes";
  return createPortal(<section role="dialog" aria-label="Titanoboa co-op lab"
    className="fixed z-[60] max-h-[90dvh] w-80 max-w-[96vw] overflow-auto rounded-xl border border-border bg-panel p-3 text-plain text-fg shadow-2xl"
    style={pos ?? { right: 16, top: "5vh" }} onPointerDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()}>
    <header className="flex items-center gap-1 pb-2">
      <div className="flex flex-1 touch-none cursor-grab select-none items-center gap-1 font-semibold text-large"
        onPointerDown={e => {
          const rect = e.currentTarget.parentElement!.parentElement!.getBoundingClientRect();
          drag.current = [e.clientX - rect.left, e.clientY - rect.top];
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const box = e.currentTarget.parentElement!.parentElement!;
          move({ left: Math.max(0, Math.min(innerWidth - box.offsetWidth, e.clientX - drag.current[0])),
            top: Math.max(0, Math.min(innerHeight - box.offsetHeight, e.clientY - drag.current[1])) });
        }}><GripVertical size={14}/>Titanoboa · 200 × 20</div>
      <Button size="iconXs" aria-label={paused ? "Resume" : "Pause"} onClick={() => pause(!paused)}>{paused ? <Play/> : <Pause/>}</Button>
      <Button size="iconXs" aria-label="Reset" onClick={() => { set({ ...createBoa(), wingman: s.wingman }); pause(false); }}><RotateCcw/></Button>
      <Button size="iconXs" aria-label="Close" onClick={onClose}><X/></Button>
    </header>
    <Lake s={s}/>
    <div className="my-2 flex justify-between">
      <span className={chip}>Boa {s.hp}/{spec.hp} HP</span>
      {s.players.map(p => <span key={p.id} className={chip}>{p.id} {p.hp} HP</span>)}
    </div>
    <p className="mb-2 font-medium tabular-nums">{status}</p>
    <div className="flex gap-1">
      <Button size="xs" variant="primary" disabled={!stalk || !!s.sonar || stopped} onClick={() => update(b => hearBoa(b, "J", "splash"))}>Splash</Button>
      {([0, 1] as const).map(i => {
        const broken = !!(s.broken & (1 << i));
        return <Button key={i} className="flex-1" size="xs" variant={broken ? "up" : "default"}
          disabled={!grip || broken || stopped} onClick={() => update(b => hitBoaScale(b, "Mate", i))}>
          Scale {i ? "B" : "A"} · {broken ? "Broken" : "Hit"}
        </Button>;
      })}
    </div>
    <label className="my-2 flex items-center justify-between">AI Wingman rescue
      <Switch size="sm" checked={s.wingman} onCheckedChange={v => update(b => setBoaWingman(b, v))}/>
    </label>
    <CopyButton size="xs" variant="outline" className="w-full" text={json} label="Titanoboa spec" tooltip="Copy Unreal / Fabric JSON">Copy Unreal / Fabric JSON</CopyButton>
  </section>, document.body);
}

