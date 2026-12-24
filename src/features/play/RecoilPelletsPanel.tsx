"use client";

import * as React from "react";
import { GripVertical } from "lucide-react";
import { Button, CopyButton, Select, Slider } from "@/core/ui";
import { openGunSettings, useGunSettings } from "./gunSettings/store";
import { CELL_CM, KICK_COUNT, chipCells, exportSimSpec, generateKickSequence, simulateShot, weapons, type Weapon } from "./recoilAndPellets";

const options = Object.entries(weapons).map(([value, { label }]) => ({ value, label }));

/** 🔧 C129GUNSET: a picture of how a gun kicks and spreads (it sets nothing). `embedded`: inside Gun settings, starting on the gun in
 *  hand (`start`). The lab's own window sends you there while a gun is in hand. */
export function RecoilPelletsPanel({ embedded = false, start: first }: { embedded?: boolean; start?: Weapon | null } = {}) {
  const live = useGunSettings(s => s.live) && !embedded;
  React.useEffect(() => { if (live) openGunSettings("kick"); }, [live]);
  return live ? null : <RecoilPreview key={first ?? ""} embedded={embedded} first={first ?? "olympia"} />;
}

function RecoilPreview({ embedded, first }: { embedded: boolean; first: Weapon }) {
  const [weapon, select] = React.useState<Weapon>(first);
  const [distance, range] = React.useState(2);
  const [start, setStart] = React.useState(0);
  const [shots, setShots] = React.useState(1);
  const [spec] = React.useState(() => exportSimSpec());
  const kicks = React.useMemo(() => generateKickSequence(weapon), [weapon]);
  const kick = kicks[(start + shots - 1) % KICK_COUNT]!;
  const panel = React.useRef<HTMLElement>(null);
  const drag = React.useRef({ x: 0, y: 0 });
  const grid = React.useId();

  function place(left: number, top: number) {
    const el = panel.current!;
    el.style.left = Math.max(0, Math.min(left, window.innerWidth - el.offsetWidth)) + "px";
    el.style.top = Math.max(0, Math.min(top, window.innerHeight - el.offsetHeight)) + "px";
  }
  React.useEffect(() => {
    if (embedded) return;
    const el = panel.current!;
    const fit = () => place(el.offsetLeft, el.offsetTop);
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [embedded]);

  // Retain a fraction of the preceding rotation between shots in the three-shot preview.
  let right = 0, up = 0;
  const hits = Array.from({ length: shots }, (_, i) => {
    const preset = kicks[(start + i) % KICK_COUNT]!;
    const points = simulateShot(weapon, distance, preset.index).hits.map(({ x, y }) =>
      ({ x: x + right, y: y + up }));
    const residual = preset.frames[12]!;
    right += distance * 100 * Math.tan(residual.yaw * Math.PI / 180);
    up += distance * 100 * Math.tan(residual.pitch * Math.PI / 180);
    return points;
  }).flat();
  const cells = chipCells(hits);
  const span = Math.max(40, ...hits.map(h => Math.ceil(Math.hypot(h.x, h.y) / 25) * 25 + 10));
  const curve = (axis: "pitch" | "yaw") => kick.frames.map(f =>
    [f.timeMs / kick.durationMs * 280, 44 - f[axis] * 26 / weapons[weapon].pitchDeg].join(",")).join(" ");

  return <aside ref={panel} aria-label="Recoil and pellets"
    className={embedded ? "grid gap-2 pt-2" : "fixed top-12 left-12 z-40 grid max-h-[95dvh] w-80 max-w-full gap-2 overflow-auto rounded-lg border border-border bg-panel p-3 text-plain text-fg shadow-xl"}>
    <header className="flex items-center justify-between">
      {!embedded && <Button variant="ghost" size="xs" className="touch-none cursor-move" aria-label="Move recoil panel"
        onPointerDown={e => {
          const el = panel.current!;
          drag.current = { x: e.clientX - el.offsetLeft, y: e.clientY - el.offsetTop };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) place(e.clientX - drag.current.x, e.clientY - drag.current.y);
        }}
        onKeyDown={e => {
          const el = panel.current!;
          if (!e.key.startsWith("Arrow")) return;
          e.preventDefault();
          place(el.offsetLeft + (e.key === "ArrowRight" ? 12 : e.key === "ArrowLeft" ? -12 : 0),
            el.offsetTop + (e.key === "ArrowDown" ? 12 : e.key === "ArrowUp" ? -12 : 0));
        }}><GripVertical /> Recoil & pellets</Button>}
      {/* Gun settings has a React root of its own, without the app's actions that CopyButton needs */}
      {embedded ? <Button size="xs" title="Copy Unreal sim-spec" onClick={() => void navigator.clipboard?.writeText(spec).catch(() => {})}>Copy Unreal JSON</Button>
        : <CopyButton size="xs" text={spec} tooltip="Copy Unreal sim-spec">Unreal JSON</CopyButton>}
    </header>
    <div className="flex items-center gap-3">
      <Select aria-label="Weapon" options={options} value={weapon} onChange={v => {
        select(v as Weapon); setStart(0); setShots(1);
      }} />
      <Slider aria-label="Distance in metres" min={0} max={30} step={1} value={[distance]}
        onValueChange={v => range(v[0]!)} readout={v => v + " m"} />
    </div>
    <svg role="img" aria-label="Impact pattern and chipped cells" className="w-full rounded-md bg-elevated"
      viewBox={[-span * 1.6, -span, span * 3.2, span * 2].join(" ")}>
      <defs><pattern id={grid} patternUnits="userSpaceOnUse" x={-CELL_CM/2} y={-CELL_CM/2} width={CELL_CM} height={CELL_CM}>
        <path d={`M0 ${CELL_CM}V0H${CELL_CM}`} stroke="var(--border)" strokeWidth=".3" fill="none" />
      </pattern></defs>
      <rect x="-50%" y="-50%" width="100%" height="100%" fill={`url(#${grid})`} />
      {[.33,.66,1].map(r => <circle key={r} r={span*r} stroke="var(--fg-muted)" strokeOpacity=".4" fill="none" strokeWidth={span/120} />)}
      {cells.map(c => <rect key={c.x + "," + c.y} x={(c.x-.5)*CELL_CM} y={(-c.y-.5)*CELL_CM}
        width={CELL_CM} height={CELL_CM} fill="var(--down)" opacity={.25 + .0075*c.damagePercent}>
        <title>{`${c.damagePercent}% damage`}</title></rect>)}
      {hits.map((h,i) => <circle key={i} cx={h.x} cy={-h.y} r={span/42} fill="var(--accent)" />)}
    </svg>
    <div className="flex justify-between text-fg-muted" aria-live="polite">
      <span>{hits.length} hits · {cells.length} cells · {Math.max(...cells.map(c => c.damagePercent))}% max</span>
      <span>Outer ring {span} cm</span>
    </div>
    <div className="flex justify-between">
      <strong>Kick {kick.index + 1} / {KICK_COUNT}</strong>
      <span><span className="text-accent">Pitch</span> · Yaw · {kick.durationMs} ms</span>
    </div>
    <svg role="img" aria-label="Pitch and yaw over time" viewBox="0 0 280 68" className="w-full rounded-md bg-elevated">
      <path d="M0 44H280" stroke="var(--border)" />
      <polyline points={curve("pitch")} stroke="var(--accent)" strokeWidth="2" fill="none" />
      <polyline points={curve("yaw")} stroke="currentColor" fill="none" />
    </svg>
    <div className="grid grid-cols-2 gap-2">
      <Button variant="primary" sound="confirm" onClick={() => {
        setStart((start + shots) % KICK_COUNT); setShots(3);
      }}>Fire Burst</Button>
      <Button onClick={() => { setStart((start + shots) % KICK_COUNT); setShots(1); }}>Cycle Kick</Button>
    </div>
  </aside>;
}
