"use client";

import { useEffect, useRef, useState } from "react";
import { GripHorizontal, X } from "lucide-react";
import { Button, CopyButton, Select, Slider, Switch } from "@/core/ui";
import {
  adsPresets, resolveLeftHandOffset, sampleCoupledBreathing, solveAdsViewmodel,
  stepReloadBar, type Box, type Gun,
} from "./adsViewmodelRules";

const options = Object.entries(adsPresets).map(([value, p]) => ({ value, label: p.label }));

// Rear projection, using the same Y and Z axes as the clearance solver.
function Envelope({ bounds: { min, max }, ghost = false }: { bounds: Box; ghost?: boolean }) {
  return <rect x={min[2]} y={-max[1]} width={max[2] - min[2]} height={max[1] - min[1]}
    rx={0.4} fill="currentColor" fillOpacity={ghost ? 0 : 0.18} stroke="currentColor"
    strokeWidth={0.26} strokeDasharray={ghost ? "0.6 0.5" : undefined} />;
}

export function AdsViewmodelPanel({ onClose }: { onClose?: () => void } = {}) {
  const [gun, setGun] = useState<Gun>("m1911");
  const [blend, setBlend] = useState(1);
  const [breathing, setBreathing] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const [bar, setBar] = useState(() => stepReloadBar(0, 1));
  const [position, setPosition] = useState<{ left: number; top: number }>();
  const panel = useRef<HTMLElement>(null);
  const drag = useRef({ x: 0, y: 0 });
  const loading = bar.stage !== "ready";
  const reloadStart = useRef(0);

  useEffect(() => {
    if (!breathing && !loading) return;
    let frame: number;
    function tick(now: number) {
      if (breathing) setSeconds(now / 1000);
      if (loading) {
        const sample = (now - reloadStart.current) / 2400;
        setBar(last => stepReloadBar(last.progress, sample));
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [breathing, loading]);

  const p = adsPresets[gun];
  const view = solveAdsViewmodel(gun, blend);
  const parts = Object.values(p.parts);
  const fit = resolveLeftHandOffset(p.hand, parts, p.minClearance);
  const pose = sampleCoupledBreathing(seconds, blend, breathing ? 0.35 : 0).gun;
  const x = 150 * (1 + view.xAnchor);
  const y = 64 * (1 - view.yAnchor);

  return <section ref={panel} aria-label="ADS viewmodel" style={position ?? { right: 12, top: 56 }}
    className="fixed z-40 max-h-[85dvh] w-80 max-w-[96vw] space-y-3 overflow-auto rounded-lg border border-border bg-panel p-3 text-large text-fg shadow-xl"
    onPointerDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
    <div className="flex items-center">
      <Button variant="ghost" size="sm" className="flex-1 touch-none cursor-grab justify-start"
        title="Drag to move or double-click to reset" onDoubleClick={() => setPosition(undefined)}
        onPointerDown={e => {
          const rect = panel.current!.getBoundingClientRect();
          drag.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const rect = panel.current!.getBoundingClientRect();
          setPosition({
            left: Math.max(0, Math.min(innerWidth - rect.width, e.clientX - drag.current.x)),
            top: Math.max(0, Math.min(innerHeight - rect.height, e.clientY - drag.current.y)),
          });
        }}>
        <GripHorizontal /> ADS viewmodel
      </Button>
      {onClose && <Button variant="ghost" size="iconXs" aria-label="Close" onClick={onClose}><X /></Button>}
    </div>
    <Select aria-label="Gun" className="w-full" options={options} value={gun} onChange={v => setGun(v as Gun)} />
    <div className="flex items-center gap-3">
      ADS <Slider aria-label="ADS blend" min={0} max={1} step={0.01} value={[blend]}
        onValueChange={([value]) => setBlend(value ?? 0)} readout={v => Math.round(v * 100) + "%"} />
    </div>
    <figure className="rounded-md border border-border bg-active">
      <svg viewBox="0 0 300 128" role="img" aria-label="Rear sight and support hand. Dashed outline shows the original hand position.">
        <path d="M0 64H300 M150 0V128" stroke="currentColor" opacity=".15" strokeDasharray="3 4" />
        <g transform={`translate(${x} ${y}) scale(${view.scale * 2.3}) translate(${pose.z} ${4 - pose.y})`}>
          {parts.map((part, i) => <Envelope key={i} bounds={part} />)}
          <path d="M-2 -3V-4.6H-1V-3 M1 -3V-4.6H2V-3" fill="currentColor" />
          <circle cy="-4" r=".32" fill="currentColor" className="text-accent" />
          <g className="text-fg-muted"><Envelope bounds={p.hand} ghost /></g>
          <g className="text-up"><Envelope bounds={fit.hand} /></g>
        </g>
        <path d={`M${x - 28} ${y}h16 m24 0h16`} stroke="currentColor" className="text-accent" />
      </svg>
      <figcaption className="flex justify-between px-2 pb-2 text-plain tabular-nums">
        <span>{view.scale.toFixed(2)}× · {view.fov.toFixed(1)}° FOV</span>
        <span className="text-up">Hand gap {fit.clearance.toFixed(2)} cm</span>
      </figcaption>
    </figure>
    <label className="flex items-center justify-between">Shared breathing
      <Switch checked={breathing} onCheckedChange={setBreathing} />
    </label>
    <div className="flex items-center justify-between">
      <Button size="xs" disabled={loading} onClick={() => {
        reloadStart.current = performance.now();
        setBar(stepReloadBar(0, 0));
      }}>Demo reload</Button>
      <span className="tabular-nums capitalize">{bar.stage.replace("_", " ")} · {Math.floor(bar.progress * 100)}%</span>
    </div>
    <div role="progressbar" aria-label="Reload" aria-valuenow={bar.progress * 100} className="h-1 overflow-hidden rounded-full bg-active">
      <div className="h-full origin-left bg-accent" style={{ transform: `scaleX(${bar.progress})` }} />
    </div>
    <CopyButton size="sm" className="w-full" tooltip="Copy tuning JSON"
      text={JSON.stringify({ gun, blend, breathing, preset: p, view, handOffset: fit.offset }, null, 2)}>
      Copy tuning JSON
    </CopyButton>
  </section>;
}
