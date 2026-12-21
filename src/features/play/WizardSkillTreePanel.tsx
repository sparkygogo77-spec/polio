"use client";
/**
 * 🧙 WIZARD_SKILL_TREE_AND_COOP_SPELLS: the floating, draggable wizard box. It runs the real server-side sim
 * (wizardSkillTree.ts) at 20 ticks a second: three branch columns (tier 1 → 3) with prerequisite lines and locks, click a
 * node to unlock / rank it up, +XP and Respec, a hotbar with mana cost and cooldown bars, the co-op Lantern switch (partner
 * channels the emerald beam → Ward Dome + Shatter Lance boosted), a small target list (incl. an undercover MIB agent that
 * Soul Reveal exposes), and one-click copies of the multiplayer snapshot and the Fabric / Unreal spec.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Copy, GripVertical, Lock, Pause, Play, RotateCcw, X } from "lucide-react";
import { Button, Switch } from "@/core/ui";
import {
  BRANCH_COLORS, BRANCH_NAMES, HOTBAR_SLOTS, NODE_BY_ID, SKILL_NODES, WIZARD_SIM_SPEC, WizardSim, exportWizardSnapshot, isHidden,
  newCaster, newTarget, rankCooldown, xpToNext,
  type Branch, type Glyph, type SkillNode, type WizardEvent,
} from "./wizardSkillTree";

const TICK = 1 / 20;
const ME = "J";
const ALLY = "partner";
const BRANCHES: Branch[] = ["aegis", "arcane", "hex"];
const COL_W = 96, ROW_H = 58, NODE_W = 88, NODE_H = 44;

const makeSim = () => new WizardSim({
  casters: [newCaster(ME), newCaster(ALLY, { x: 3 })],
  targets: [
    newTarget("zombie", "mob", 4, 1, { hp: 120 }),
    newTarget("husk", "mob", 6, -1, { hp: 160 }),
    newTarget("villager?", "mib_agent", 5, 3),
  ],
});

const say = (e: WizardEvent): string | null => {
  switch (e.type) {
    case "level_up": return `Level ${e.level}! (${e.points} points)`;
    case "unlock": return `${NODE_BY_ID[e.node as string]?.name} rank ${e.rank}`;
    case "respec": return `Respec: ${e.refund} points back`;
    case "cast": return `Cast ${NODE_BY_ID[e.spell as string]?.name}${e.lantern ? " (Lantern-linked!)" : ""}`;
    case "hit": return `${e.id} −${e.amount}`;
    case "kill": return `${e.id} down (+${e.xp} XP)`;
    case "reveal": return e.fresh ? `Soul Reveal: ${e.id} is an MIB agent!` : null;
    case "ward": return e.id === ME ? `Ward ${e.hp} hp` : null;
    case "ring_empty": return "Partner's ring ran dry";
    default: return null;
  }
};
const FAIL_WORDS: Record<string, string> = {
  locked: "not learned yet", passive: "that one's passive", cooldown: "still cooling down", no_mana: "not enough mana",
  no_target: "pick a target first", hidden: "can't see them (undercover?)", dead_target: "already down",
  prereq: "learn the linked node first", level: "level too low", points: "no skill points", max_rank: "already max rank",
};

/** Small SVG of the geometric glyph: ring or regular polygon, plus inner rings. */
function GlyphIcon({ glyph, size = 18 }: { glyph: Glyph; size?: number }) {
  const r = size / 2 - 1, c = size / 2;
  const poly = (sides: number, rad: number, rot: number) =>
    Array.from({ length: sides }, (_, i) => { const a = rot + (i / sides) * Math.PI * 2; return `${c + Math.cos(a) * rad},${c + Math.sin(a) * rad}`; }).join(" ");
  const rot = glyph.shape === "diamond" ? -Math.PI / 2 : glyph.sides === 4 ? Math.PI / 4 : -Math.PI / 2;
  return (
    <svg width={size} height={size} aria-hidden>
      {glyph.sides === 0 ? <circle cx={c} cy={c} r={r} fill="none" stroke={glyph.color} strokeWidth={1.5} />
        : <polygon points={poly(glyph.sides, r, rot)} fill="none" stroke={glyph.color} strokeWidth={1.5} />}
      {Array.from({ length: Math.max(0, glyph.rings - 1) }, (_, i) => (
        <circle key={i} cx={c} cy={c} r={r * (0.62 - i * 0.25)} fill="none" stroke={glyph.color} strokeWidth={1} opacity={0.8} />
      ))}
    </svg>
  );
}

export function WizardSkillTreePanel({ onClose }: { onClose: () => void }) {
  const sim = React.useRef<WizardSim>(null as unknown as WizardSim);
  if (!sim.current) sim.current = makeSim();
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const [running, setRunning] = React.useState(true);
  const [at, setAt] = React.useState({ x: 0, y: 0 });
  const [log, setLog] = React.useState<string[]>([]);
  const [note, setNote] = React.useState("");
  const [target, setTarget] = React.useState<string>("zombie");

  const take = React.useCallback((ev: WizardEvent[]) => {
    const lines = ev.map(say).filter((x): x is string => !!x);
    if (lines.length) setLog((l) => [...lines.reverse(), ...l].slice(0, 8));
    redraw();
  }, []);

  React.useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => take(sim.current.step(TICK)), TICK * 1000);
    return () => window.clearInterval(id);
  }, [running, take]);

  const drag = (e: React.PointerEvent) => {
    const sx = e.clientX - at.x, sy = e.clientY - at.y;
    const move = (m: PointerEvent) => setAt({ x: m.clientX - sx, y: m.clientY - sy });
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const copy = async (what: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setNote(`${what} copied.`); } catch { setNote("Couldn't reach the clipboard (browser blocked it)."); }
  };

  const w = sim.current, me = w.caster(ME)!, ally = w.caster(ALLY)!;
  const linkMult = w.lanternMult(ME);
  const restart = () => { sim.current = makeSim(); setLog([]); setNote(""); redraw(); };

  const clickNode = (n: SkillNode) => {
    const r = w.unlock(ME, n.id);
    if (r.ok) { take(r.events); setNote(""); }
    else setNote(`${n.name}: ${FAIL_WORDS[r.reason ?? ""] ?? r.reason}${r.missing?.length ? ` (${r.missing.map((m) => NODE_BY_ID[m]?.name ?? m).join(", ")})` : ""}`);
  };
  const castSlot = (slot: number) => {
    const id = me.hotbar[slot]; if (!id) return;
    const n = NODE_BY_ID[id]; if (!n) return;
    const r = w.castSlot(ME, slot, n.spell?.needsTarget ? { targetId: target } : { x: me.x + 8, z: me.z });
    if (r.ok) { take(r.events); setNote(""); } else setNote(`${n.name}: ${FAIL_WORDS[r.reason ?? ""] ?? r.reason}`);
  };

  /* one branch column, tiers top → bottom, with prerequisite lines */
  const pos = (n: SkillNode) => {
    const inTier = SKILL_NODES.filter((x) => x.branch === n.branch && x.tier === n.tier);
    return { x: inTier.indexOf(n) * COL_W, y: (n.tier - 1) * ROW_H };
  };
  const branchView = (b: Branch) => {
    const nodes = SKILL_NODES.filter((n) => n.branch === b);
    const color = BRANCH_COLORS[b];
    return (
      <div key={b} className="rounded bg-white/5 p-1.5" data-wizard-branch={b}>
        <div className="mb-1 text-[11px] font-semibold" style={{ color }}>{BRANCH_NAMES[b]}</div>
        <div className="relative" style={{ width: COL_W + NODE_W, height: ROW_H * 2 + NODE_H }}>
          <svg className="pointer-events-none absolute inset-0" width={COL_W + NODE_W} height={ROW_H * 2 + NODE_H} aria-hidden>
            {nodes.flatMap((n) => n.requires.map((rq) => {
              const from = NODE_BY_ID[rq]; if (!from) return null;
              const a = pos(from), z = pos(n), have = (me.ranks[rq] ?? 0) > 0;
              return <line key={`${rq}-${n.id}`} x1={a.x + NODE_W / 2} y1={a.y + NODE_H} x2={z.x + NODE_W / 2} y2={z.y}
                stroke={have ? color : "rgba(255,255,255,.25)"} strokeWidth={have ? 2 : 1} strokeDasharray={have ? undefined : "3 3"} />;
            }))}
          </svg>
          {nodes.map((n) => {
            const p = pos(n), rank = me.ranks[n.id] ?? 0, can = w.canUnlock(ME, n.id);
            const locked = rank === 0 && !can.ok;
            return (
              <button key={n.id} type="button" title={`${n.blurb}\nTier ${n.tier} · level ${n.minLevel}+ · ${n.cost} pt${n.cost > 1 ? "s" : ""}/rank${n.kind === "passive" ? " · passive" : ""}`}
                data-wizard-node={n.id} data-rank={rank} data-locked={locked ? "" : undefined}
                onClick={() => clickNode(n)}
                className="absolute flex flex-col items-center justify-center rounded border text-[10px] leading-tight transition active:scale-95"
                style={{
                  left: p.x, top: p.y, width: NODE_W, height: NODE_H,
                  borderColor: rank > 0 ? color : can.ok ? `${color}88` : "rgba(255,255,255,.12)",
                  background: rank > 0 ? `${color}22` : "rgba(0,0,0,.35)",
                  opacity: locked ? 0.55 : 1,
                }}>
                <span className="flex items-center gap-1">
                  {locked ? <Lock className="size-3 opacity-70" /> : <GlyphIcon glyph={n.glyph} size={14} />}
                  <span className="truncate font-semibold" style={{ maxWidth: NODE_W - 22 }}>{n.name}</span>
                </span>
                <span className="opacity-70">{n.kind === "passive" ? "passive · " : ""}{rank}/{n.maxRank}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const box = <div role="dialog" aria-label="Wizard skill tree" data-wizard-skill-tree onWheel={(ev) => ev.stopPropagation()}
    onPointerDown={(ev) => ev.stopPropagation()}
    style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
    className="fixed right-4 top-20 z-[60] flex max-h-[85vh] w-[620px] max-w-[95vw] flex-col overflow-hidden rounded-xl border border-white/10 bg-black/75 text-small text-white shadow-2xl backdrop-blur-md">
    <div className="flex cursor-grab items-center gap-1 border-b border-white/10 px-2 py-1.5" onPointerDown={drag}>
      <GripVertical className="size-3.5 opacity-60" />
      <span className="font-bold text-[#b58cff]">🧙 Wizard skill tree</span>
      <span className="ml-2 text-[11px] opacity-70" data-wizard-level={me.level}>Level {me.level} · {me.points} point{me.points === 1 ? "" : "s"}</span>
      <button aria-label={running ? "Pause" : "Run"} className="ml-auto rounded p-0.5 hover:bg-white/10" onClick={() => setRunning((r) => !r)}>
        {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      </button>
      <button aria-label="Restart" className="rounded p-0.5 hover:bg-white/10" onClick={restart}><RotateCcw className="size-3.5" /></button>
      <button aria-label="Close" className="rounded p-0.5 hover:bg-white/10" onClick={onClose}><X className="size-3.5" /></button>
    </div>
    <div className="space-y-2 overflow-y-auto p-2">
      {/* XP + mana */}
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div>
          <div className="flex justify-between"><span>XP</span><span className="opacity-70">{Math.floor(me.xp)} / {Number.isFinite(xpToNext(me.level)) ? xpToNext(me.level) : "max"}</span></div>
          <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-white/10"><div className="h-full bg-[#ffd27a]" style={{ width: `${Number.isFinite(xpToNext(me.level)) ? (me.xp / xpToNext(me.level)) * 100 : 100}%` }} /></div>
        </div>
        <div>
          <div className="flex justify-between"><span>Mana</span><span className="opacity-70">{Math.floor(me.mana)} / {me.maxMana}</span></div>
          <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-white/10"><div className="h-full bg-[#4ad8ff]" style={{ width: `${(me.mana / me.maxMana) * 100}%` }} data-wizard-mana={Math.floor(me.mana)} /></div>
        </div>
      </div>
      <div className="flex flex-wrap gap-1">
        <Button size="xs" data-wizard-xp="" onClick={() => take(w.addXp(ME, 100))}>+100 XP</Button>
        <Button size="xs" variant="ghost" onClick={() => take(w.addXp(ME, 1000))}>+1000 XP</Button>
        <Button size="xs" variant="ghost" data-wizard-respec="" onClick={() => take(w.respec(ME))}>Respec (free)</Button>
      </div>

      {/* tree */}
      <div className="grid grid-cols-3 gap-1.5">{BRANCHES.map(branchView)}</div>

      {/* hotbar */}
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${HOTBAR_SLOTS}, minmax(0, 1fr))` }}>
        {me.hotbar.map((id, slot) => {
          const n = id ? NODE_BY_ID[id] : null, rank = id ? me.ranks[id] ?? 0 : 0;
          const cd = id ? me.cooldowns[id] ?? 0 : 0, full = n?.spell ? rankCooldown(n.spell.cooldown, rank) : 1;
          const boosted = linkMult > 1 && (n?.effect === "ward" || n?.effect === "lance");
          return (
            <button key={slot} type="button" disabled={!n} data-wizard-slot={slot} data-spell={id ?? ""} onClick={() => castSlot(slot)}
              className="relative h-12 overflow-hidden rounded border border-white/15 bg-black/40 text-[10px] leading-tight transition active:scale-95 disabled:opacity-40"
              style={boosted ? { borderColor: "#7dff8a", boxShadow: "0 0 6px #7dff8a" } : undefined}>
              {n ? <>
                <div className="flex justify-center"><GlyphIcon glyph={n.glyph} size={14} /></div>
                <div className="truncate px-0.5 font-semibold">{slot + 1}. {n.name}</div>
                <div className="opacity-70">{n.spell?.mana} mana{boosted ? ` · ×${linkMult}` : ""}</div>
                {cd > 0 && <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10"><div className="h-full bg-[#ff6a5a]" style={{ width: `${(cd / full) * 100}%` }} /></div>}
              </> : <span className="opacity-50">{slot + 1}. empty</span>}
            </button>
          );
        })}
      </div>

      {/* co-op + targets */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="space-y-1 rounded bg-white/5 p-1.5 text-[11px]">
          <label className="flex items-center justify-between">Partner channels Lantern beam
            <Switch checked={ally.channeling} onCheckedChange={(v) => { w.setChanneling(ALLY, v); redraw(); }} />
          </label>
          <div className="flex items-center gap-1">
            <span className="w-16 opacity-70">ring</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded bg-white/10"><div className="h-full bg-[#7dff8a]" style={{ width: `${ally.ringCharge}%` }} /></div>
          </div>
          <div className="opacity-70" data-wizard-link={linkMult}>{linkMult > 1 ? `Link on: Ward Dome + Shatter Lance ×${linkMult}` : "Link off"}</div>
          <div className="opacity-70">J: {Math.round(me.hp)} hp{me.wardHp > 0 ? ` · ward ${Math.round(me.wardHp)}` : ""}</div>
          <Button size="xs" variant="ghost" onClick={() => { w.caster(ALLY)!.ringCharge = 100; w.setChanneling(ALLY, ally.channeling); redraw(); }}>Recharge ring</Button>
        </div>
        <div className="space-y-0.5 rounded bg-white/5 p-1.5 text-[11px]">
          {w.s.targets.map((t) => {
            const hidden = isHidden(t);
            return (
              <button key={t.id} type="button" data-wizard-target={t.id} data-hidden={hidden ? "" : undefined} onClick={() => setTarget(t.id)}
                className={`flex w-full items-center gap-1 rounded px-1 text-left ${target === t.id ? "bg-white/15" : "hover:bg-white/10"}`}>
                <span className="w-20 truncate">{hidden ? "villager" : t.kind === "mib_agent" ? "MIB agent" : t.id}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded bg-white/10"><div className="h-full" style={{ width: `${(t.hp / t.maxHp) * 100}%`, background: t.revealedT > 0 ? "#b58cff" : "#ff6a5a" }} /></div>
                <span className="w-14 text-right opacity-70">{t.dead ? "down" : t.revealedT > 0 ? `seen ${t.revealedT.toFixed(0)}s` : `${Math.round(t.hp)}`}</span>
              </button>
            );
          })}
          <Button size="xs" variant="ghost" onClick={() => { w.s.targets.forEach((t) => { t.hp = t.maxHp; t.dead = false; }); redraw(); }}>Revive targets</Button>
        </div>
      </div>

      {/* export */}
      <div className="grid grid-cols-2 gap-1">
        <Button size="xs" variant="ghost" data-wizard-copy-snapshot="" onClick={() => copy("Snapshot", JSON.stringify(exportWizardSnapshot(w)))}><Copy className="size-3" />Snapshot JSON</Button>
        <Button size="xs" variant="ghost" data-wizard-copy-spec="" onClick={() => copy("Fabric / Unreal spec", JSON.stringify(WIZARD_SIM_SPEC, null, 2))}><Copy className="size-3" />Fabric / Unreal spec</Button>
      </div>
      {note && <p role="status" className="text-[11px] opacity-80">{note}</p>}
      {log.length > 0 && <ul className="space-y-0.5 border-t border-white/10 pt-1 text-[11px] opacity-80" data-wizard-log="">
        {log.map((l, i) => <li key={`${i}-${l}`}>{l}</li>)}
      </ul>}
    </div>
  </div>;
  return typeof document === "undefined" ? box : createPortal(box, document.body);
}
