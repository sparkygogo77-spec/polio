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
import type { ModelStage } from "@/features/models/viewer";
import { MOODS } from "@/features/creatures/status";
import { itemKind } from "@/features/models/anvil/items";
import { useMobCtx } from "./mobCtx";
import { IconFor, useHand } from "@/features/play/HandPanel";
import { moveOf } from "@/features/play/handRules";
import { heldKind } from "@/features/models/held/fit";
import { AnimRing } from "./AnimRing";
import { clipLabel } from "./ringRules";
import {
  ROLE_WORDS, boxOfMob, followHelpers, holdClip, keepSizeBox, letLive, mobIds, mobOf, prefer, readSizeBox, rigOfMob, setAuto, setKnob, setMobMood, setSide, shownHelper,
  showBones, showHitbox, showSizeBox, sideOf, tintMob, tintOf, type Mob, type Role, type Side, type SizeBox,
} from "./mobKnobs";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)", TINT = "#ff8a3d";


type Group = "look" | "body" | "fight" | "senses" | "behave" | "relations" | "anims" | "sizebox";
const GROUPS: { id: Group; emoji: string; label: string; holds: string }[] = [
  { id: "look", emoji: "🎨", label: "Look", holds: "colour · size" },
  { id: "body", emoji: "🦴", label: "Body", holds: "hitbox · rigging" },
  { id: "fight", emoji: "⚔️", label: "Fight", holds: "damage · health" },
  { id: "senses", emoji: "👁️", label: "Range & senses", holds: "reach · sight · hearing" },
  { id: "behave", emoji: "🧠", label: "Behaviour", holds: "lives on its own · mood · pace" },
  { id: "relations", emoji: "🤝", label: "Relations", holds: "its side · who it fights" },
  { id: "anims", emoji: "🔁", label: "Swap animations", holds: "walks · rests · acts with" },
  { id: "sizebox", emoji: "📦", label: "Size box", holds: "a hollow box to size new models" },
];

const LIVING = new Set<Group>(["fight", "senses", "behave", "relations"]);

export function MobPage() {
  const c = useMobCtx((s) => s.c);
  const st = c?.stage() ?? null;
  const [pick, setPick] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState<Group | null>(null);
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
  const tint = tintOf(mob.root);
  const ss = st.senseState(mob.id);
  const value: Record<Group, string> = {
    look: `${tint.amount ? `${tint.hex} ${Math.round(tint.amount * 100)}%` : "own colour"} · ${mob.size}×`,
    body: `hit ${mob.hitbox}× · ${rigOfMob(mob.root).bones.length} bones`,
    fight: `${mob.damage}× · ${mob.hp}/${mob.maxHp}`,
    senses: ss ? `reach ${ss.reach} · sees ${ss.see}` : "—",
    behave: `${mob.holding ? "held" : mob.auto ? "lives" : "stands"} · ${mob.mood} · ${mob.pace}×`,
    relations: sideWords(sideOf(st, mob.id)),
    anims: mob.roles ? `walks ${clipLabel(mob.roles.moves[0] ?? "—")}` : "—",
    sizebox: shownHelper(st, "sizebox") ? "shown" : "hidden",
  };
  const done = () => redraw();
  return (
    <div data-mob-page={mob.id} className="flex flex-col gap-2">
      {picks}
      <div data-mob-groups="" className="grid gap-1" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(132px, 1fr))" }}>
        {/* 🪟 SANDFACE (J, 13 Dec 22:24, 22:39): a gun is an item: no health, senses, moods or sides */}
        {GROUPS.filter((g) => !item || !LIVING.has(g.id)).map((g) => (
          <button key={g.id} type="button" data-mob-group={g.id} aria-expanded={open === g.id} title={`${g.label}: ${g.holds}`} onClick={() => setOpen(open === g.id ? null : g.id)}
            className="tactile flex min-w-0 flex-col items-start rounded-md text-left" style={{ padding: "3px 6px", color: INK, background: open === g.id ? "rgba(255,138,61,.18)" : "rgba(255,255,255,.04)", border: `1px solid ${open === g.id ? TINT : EDGE}`, font: "inherit" }}>
            <span className="w-full truncate"><span aria-hidden>{g.emoji}</span> <b>{g.label}</b></span>
            <span data-mob-group-value={g.id} className="w-full truncate" style={{ color: DIM, fontSize: 11 }}>{value[g.id]}</span>
          </button>
        ))}
      </div>
      {open ? (
        <div data-mob-tools={open} className="flex flex-col gap-1.5 rounded-md" style={{ padding: 8, background: "rgba(255,138,61,.06)", border: `1px solid ${EDGE}` }}>
          <Tools g={open} st={st} mob={mob} done={done} />
        </div>
      ) : null}
      <AnimRing model={mob.name} clips={mob.clips} playing={mob.holding} tint={TINT} onPlay={(clip) => { if (mob.holding === clip) letLive(st, mob.id); else holdClip(st, mob.id, clip); done(); }} />
      {mob.holding ? (
        <div className="flex items-center gap-2"><span style={{ color: DIM }}>Held on {clipLabel(mob.holding)}: it plays that and nothing else.</span>
          <button type="button" data-mob-let-live="" onClick={() => { letLive(st, mob.id); done(); }} className="tactile rounded-md px-2" style={{ height: 24, color: INK, background: "rgba(61,255,174,.14)", border: "1px solid rgba(61,255,174,.5)", font: "inherit", fontWeight: 700 }}>Let it live</button></div>
      ) : null}
    </div>
  );
}

const sideWords = (s: Side) => (s === "none" ? "peaceful" : s === "own" ? "fights everyone" : `side ${s}`);

function Slider({ label, k, min, max, step, value, unit = "×", set }: { label: string; k: string; min: number; max: number; step: number; value: number; unit?: string; set: (v: number) => void }) {
  return (
    <label className="grid items-center gap-1.5" style={{ gridTemplateColumns: "92px 1fr 64px", color: DIM }}>
      <span>{label}</span>
      <input type="range" data-mob-knob={k} min={min} max={max} step={step} value={Math.min(max, Math.max(min, value))} onChange={(e) => set(Number(e.target.value))} />
      <input type="number" data-mob-knob-n={k} min={min} max={max} step={step} value={value} onChange={(e) => { if (e.target.value.trim() === "") return; const v = Number(e.target.value); if (isFinite(v)) set(Math.min(max, Math.max(min, v))); }}
        title={unit} style={{ width: 64, color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, borderRadius: 5, font: "inherit", padding: "1px 4px" }} />
    </label>
  );
}
function Toggle({ label, k, on, set }: { label: string; k: string; on: boolean; set: (v: boolean) => void }) {
  return <label className="flex items-center gap-2" style={{ color: DIM }}><input type="checkbox" data-mob-toggle={k} checked={on} onChange={(e) => set(e.target.checked)} />{label}</label>;
}
function Chips<T extends string>({ k, list, on, set }: { k: string; list: { id: T; label: string; tint?: string; hint?: string }[]; on: T; set: (v: T) => void }) {
  return (
    <span className="flex flex-wrap gap-1">
      {list.map((x) => (
        <button key={x.id} type="button" data-mob-chip={`${k}:${x.id}`} aria-pressed={on === x.id} title={x.hint} onClick={() => set(x.id)} className="tactile rounded-md px-2"
          style={{ height: 24, color: on === x.id ? "#04121c" : INK, background: on === x.id ? x.tint ?? TINT : "rgba(255,255,255,.06)", border: `1px solid ${on === x.id ? x.tint ?? TINT : EDGE}`, font: "inherit", fontWeight: 700 }}>{x.label}</button>
      ))}
    </span>
  );
}

function Tools({ g, st, mob, done }: { g: Group; st: ModelStage; mob: Mob; done: () => void }) {
  const knob = (k: Parameters<typeof setKnob>[2]) => (v: number) => { setKnob(st, mob.id, k, v); done(); };
  if (g === "look") {
    const t = tintOf(mob.root);
    return (
      <>
        <label className="grid items-center gap-1.5" style={{ gridTemplateColumns: "92px 40px 1fr 64px", color: DIM }}>
          <span>Colour</span>
          <input type="color" data-mob-colour="" value={t.hex} onChange={(e) => { tintMob(mob.root, e.target.value, t.amount || 0.5); st.dirty = true; done(); }} style={{ width: 36, height: 24, background: "none", border: 0 }} />
          <input type="range" data-mob-knob="tint" min={0} max={1} step={0.05} value={t.amount} onChange={(e) => { tintMob(mob.root, t.hex, Number(e.target.value)); st.dirty = true; done(); }} />
          <span style={{ color: INK, textAlign: "right" }}>{Math.round(t.amount * 100)}%</span>
        </label>
        <Slider label="Size" k="size" min={0.1} max={5} step={0.05} value={mob.size} set={knob("size")} />
      </>
    );
  }
  if (g === "body") {
    const rig = rigOfMob(mob.root);
    return (
      <>
        <Slider label="Hitbox" k="hitbox" min={0.2} max={4} step={0.05} value={mob.hitbox} set={knob("hitbox")} />
        <Toggle label="Show its hitbox (a red ring where it stands)" k="hitbox-ring" on={shownHelper(st, `hit:${mob.id}`)} set={(v) => { showHitbox(st, mob.id, v); done(); }} />
        <Toggle label={`Show its rig (${rig.bones.length} bones${rig.skinned ? ", skinned" : ""}, ${rig.meshes} pieces)`} k="bones" on={shownHelper(st, `bones:${mob.id}`)} set={(v) => { showBones(st, mob.id, v); done(); }} />
        {rig.bones.length ? <details data-mob-bones={rig.bones.length} style={{ color: DIM }}><summary style={{ cursor: "pointer" }}>Every bone</summary><span style={{ lineHeight: 1.5 }}>{rig.bones.join(" · ")}</span></details> : null}
      </>
    );
  }
  if (g === "fight") return (
    <>
      <Slider label="Damage" k="damage" min={0} max={10} step={0.1} value={mob.damage} set={knob("damage")} />
      <Slider label="Health" k="maxHp" min={1} max={200} step={1} value={mob.maxHp} unit="hearts" set={knob("maxHp")} />
      <span style={{ color: DIM }}>Damage multiplies the game&apos;s own hit; health is its full health ({mob.hp} now).</span>
    </>
  );
  if (g === "senses") {
    const ss = st.senseState(mob.id);
    if (!ss) return <span style={{ color: DIM }}>Its senses show once a world stands.</span>;
    const sense = (k: "see" | "width" | "hear" | "reach") => (v: number) => {
      const by = k === "width" ? 1 : (k === "see" ? ss.tune.sight : k === "hear" ? ss.tune.hearing : ss.tune.reach) * (ss.size ?? 1);
      st.setSense(mob.id, { [k]: Math.round((v / Math.max(0.01, by)) * 100) / 100 }); done();
    };
    return (
      <>
        <Slider label="Strike reach" k="reach" min={0} max={6} step={0.05} value={ss.reach} unit="blocks" set={sense("reach")} />
        <Slider label="Sees" k="see" min={0} max={120} step={0.5} value={ss.see} unit="blocks" set={sense("see")} />
        <Slider label="Cone width" k="width" min={2} max={175} step={1} value={Math.round(ss.half)} unit="°" set={sense("width")} />
        <Slider label="Hears" k="hear" min={0} max={120} step={0.5} value={ss.hear} unit="blocks" set={sense("hear")} />
        <span className="flex items-center gap-2" style={{ color: DIM }}>
          <Toggle label="Show its rings in the sandbox" k="rings" on={st.ringsOn().includes(mob.id)} set={(v) => { st.setRings(mob.id, v); done(); }} />
          <button type="button" data-mob-senses-reset="" onClick={() => { st.setSense(mob.id, null); done(); }} className="tactile ml-auto rounded-md px-2" style={{ height: 24, color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, font: "inherit" }}>As its species</button>
        </span>
      </>
    );
  }
  if (g === "behave") return (
    <>
      <Toggle label="Lives on its own (off: it stands and only does what you press)" k="auto" on={mob.auto} set={(v) => { setAuto(st, mob.id, v); done(); }} />
      <span className="flex items-center gap-2" style={{ color: DIM }}>Mood <Chips k="mood" list={MOODS.map((m) => ({ id: m.mood, label: m.label, tint: m.tint, hint: m.hint }))} on={mob.mood} set={(m) => { setMobMood(st, mob.id, m); done(); }} /></span>
      <Slider label="Pace" k="pace" min={0} max={3} step={0.05} value={mob.pace} set={knob("pace")} />
    </>
  );
  if (g === "relations") {
    const others = mobIds(st).filter((m) => m.id !== mob.id);
    return (
      <>
        <span className="flex flex-wrap items-center gap-2" style={{ color: DIM }}>Its side
          <Chips<Side> k="side" list={[{ id: "none", label: "Peaceful" }, { id: "A", label: "Side A" }, { id: "B", label: "Side B" }, { id: "own", label: "Fights everyone" }]} on={sideOf(st, mob.id)} set={(s) => { setSide(st, mob.id, s); done(); }} />
        </span>
        {others.length ? others.map((o) => (
          <span key={o.id} data-mob-other={o.id} className="flex flex-wrap items-center gap-2" style={{ color: DIM }}><span className="truncate" style={{ width: 92, color: INK }}>{o.name}</span>
            <Chips<Side> k={`side-${o.id}`} list={[{ id: "none", label: "Peaceful" }, { id: "A", label: "A" }, { id: "B", label: "B" }, { id: "own", label: "Everyone" }]} on={sideOf(st, o.id)} set={(s) => { setSide(st, o.id, s); done(); }} />
          </span>
        )) : <span style={{ color: DIM }}>Nobody else stands here: add a model to give it someone to meet.</span>}
        <span style={{ color: DIM }}>Two sides or more and they fight at once; peaceful ones are left alone.</span>
      </>
    );
  }
  if (g === "anims") {
    if (!mob.roles) return <span style={{ color: DIM }}>It has no life yet (no world): its clips are on the ring below.</span>;
    return (
      <>
        {(Object.keys(ROLE_WORDS) as Role[]).map((r) => (
          <label key={r} className="grid items-center gap-1.5" style={{ gridTemplateColumns: "92px 1fr", color: DIM }}>
            <span>{ROLE_WORDS[r]}</span>
            <select data-mob-role={r} value={mob.roles![r][0] ?? ""} onChange={(e) => { prefer(st, mob.id, r, e.target.value); done(); }}
              style={{ color: INK, background: "rgba(10,8,26,.9)", border: `1px solid ${EDGE}`, borderRadius: 5, font: "inherit", minHeight: 24 }}>
              {!mob.roles![r].length ? <option value="">(none of its clips)</option> : null}
              {mob.clips.map((c) => <option key={c} value={c}>{clipLabel(c)}{mob.roles![r].includes(c) ? "" : " (not its usual)"}</option>)}
            </select>
          </label>
        ))}
        <span style={{ color: DIM }}>The one picked goes first: it uses that clip next time it walks, rests or acts.</span>
      </>
    );
  }
  return <SizeBoxTools st={st} mob={mob} done={done} />;
}

function SizeBoxTools({ st, mob, done }: { st: ModelStage; mob: Mob; done: () => void }) {
  const [b, setB] = React.useState<SizeBox>(() => readSizeBox());
  const on = shownHelper(st, "sizebox");
  const put = (n: SizeBox) => { setB(n); keepSizeBox(n); if (on) showSizeBox(st, mob.id, n); done(); };
  return (
    <>
      <Toggle label="Show the box beside it" k="sizebox" on={on} set={(v) => { showSizeBox(st, mob.id, v ? b : null); done(); }} />
      <Slider label="Wide" k="box-w" min={0.25} max={40} step={0.25} value={b.w} unit="blocks" set={(v) => put({ ...b, w: v })} />
      <Slider label="Tall" k="box-h" min={0.25} max={40} step={0.25} value={b.h} unit="blocks" set={(v) => put({ ...b, h: v })} />
      <Slider label="Long" k="box-d" min={0.25} max={40} step={0.25} value={b.d} unit="blocks" set={(v) => put({ ...b, d: v })} />
      <span className="flex items-center gap-2" style={{ color: DIM }}>
        <button type="button" data-mob-box-fit="" onClick={() => { const f = boxOfMob(st, mob.id); if (f) put(f); }} className="tactile rounded-md px-2" style={{ height: 24, color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, font: "inherit" }}>Fit it to {mob.name}</button>
        Kept for the next new model: its animations are made for this size from the first go.
      </span>
    </>
  );
}
