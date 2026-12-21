"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Copy, GripVertical, RotateCcw, X } from "lucide-react";
import { Button } from "@/core/ui";
import {
  NUKETOWN_SIM_SPEC as spec, chooseSpawn, createMatch, earnedReward, hasSight,
  step, wallIds, weapons, type Wall,
} from "./nuketownMatch";

const labels: Record<Wall, string> = {
  green_house: "Green", yellow_house: "Yellow", bus_cover: "Bus",
  moving_truck: "Truck", bunker_lane: "Bunker",
};
const tone = (hp: number) => hp === 0 ? "text-down" : hp <= 50 ? "text-warn" : "text-up";

export function NuketownMatchPanel({ onClose }: { onClose: () => void }) {
  const [match, setMatch] = React.useState(createMatch);
  const [at, setAt] = React.useState<{ left: number; top: number }>();
  const [note, setNote] = React.useState("");
  const drag = React.useRef<{ x: number; y: number } | null>(null);
  const running = match.remainingMs > 0;
  React.useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now(), ms = Math.max(0, now - last);
      last = now;
      setMatch(m => step(m, { type: "tick", ms }));
    }, 250);
    return () => window.clearInterval(timer);
  }, [running]);

  if (typeof document === "undefined") return null;
  const you = match.players[0]!, rival = match.players[1]!;
  const next = chooseSpawn(match, "A");
  const clear = hasSight(match, you, rival);
  const sec = Math.ceil(match.remainingMs / 1000);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(spec, null, 2));
      setNote("Copied");
    } catch { setNote("Clipboard blocked"); }
  };
  return createPortal(
    <aside aria-label="Nuketown match" style={at ?? { right: 16, top: 72 }}
      className="fixed z-[160] max-h-[85dvh] w-[min(23rem,94vw)] overflow-auto rounded-xl border border-border bg-panel p-3 text-plain text-fg shadow-2xl">
      <header className="flex items-center gap-1">
        <div className="flex flex-1 cursor-grab touch-none items-center gap-1 font-semibold select-none"
          onPointerDown={e => {
            const box = e.currentTarget.parentElement!.parentElement!.getBoundingClientRect();
            drag.current = { x: e.clientX - box.left, y: e.clientY - box.top };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onLostPointerCapture={() => { drag.current = null; }}
          onPointerMove={e => {
            if (!drag.current) return;
            const panel = e.currentTarget.parentElement!.parentElement!;
            setAt({
              left: Math.max(0, Math.min(innerWidth - panel.offsetWidth, e.clientX - drag.current.x)),
              top: Math.max(0, Math.min(innerHeight - panel.offsetHeight, e.clientY - drag.current.y)),
            });
          }}>
          <GripVertical size={14} /> Nuketown · Match lab
        </div>
        <span className="font-mono">{match.score.A} – {match.score.B} / {running ? Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0") : "Final"}</span>
        <Button size="iconXs" aria-label="Restart round" onClick={() => setMatch(createMatch())}><RotateCcw /></Button>
        <Button size="iconXs" aria-label="Close" onClick={onClose}><X /></Button>
      </header>
      <div className="relative my-2 rounded-lg border border-border bg-elevated">
        <svg viewBox="0 0 100 68" className="w-full" role="img" aria-label="Tactical map with spawn exposure and cover gaps">
          <g fill="none" stroke="currentColor" className="text-fg-muted" opacity=".35" strokeWidth=".4">
            <circle cx="50" cy="32" r="14" />
            <path d="M0 16H34V44H0 M100 15H68V45H100 M0 49H38V68" />
          </g>
          <g fontSize="3" textAnchor="middle" fill="currentColor" className="text-fg-muted">
            <text x="50" y="39">Center</text>
            <text x="9" y="21">Yard A</text><text x="91" y="21">Yard B</text>
          </g>
          {spec.spawns.map(s => (
            <g key={s.name}>
              {hasSight(match, rival, s) && <line x1={rival.x} y1={rival.y} x2={s.x} y2={s.y}
                stroke="currentColor" className="text-down" strokeWidth=".55" strokeDasharray="2 1" />}
              <circle cx={s.x} cy={s.y} r="3.4" fill="none" stroke="currentColor"
                className={next.name === s.name ? "text-accent" : "text-fg-muted"} strokeWidth={next.name === s.name ? 1 : .3} />
            </g>
          ))}
          {clear && <line x1={you.x} y1={you.y} x2={rival.x} y2={rival.y} stroke="currentColor" className="text-down" strokeWidth=".8" />}
          {wallIds.map(id => {
            const { x, y, half } = spec.walls[id];
            const gap = match.integrity[id] ? 0 : spec.cover.holeHalfHeight;
            return <path key={id} d={`M${x} ${y-half}V${y-gap} M${x} ${y+gap}V${y+half}`}
              stroke="currentColor" strokeWidth="2" className={tone(match.integrity[id])} />;
          })}
          {match.players.map(p => <circle key={p.id} cx={p.x} cy={p.y} r="2" fill="currentColor"
            className={p.team === "A" ? "text-accent" : "text-down"} />)}
        </svg>
        {wallIds.map(id => {
          const w = spec.walls[id], hp = match.integrity[id];
          return <Button key={id} size="xs" disabled={!running || !hp}
            title={`Shoot ${w.material} · −${spec.damage[you.weapon][w.material]}%`}
            style={{ left: w.x + "%", top: (w.y - 9) / 68 * 100 + "%" }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 ${tone(hp)}`}
            onClick={() => setMatch(m => step(m, { type: "shoot", id: you.id, wall: id }))}>
            {labels[id]} {hp ? hp + "%" : "open"}
          </Button>;
        })}
      </div>
      <div className="flex justify-between text-fg-muted">
        <span className="text-accent">● You · ○ Next spawn</span>
        <span className="text-down">● Rival · – – Exposed</span>
      </div>
      <div className="my-2 flex items-center justify-between" aria-live="polite">
        <span>{next.flip ? "Flip to " : "Next · "}{next.name} · {match.flips} flips</span>
        <Button size="xs" variant="subtle" disabled={!running} onClick={() => setMatch(m => step(m, { type: "spawn", id: you.id }))}>Respawn</Button>
      </div>
      <p className="mb-1 text-fg-muted">Choose a weapon, then tap cover to fire.</p>
      <div className="flex flex-wrap gap-1">
        {weapons.map(weapon => <Button key={weapon} size="xs" disabled={!running} aria-pressed={weapon === you.weapon}
          variant={weapon === you.weapon ? "primary" : "default"}
          onClick={() => setMatch(m => step(m, { type: "equip", id: you.id, weapon }))}>{weapon}</Button>)}
      </div>
      <div className="my-2 flex items-center gap-1">
        <Button size="xs" disabled={!running} onClick={() => setMatch(m => step(m, {
          type: "move", id: rival.id, point: rival.x === 40 ? { x: 15, y: 40 } : { x: 40, y: 30 },
        }))}>Move rival</Button>
        <Button size="xs" disabled={!running || !clear} onClick={() => setMatch(m => step(m, {
          type: "kill", id: you.id, victim: rival.id,
        }))}>{clear ? "Hit rival" : "Blocked"}</Button>
        <span>Streak {you.streak} {earnedReward(match, you.id)}</span>
      </div>
      <Button size="xs" variant="outline" className="w-full" onClick={copy}><Copy /> Copy Unreal / Fabric JSON {note}</Button>
    </aside>, document.body,
  );
}

