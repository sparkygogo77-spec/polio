"use client";

import { useEffect, useRef, useState } from "react";
import { GripHorizontal, X } from "lucide-react";
import { Button, CopyButton, Segmented } from "@/core/ui";
import { useSettingValue } from "@/core/settings/useSetting";
import {
  createSuit, fitArmor, IRON_MAN_SIM_SPEC as spec, sampleSuit, stepSuit, validateArmorFit,
  type Body, type Piece, type Pose, type SuitInput, type SuitSnapshot,
} from "./ironManRig";

const json = JSON.stringify(spec, null, 2);
const labels: Record<Pose, string> = {
  ground: "Ground", hover: "Hover", boost: "Boost",
  fire_left: "Aim left", fire_right: "Aim right", dual_fire: "Aim both",
};

function Projection({ body, state, side }: { body: Body; state: SuitSnapshot; side: boolean }) {
  const v = sampleSuit(state);
  const fit = fitArmor(body);
  const order: Piece[] = ["boots", "legs", "chest", "helmet", "pauldrons", "arms"];
  const light = "var(--info)";
  return <g transform={side ? "translate(53 10)" : "translate(17 10)"}>
    {body === "armor_stand" && <rect x="-6" y="23" width="12" height="1" fill="var(--fg-muted)" />}
    {order.map(piece => fit[piece].map(([x, y, z, w, h, d], i) => {
      const arm = piece === "arms" || piece === "pauldrons";
      const left = i === 1;
      const angle = left ? v.leftDeg : v.rightDeg;
      const glow = left ? v.left : v.right;
      const jet = left ? v.leftJet : v.rightJet;
      const start = side ? z : x;
      const width = side ? d : w;
      const center = start + width / 2;
      const scale = Math.max(.18, Math.cos(angle * Math.PI / 180));
      const transform = !arm ? undefined : side
        ? 'rotate(' + -angle + ' 0 2)'
        : 'translate(0 2) scale(1 ' + scale + ') translate(0 -2)';
      const palmY = side ? 10 : 2 + 8 * scale;
      return <g key={piece + i} opacity={side && arm && !left ? .56 : 1}>
        <rect x={start} y={y} width={width} height={h} fill="none" stroke="var(--fg-muted)"
          strokeDasharray=".6 .5" strokeWidth=".14" />
        <g transform={transform}>
          <rect x={start + .16} y={y + .16} width={width - .32} height={h - .32} rx=".55"
            fill={piece === "pauldrons" || piece === "boots" ? "var(--accent)" : "var(--elevated)"}
            stroke="var(--fg-muted)" strokeWidth=".18" />
          <path d={`M${start + .7} ${y + 1}h${width - 1.4}`} stroke="var(--fg-muted)" strokeWidth=".22" />
          {piece === "helmet" && <rect x={side ? 1 : -2.9} y={y + 3} width={side ? 2.8 : 5.8}
            height="1.4" rx=".4" fill="var(--accent)" />}
          {piece === "chest" && <path d={side ? "M1 4h1v4H1z" : "M-3 4L0 6L3 4V6L0 8L-3 6Z"}
            fill={v.chestBurst ? light : "var(--accent)"} />}
          {piece === "boots" && <path d={`M${center - 1} ${y + h}h2l-1 ${6 * v.bootJets}Z`}
            fill={light} opacity={v.bootJets} />}
          {piece === "arms" && <path d={`M${center - .8} 12h1.6l-.8 ${7 * jet}Z`} fill={light} opacity={jet} />}
        </g>
        {piece === "arms" && <g transform={side ? transform : undefined}>
          <circle cx={center} cy={palmY} r={glow.radiusPx + glow.insetPx / 2} fill="var(--panel)" />
          <circle cx={center} cy={palmY} r={glow.radiusPx} fill={spec.palm.color}
            stroke={light} strokeWidth=".3" opacity={glow.intensity} />
          {glow.beamWidthPx > 0 && <>
            {side && <path d="M0 11V22" stroke={light} strokeWidth={glow.beamWidthPx} />}
            <circle cx={center} cy={palmY} r={1.5 + glow.sparkKick} fill="none"
              stroke={light} strokeWidth=".25" strokeDasharray=".5 .6" opacity={glow.sparkKick} />
          </>}
        </g>}
      </g>;
    }))}
    {side && v.chestBurst && <path d="M2 6H22" stroke={light} strokeWidth="1.25" />}
  </g>;
}

export function IronManRigPanel({ onClose }: { onClose?: () => void }) {
  const [body, setBody] = useState<Body>("player");
  const [state, setState] = useState(() => createSuit());
  const [pos, setPos] = useState<{ left: number; top: number }>();
  const drag = useRef({ x: 0, y: 0 });
  const panel = useRef<HTMLDivElement>(null);
  const motion = useSettingValue<string>("effects.motion");
  const busy = state.phase === "fire" || state.phase === "cooldown";
  const running = busy || state.blend < spec.timing.blend || state.queued ||
    (state.phase === "charge" && state.elapsed < spec.timing.charge);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setState(s => stepSuit(s).state), 1000 / spec.timing.hz);
    return () => window.clearInterval(timer);
  }, [running]);

  function send(input: SuitInput) {
    setState(s => stepSuit(s, input).state);
  }
  const aiming = state.pose.includes("fire");
  const view = motion === "off" ? { ...state, blend: spec.timing.blend, elapsed: state.phase === "fire" ? 0 : state.elapsed } : state;
  const v = sampleSuit(view);
  const fit = validateArmorFit(body);
  return <div ref={panel} data-iron-man-rig="" style={pos ?? { right: 16, top: 72 }}
    className="fixed z-50 grid max-h-[calc(100dvh-5rem)] w-[min(22rem,calc(100vw-2rem))] gap-2 overflow-auto rounded-lg border border-border bg-panel p-3 text-large text-fg shadow-xl">
    <header className="flex items-center gap-2">
      <Button size="iconXs" variant="ghost" className="touch-none cursor-grab" aria-label="Drag armor panel"
        onPointerDown={e => {
          if (e.button !== 0) return;
          const rect = panel.current!.getBoundingClientRect();
          drag.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const node = panel.current!;
          setPos({
            left: Math.max(0, Math.min(innerWidth - node.offsetWidth, e.clientX - drag.current.x)),
            top: Math.max(0, Math.min(innerHeight - node.offsetHeight, e.clientY - drag.current.y)),
          });
        }}><GripHorizontal /></Button>
      <strong className="flex-1">Flight armor</strong>
      <span className={fit.valid ? "text-up" : "text-down"}>{fit.valid ? "6/6 fitted" : fit.violations.join(", ")}</span>
      {onClose && <Button variant="ghost" size="iconXs" aria-label="Close armor panel" onClick={onClose}><X /></Button>}
    </header>
    <Segmented aria-label="Armor mount" value={body} onChange={v => setBody(v as Body)}
      options={[{ value: "player", label: "Player" }, { value: "armor_stand", label: "Armor stand" }]} />
    <div className="rounded-md border border-border bg-elevated/40">
      <svg viewBox="0 0 78 42" className="w-full" role="img" aria-label="Front and side armor with dashed neutral fit boundaries">
        <Projection body={body} state={view} side={false} />
        <Projection body={body} state={view} side />
      </svg>
      <div className="flex justify-around pb-2 text-plain text-fg-muted"><span>Front</span><span>Side · L {Math.round(v.leftDeg)}° / R {Math.round(v.rightDeg)}°</span></div>
    </div>
    <div className="grid grid-cols-3 gap-1">
      {(Object.keys(labels) as Pose[]).map(p => <Button key={p} size="xs" disabled={busy}
        variant={p === state.pose ? "subtle" : "default"} aria-pressed={p === state.pose}
        onClick={() => send({ pose: p })}>{labels[p]}</Button>)}
    </div>
    <div className="flex justify-between text-plain text-fg-muted">
      <span className="capitalize">{state.phase} {state.phase === "charge" && Math.round(v.charge * 100) + "%"}</span>
      <span>10% block damage per pulse</span>
    </div>
    <div className="grid grid-cols-3 gap-1">
      <Button size="xs" disabled={busy || state.phase === "charge"} onClick={() => send({ pose: aiming ? state.pose : "dual_fire", charge: true })}>Charge</Button>
      <Button size="xs" variant="primary" disabled={busy || state.queued} onClick={() => send({ pose: aiming ? state.pose : "dual_fire", fire: true })}>Fire</Button>
      <Button size="xs" disabled={busy || state.queued} onClick={() => send({ pose: "dual_fire", fire: true, unibeam: true })}>+ Chest</Button>
    </div>
    <CopyButton size="xs" variant="outline" text={json} label="Armor simulation">Copy Unreal / Fabric JSON</CopyButton>
  </div>;
}
