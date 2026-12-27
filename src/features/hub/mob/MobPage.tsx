"use client";
/**
 * 🐂 SANDLAB (J, 9 Dec: "access every single customizable opportunity from one page, color size hitbox damage, rigging,
 * range, senses, behaviors, relations, some of these can go together i want compact settings and settings like sliders
 * or numbers should only be open once i open a panels specific tooling"): one page over the sandbox for one creature.
 * At the top which creature; then one compact row of chips, one per group of settings, each showing its value now; a
 * press opens that group's own sliders under the row (one group open at a time); under them the ring of all its
 * animations (play, drag, draw lines: `AnimRing.tsx`). Every change is live on the creature in the running sandbox.
 */
import * as React from "react";
import { itemKind } from "@/features/models/anvil/items";
import { useMobCtx } from "./mobCtx";
import { IconFor, useHand } from "@/features/play/HandPanel";
import { moveOf } from "@/features/play/handRules";
import { heldKind } from "@/features/models/held/fit";
import { AnimRing } from "./AnimRing";
import { clipLabel } from "./ringRules";
import { MobGroups } from "./MobTools";
import { followHelpers, holdClip, letLive, mobIds, mobOf } from "./mobKnobs";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)", TINT = "#ff8a3d";


export function MobPage() {
  const c = useMobCtx((s) => s.c);
  const st = c?.stage() ?? null;
  const [pick, setPick] = React.useState<string | null>(null);
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  /* a few times a second: values that move by themselves (health, what it plays), the ring and box follow it */
  React.useEffect(() => { const t = window.setInterval(() => { const s = c?.stage(); if (s) followHelpers(s); redraw(); }, 400); return () => window.clearInterval(t); }, [c]);
  if (!c || !st) return <span data-mob-page="" style={{ color: DIM }}>Open a sandbox with a world in it: this page sets the creatures standing there.</span>;
  /* the names the sandbox gave them (the main file's root node is often "… root") */
  const named = (m: { id: string; name: string }) => { const n = c.sandbox?.members.find((x) => x.id === m.id)?.name; return n ? n.replace(/\.(glb|gltf|bbmodel)$/i, "").replace(/[_-]+/g, " ").trim() || m.name : m.name; };
  const ids = mobIds(st).map((m) => ({ ...m, name: named(m) }));
  const id = pick && ids.some((m) => m.id === pick) ? pick : c.sel && ids.some((m) => m.id === c.sel) ? c.sel : ids[0]?.id;
  const found = id ? mobOf(st, id) : null;
  const mob = found ? { ...found, name: ids.find((m) => m.id === found.id)?.name ?? found.name } : null;
  if (!mob) return <span data-mob-page="" style={{ color: DIM }}>No creature stands in this sandbox yet: add a model (Models here).</span>;
  /* which model this page sets: on every page, a gun's too */
  const picks = (
      <div data-mob-pick="" className="flex flex-wrap items-center gap-1">
        {ids.map((m) => (
          <button key={m.id} type="button" data-mob-pick-id={m.id} aria-pressed={m.id === mob.id} onClick={() => setPick(m.id)} className="tactile rounded-md px-2"
            style={{ height: 26, maxWidth: 170, color: m.id === mob.id ? "#04121c" : INK, background: m.id === mob.id ? TINT : "rgba(255,255,255,.06)", border: `1px solid ${m.id === mob.id ? TINT : EDGE}`, font: "inherit", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</button>
        ))}
      </div>
  );
  /* 🔫 GUNHAND: a gun is no creature: its moves with their own icons, in your hand when it is there, else on the anvil */
  if (heldKind(mob.name, st.src ?? "") === "gun") {
    const kit = st.playKit(), inHand = !!st.flyer?.on && !!kit?.holdsGun();
    return (
      <div data-mob-page="gun" className="flex flex-col gap-2">
        {picks}
        <div className="flex flex-wrap gap-1.5">{mob.clips.map((c) => { const m = moveOf(c), on = mob.holding === c; return <button key={c} type="button" data-gun-move={c} aria-pressed={on} onClick={() => { if (inHand) kit!.gun.playMove(c); else if (on) letLive(st, mob.id); else holdClip(st, mob.id, c); redraw(); }} className="tactile flex items-center gap-1.5 rounded-full px-2.5" style={{ height: 28, color: on ? "#1a1206" : INK, background: on ? "#ffd27a" : "rgba(255,255,255,.07)", border: `1px solid ${EDGE}`, font: "inherit", fontWeight: 600 }}><IconFor icon={m.icon} size={14} />{m.label}</button>; })}</div>
        {inHand ? <button type="button" data-gun-settings="" onClick={() => { st.flyer?.freeMouse(); useHand.setState({ open: "gun" }); }} className="tactile rounded-full px-3" style={{ height: 28, alignSelf: "start", color: INK, background: "rgba(255,255,255,.07)", border: `1px solid ${EDGE}`, font: "inherit", fontWeight: 600 }}>Its settings (B)</button> : <span style={{ color: DIM }}>Right-click a part on the anvil for its settings, or take the gun in hand and press B.</span>}
      </div>
    );
  }
  const item = itemKind(mob.name, c.sandbox?.members.find((m) => m.id === mob.id)?.url ?? "") !== null;
  const done = () => redraw();
  return (
    <div data-mob-page={mob.id} className="flex flex-col gap-2">
      {picks}
      <MobGroups st={st} mob={mob} item={item} done={done} />
      <AnimRing model={mob.name} clips={mob.clips} playing={mob.holding} tint={TINT} onPlay={(clip) => { if (mob.holding === clip) letLive(st, mob.id); else holdClip(st, mob.id, clip); done(); }} />
      {mob.holding ? (
        <div className="flex items-center gap-2"><span style={{ color: DIM }}>Held on {clipLabel(mob.holding)}: it plays that and nothing else.</span>
          <button type="button" data-mob-let-live="" onClick={() => { letLive(st, mob.id); done(); }} className="tactile rounded-md px-2" style={{ height: 24, color: INK, background: "rgba(61,255,174,.14)", border: "1px solid rgba(61,255,174,.5)", font: "inherit", fontWeight: 700 }}>Let it live</button></div>
      ) : null}
    </div>
  );
}
