"use client";

import { useEffect, useRef, useState } from "react";
import { Droplets, Flame, GripHorizontal, RotateCcw, X } from "lucide-react";
import { Button, CopyButton, Segmented } from "@/core/ui";
import {
  BURN_ZONES, VILLAGER_BURN_SIM_SPEC as spec,
  createBurnState, extinguish, isBurning, panicInfo, saveWindowLeft, stepBurn, touchFlame, zoneStage,
  type BurnKind, type BurnStage, type BurnState, type BurnZone,
} from "./villagerBurn";

const json = JSON.stringify(spec, null, 2);
const zoneLabel: Record<BurnZone, string> = {
  head: "Head", torso: "Torso", leftArm: "Left arm", rightArm: "Right arm", leftLeg: "Left leg", rightLeg: "Right leg",
};
/** Blocky front-view silhouette; left limbs on the viewer's right like a facing villager. */
const boxes: Record<BurnZone, { x: number; y: number; w: number; h: number }> = {
  head: { x: 44, y: 4, w: 32, h: 32 },
  torso: { x: 40, y: 38, w: 40, h: 50 },
  rightArm: { x: 20, y: 38, w: 18, h: 48 },
  leftArm: { x: 82, y: 38, w: 18, h: 48 },
  rightLeg: { x: 41, y: 90, w: 18, h: 46 },
  leftLeg: { x: 61, y: 90, w: 18, h: 46 },
};
const stageFill: Record<BurnStage, string> = {
  clean: "#8b6a4e", warm: "#b0703d", singed: "#6b4128", charred: "#2c211b", burnt_out: "#121010",
};
const aiLabel = {
  idle: "Calm", flinch_pat: "Flinch & pat", panic_sprint: "PANIC: sprint + flail",
  drop_and_roll: "Drop & roll", recovering: "Recovering", down: "Down",
} as const;

function Body({ s, onTouch }: { s: BurnState; onTouch: (z: BurnZone) => void }) {
  return (
    <svg viewBox="0 0 120 140" className="mx-auto h-44 rounded-md bg-elevated" role="img"
      aria-label="Villager body: click a limb to set it alight">
      {BURN_ZONES.map(z => {
        const b = boxes[z];
        const zone = s.zones[z];
        const stage = zoneStage(zone);
        const glow = Math.min(1, zone.heat / 2);
        return (
          <g key={z} role="button" tabIndex={0} aria-label={`${zoneLabel[z]}: ${stage.replace("_", " ")}`}
            className="cursor-pointer" onClick={() => onTouch(z)}
            onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTouch(z); } }}>
            <rect {...b} fill={stageFill[stage]} stroke={s.origin === z ? "#fde047" : "#000"}
              strokeWidth={s.origin === z ? 2 : 1} shapeRendering="crispEdges" />
            {glow > 0.1 && (
              <rect {...b} fill="#ff7a1a" opacity={glow * 0.55} shapeRendering="crispEdges" pointerEvents="none" />
            )}
            {zone.burning && (
              <path pointerEvents="none" fill="#ffb020" opacity=".9"
                d={`M${b.x + 2} ${b.y + b.h / 2}h${b.w - 4}l-4 -8l-3 5l-${(b.w - 14) / 2} -12l-${(b.w - 14) / 2} 12l-3 -5z`} />
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function VillagerBurnPanel({ onClose }: { onClose?: () => void }) {
  const [kind, setKind] = useState<BurnKind>("villager");
  const sim = useRef<BurnState>(createBurnState("villager"));
  const [, setFrame] = useState(0);
  const [pos, setPos] = useState({ left: 16, top: 72 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const s = sim.current;
  const redraw = () => setFrame(n => n + 1);

  // Real-time stepping while anything is hot; the sim is fixed-step so it stays deterministic.
  useEffect(() => {
    let id = 0;
    let last = performance.now();
    let carry = 0;
    const loop = (now: number) => {
      carry += Math.min(0.25, (now - last) / 1000);
      last = now;
      const st = sim.current;
      const hot = isBurning(st) || st.rolling > 0 || Object.values(st.zones).some(z => z.heat > 0.01);
      if (carry >= 0.05) {
        const n = Math.floor(carry / 0.05);
        carry -= n * 0.05;
        if (hot && st.ai !== "down") { stepBurn(st, n * 0.05); redraw(); }
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  const reset = (k: BurnKind = kind) => { sim.current = createBurnState(k); redraw(); };
  const saveLeft = saveWindowLeft(s);
  const panic = panicInfo(s);

  return (
    <aside aria-label="Villager burn lab" style={pos}
      className="fixed z-50 grid max-h-[calc(100dvh-5rem)] w-[min(20rem,calc(100vw-2rem))] gap-3 overflow-auto rounded-lg border border-border bg-panel p-3 text-large text-fg shadow-xl">
      <header className="flex items-center">
        <div className="flex flex-1 cursor-grab touch-none items-center gap-2 select-none active:cursor-grabbing"
          onPointerDown={e => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX - pos.left, y: e.clientY - pos.top };
          }}
          onLostPointerCapture={() => { drag.current = null; }}
          onPointerMove={e => {
            if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const box = e.currentTarget.closest("aside")!.getBoundingClientRect();
            setPos({
              left: Math.max(0, Math.min(innerWidth - box.width, e.clientX - drag.current.x)),
              top: Math.max(0, Math.min(innerHeight - box.height, e.clientY - drag.current.y)),
            });
          }}>
          <GripHorizontal size={16} /><strong>Burn lab</strong>
        </div>
        {onClose && <Button variant="ghost" size="iconXs" aria-label="Close lab" onClick={onClose}><X /></Button>}
      </header>
      <Segmented size="xs" aria-label="Creature" className="justify-between"
        options={[{ value: "villager", label: "Villager" }, { value: "pig", label: "Pig" }]}
        value={kind} onChange={v => { setKind(v as BurnKind); reset(v as BurnKind); }} />
      <p className="text-plain text-fg-muted">Click a limb to touch it with fire.</p>
      <Body s={s} onTouch={z => { touchFlame(s, z); redraw(); }} />
      <div aria-live="polite" className="grid gap-1">
        <div className="flex justify-between font-semibold">
          <span className={panic.armFlail ? "text-danger" : ""}>{aiLabel[s.ai]}</span>
          <span className="tabular-nums">{s.hp.toFixed(1)} HP</span>
        </div>
        {s.firstSingeAt !== null && (
          <div className="grid gap-0.5">
            <div className="flex justify-between text-plain">
              <span>{saveLeft > 0 ? "Save window" : "Fire feeds itself"}</span>
              <b className="tabular-nums">{saveLeft > 0 ? saveLeft.toFixed(1) + " s" : "hard to put out"}</b>
            </div>
            <div className="h-1.5 overflow-hidden rounded bg-elevated">
              <div className="h-full bg-accent" style={{ width: `${(saveLeft / spec.saveWindowSeconds) * 100}%` }} />
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-x-3 text-plain text-fg-muted">
          {BURN_ZONES.map(z => (
            <span key={z} className="flex justify-between">
              <span>{zoneLabel[z]}</span>
              <span className={s.zones[z].burning ? "text-accent" : ""}>{zoneStage(s.zones[z]).replace("_", " ")}</span>
            </span>
          ))}
        </div>
        {s.ignitionOrder.length > 0 && (
          <div className="text-plain text-fg-muted">Spread: {s.ignitionOrder.map(z => zoneLabel[z]).join(" → ")}</div>
        )}
        {s.drops.length > 0 && <div className="text-plain">Drops: {s.drops.join(", ").replaceAll("_", " ")}</div>}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Button size="sm" onClick={() => { extinguish(s, "water"); redraw(); }} disabled={!isBurning(s)}>
          <Droplets /> Water
        </Button>
        <Button size="sm" onClick={() => { extinguish(s, "roll"); redraw(); }} disabled={!isBurning(s)}>
          <Flame /> Roll
        </Button>
        <Button size="sm" variant="ghost" onClick={() => reset()}><RotateCcw /> Reset</Button>
      </div>
      <footer className="flex">
        <CopyButton text={json} label="Burn sim-spec" tooltip="Copy Unreal/Fabric sim-spec" size="md" className="flex-1">
          Copy Unreal/Fabric spec
        </CopyButton>
      </footer>
    </aside>
  );
}
