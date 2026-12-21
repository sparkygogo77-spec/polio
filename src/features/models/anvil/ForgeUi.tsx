"use client";
/**
 * 🔨 ANVILFORGE (J, 12 Dec 2026): "the magazines should on hover show me more information and take me to the option it is …
 * so we end up having integrated menus … where i can actively live expand and separate attachments, take them off put them
 * back on or send them … i should be able to right click prompt and adjust the settings appropriate to each setting".
 *
 *   the strip     over the anvil's own bar, always the same height: a key per part (lit = on), and what the part under the
 *                 pointer is, its option, off / on. While the smith works it says what he is making, with Skip
 *   the wheel     a right click on the gun or a part (`GunWheel.tsx`)
 */
import * as React from "react";
import type { ModelStage } from "../viewer";
import { useLive } from "@/features/agents/feed";
import type { RoundOption } from "@/features/agents/lanes";
import { useSandRounds } from "@/features/sandrounds/store";
import { noteRound } from "../deskstore";
import { baseName, itemKind } from "./items";
import { changed, optionOfPart, polishNote, setNote, settingsFor, shortLabel, type PartKind, type PartOption, type Setting } from "./forgeRules";
import { attachmentName } from "./gunParts";
import { GunWheel } from "./GunWheel";
import { touchAt } from "./shape";
import { bumpAnvil, useAnvil } from "./store";
import { partValues, partWords, setBase, setOff, useTune } from "./tune";

const INK = "#f6f1ff", DIM = "#a9b6c8", HOT = "#ff9d3c";
const btn: React.CSSProperties = { height: 24, padding: "0 8px", borderRadius: 6, color: "#fff", background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.2)", font: "600 11.5px Inter, system-ui, sans-serif", whiteSpace: "nowrap", cursor: "pointer" };
const NAME: Record<string, string> = { mag: "magazine", rail: "light", guard: "laser", side: "laser", muzzle: "muzzle", sight: "sight", grip: "grips", whole: "gun" };

type Opt = RoundOption & PartOption;
/** The round this model is an option of, and which one. */
function useRoundOf(id: string, url: string): { round: string; title: string; options: Opt[]; shown: Opt | null } | null {
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  const { open, key } = useSandRounds();
  return React.useMemo(() => {
    const list = (rounds ?? []) as unknown as { id: string; title?: string; question?: string; options: Opt[] }[], name = baseName(url);
    const has = (o: Opt) => !!o.glb && baseName(o.glb) === name;
    const r = (open && list.find((x) => x.id === open)) || list.find((x) => x.options.some((o) => has(o) && o.parts?.length)) || list.find((x) => x.options.some(has));
    if (!r) return null;
    return { round: r.id, title: r.title ?? r.question ?? r.id, options: r.options, shown: (id.startsWith("round:") ? r.options.find((o) => o.key === key) : null) ?? r.options.find(has) ?? null };
  }, [rounds, open, key, id, url]);
}
/** What is known of each part on the anvil: its option, its name and its own settings. */
function usePartFacts(stage: () => ModelStage | null) {
  const a = stage()?.anvil ?? null, now = a?.now ?? null, forge = a?.forge ?? null;
  const round = useRoundOf(now?.id ?? "", now?.url ?? "");
  useTune((s) => s.all);
  /* (between two options the anvil is empty for a moment: no parts to speak of) */
  const facts = (now ? forge?.parts ?? [] : []).map((p) => {
    const hit = round ? optionOfPart(p.group, round.shown, round.options) : null, o = hit?.option ?? null;
    const kind: PartKind = hit && /^laser/i.test(hit.id) ? "Laser" : hit && /^light/i.test(hit.id) ? "Light" : p.kind;
    const label = o ? shortLabel(o.label) : NAME[p.group] ?? p.group, words = o ? `${shortLabel(o.label)}. ${o.fresh ?? ""}` : partWords(now!.url, p.group);
    return { p, kind, option: o, label, fresh: o?.fresh ?? o?.why ?? "", words, settings: settingsFor(kind, o?.feel ?? null, words) };
  });
  return { a, now, forge, round, facts };
}
type Facts = ReturnType<typeof usePartFacts>;
/** The gun's numbers a part brings with it (not its looks: those start at 1). */
const LOOKS = new Set(["shine", "metal", "shade"]);

export function ForgeStrip({ stage, wrap, hover, onHover, marking, onPart }: { onPart?: (name: string) => void; stage: () => ModelStage | null; wrap: React.RefObject<HTMLDivElement | null>; hover: string | null; onHover: (g: string | null) => void; marking: boolean }) {
  useAnvil((s) => s.rev);
  const f = usePartFacts(stage), { a, now, forge, round, facts } = f;
  const [said, setSaid] = React.useState("");
  React.useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(""), 5000); return () => clearTimeout(t); }, [said]);
  /* each part starts with its option's numbers: the hand and the torch use them too */
  const sig = facts.map((x) => `${x.p.group}:${x.option?.key ?? ""}`).join();
  React.useEffect(() => {
    if (!now) return;
    let any = false;
    for (const x of facts) if (x.option) any = setBase(now.url, x.p.group, x.words, Object.fromEntries(x.settings.filter((s) => !LOOKS.has(s.id)).map((s) => [s.id, s.value]))) || any;
    if (any) forge?.tune();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now?.url, sig]);

  /* an option that came in while the round is out: the smith has it ready */
  const { open } = useSandRounds();
  const known = React.useRef<{ round: string; keys: Set<string> } | null>(null);
  const [ready, setReady] = React.useState<Opt[]>([]);
  React.useEffect(() => {
    if (!open || !round || round.round !== open) { known.current = null; setReady([]); return; }
    const keys = round.options.filter((o) => o.glb).map((o) => o.key);
    if (known.current?.round !== open) { known.current = { round: open, keys: new Set(keys) }; setReady([]); return; }
    const fresh = round.options.filter((o) => o.glb && !known.current!.keys.has(o.key));
    if (fresh.length) { for (const o of fresh) known.current.keys.add(o.key); setReady((r) => [...r, ...fresh]); }
  }, [open, round]);

  if (!a || !now || !forge || marking) return null;
  const at = facts.find((x) => x.p.group === hover) ?? null;
  const goTo = (key: string) => wrap.current?.querySelector("[data-sandrounds]")?.dispatchEvent(new CustomEvent("sandrounds:pick", { detail: key }));
  const flip = (x: Facts["facts"][number]) => {
    const node = x.p.nodes[0]?.o;
    if (node) onPart?.(attachmentName(node, now.root));
    const on = !x.p.on;
    setOff(now.url, x.p.group, !on);
    forge.wear(x.p.group, on);
  };
  const sendSet = async () => {
    if (!round) return;
    const changes = [...changed(settingsFor("Gun"), partValues(now.url, "gun")).map((c) => ({ part: "gun", ...c })), ...facts.flatMap((x) => changed(x.settings, partValues(now.url, x.p.group)).map((c) => ({ part: x.label, ...c })))];
    setSaid((await noteRound(round.round, setNote({ gun: round.shown ? `${round.shown.key}, ${now.name}` : now.name, on: facts.filter((x) => x.p.on).map((x) => x.label), off: facts.filter((x) => !x.p.on).map((x) => x.label), changes }))) || "The set is sent.");
  };
  const bring = (o: Opt) => { setReady((r) => r.filter((x) => x.key !== o.key)); const p = o.glb!.replace(/\\/g, "/"), i = p.toLowerCase().indexOf("/documents/lanternlive/"); useSandRounds.setState({ want: { urls: [`/projects/model?project=lanterns&path=${encodeURIComponent(p.slice(i + 23))}`], at: Date.now() } }); };
  if (!facts.length && !forge.busy && !ready.length) return null;
  const making = facts.find((x) => x.p.group === forge.doing);
  return (
    <div data-forge-strip="" data-forge-busy={forge.busy ? "1" : "0"} className="flex min-w-0 flex-col items-center gap-1" style={{ maxWidth: "100%" }}>
      {/* what is under the pointer, always the same height so nothing jumps */}
      <div data-forge-info={at?.p.group ?? ""} className="flex w-full min-w-0 items-center justify-center gap-1.5" style={{ height: 26, overflow: "hidden" }}>
        {ready.length ? <button type="button" data-forge-ready={ready[0]!.key} style={{ ...btn, background: "rgba(255,157,60,.35)" }} onClick={() => bring(ready[0]!)}>🔨 {shortLabel(ready[0]!.label)} is made: bring it</button>
          : forge.busy ? <><span data-forge-doing={forge.doing ?? ""} className="truncate" style={{ color: HOT }}>🔨 The smith makes {forge.doing === "whole" ? "it" : `the ${making?.label ?? NAME[forge.doing ?? ""] ?? "part"}`}{forge.left > 1 ? `, ${forge.left - 1} more` : ""}</span><button type="button" data-forge-skip="" style={btn} title="All of it now" onClick={() => forge.finish()}>Skip</button></>
            : at ? <>
              <b className="truncate" style={{ maxWidth: 150, color: "#7fe8ff" }}>{at.label}</b>
              <span className="min-w-0 truncate" title={at.fresh} style={{ color: DIM }}>{[at.kind, numbers(at.settings, partValues(now.url, at.p.group)), at.fresh].filter(Boolean).join(" · ")}</span>
              {at.option && round?.shown?.key !== at.option.key ? <button type="button" data-forge-option={at.option.key} title={`Go to its own option, ${at.option.label}`} style={btn} onClick={() => goTo(at.option!.key)}>Open {at.option.key}</button> : null}
              <button type="button" data-forge-flip={at.p.group} style={btn} onClick={() => flip(at)}>{at.p.on ? "Take off" : "Put on"}</button>
            </> : <span style={{ color: said ? "#b8f5c8" : DIM }} role={said ? "status" : undefined}>{said || "Point at a part · right click sets it"}</span>}
      </div>
      {facts.length ? (
        <div className="flex flex-wrap items-center justify-center gap-1" data-forge-keys="">
          {facts.map((x) => <button key={x.p.group} type="button" data-forge-part={x.p.group} aria-pressed={x.p.on} title={onPart && x.p.on ? "Highlight " + x.label : x.label} onPointerEnter={() => onHover(x.p.group)} onClick={() => { const node = x.p.nodes[0]?.o; if (onPart && x.p.on && node) { onHover(x.p.group); onPart(attachmentName(node, now.root)); } else flip(x); }}
            style={{ ...btn, height: 22, opacity: x.p.owed ? 0.4 : 1, color: x.p.on ? "#06222b" : INK, background: x.p.on ? (hover === x.p.group ? "#b5f3ff" : "#7fe8ff") : "rgba(255,255,255,.07)" }}>{x.label}</button>)}
          <button type="button" data-forge-apart="" aria-pressed={forge.isApart} style={{ ...btn, height: 22, background: forge.isApart ? "rgba(255,157,60,.4)" : btn.background }} onClick={() => forge.setApart(!forge.isApart)}>{forge.isApart ? "Together" : "Pull apart"}</button>
          {round ? <button type="button" data-forge-send="" title={`This set and its numbers go to the chat that made ${round.title}`} style={{ ...btn, height: 22, background: "rgba(79,240,143,.25)" }} onClick={() => void sendSet()}>Send set</button> : null}
        </div>
      ) : null}
    </div>
  );
}
const short = (n: number) => String(Math.round(n * 100) / 100);
/** The first two of a part's own numbers, as they stand. */
const numbers = (list: readonly Setting[], v: Record<string, number>) => list.filter((s) => !LOOKS.has(s.id)).slice(0, 2).map((s) => `${s.label.toLowerCase()} ${short(v[s.id] ?? s.value)}${s.unit && s.unit.length > 1 ? ` ${s.unit}` : s.unit}`).join(", ");

/** 🎡 PARTWHEEL: the right click on the lifted gun is his wheel, about the part he clicked. */
export function PartMenu({ stage, wrap }: { stage: () => ModelStage | null; wrap: React.RefObject<HTMLDivElement | null> }) {
  const menu = useTune((s) => s.menu);
  useAnvil((s) => s.rev);
  const { now, forge, round, facts } = usePartFacts(stage), st = stage();
  const shut = React.useCallback(() => useTune.setState({ menu: null }), []), tune = React.useCallback(() => forge?.tune(), [forge]);
  React.useEffect(() => shut, [shut, now?.url]);
  if (!menu?.touch || !now || !forge || !st) return null;
  const x = facts.find((y) => y.p.group === menu.group) ?? null, kind = itemKind(now.name, now.url), box = wrap.current?.getBoundingClientRect();
  const list = x?.settings ?? settingsFor(kind === "gun" ? "Gun" : kind === "lantern" ? "Lantern" : "Thing", round?.shown?.feel ?? null), group = x?.p.group ?? "gun";
  const name = x?.label ?? now.name, target = x?.option ?? round?.shown ?? null;
  return <GunWheel key={`${menu.x},${menu.y},${menu.touch.name},${menu.touch.block}`} stage={st} url={now.url} name={name} touch={menu.touch} at={{ x: menu.x + (box?.left ?? 0), y: menu.y + (box?.top ?? 0) }} tune={tune} shut={shut} numbers={list} group={group}
    polish={round ? (words) => noteRound(round.round, polishNote({ name, option: target?.key, words, changes: changed(list, { ...partValues(now.url, group), ...partValues(now.url, `m:${menu.touch!.name}`) }) })) : null}
    flip={x ? { on: x.p.on, run: () => { const on = !x.p.on; setOff(now.url, group, !on); forge.wear(group, on); } } : null} again={() => { forge.again(); bumpAnvil(); }} />;
}

/** A right click on what is lifted off the anvil: that part's settings. With Shift the sandbox's own menu opens, as before. */
export function openPartMenu(st: ModelStage, e: { clientX: number; clientY: number; shiftKey: boolean }, left: number, top: number): boolean {
  const a = st.anvil;
  if (!a || a.state !== "up" || e.shiftKey) return false;
  const h = a.hit(st.rayAt(e.clientX, e.clientY));
  if (!h?.item) return false;
  const touch = a.now && touchAt(a.now.root, st.rayAt(e.clientX, e.clientY));
  if (!touch) return false;
  useTune.setState({ menu: { group: a.forge.partAt(h.mesh)?.group ?? "gun", x: e.clientX - left, y: e.clientY - top, touch } });
  return true;
}
