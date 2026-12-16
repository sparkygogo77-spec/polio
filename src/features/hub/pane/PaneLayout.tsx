"use client";
/**
 * 🗂 PANE3 (FABLEVIEW measured 81 controls in one scrolling column; J, 30 Nov: "i feel like im missing some options"):
 * the sandbox pane's sections laid out one of four ways (J's picture round, `layout.ts`):
 *   tabs3  World · Creature · Fight, one tab open, remembered per sandbox
 *   tabs2  World · Creature (Fight folded into Creature)
 *   folds  one column, every section a one-line head that opens on its own
 *   rail   a slim strip of icons; one section opens beside it at a time
 * Every section stays mounted when it is out of sight (its state and hooks keep running), and keeps its `data-`
 * attributes, so any control is at most two presses away: its tab (or head), then its Advanced fold.
 */
import * as React from "react";
import { AppWindow, ChevronDown, ChevronRight, Network, X } from "lucide-react";
import { useSandUi } from "../sandui/sandStore";
import { showHand, useHand } from "@/features/play/HandPanel";
import { PauseButton } from "./PauseButton";
import { useBarRoom, usePanels, type Wide } from "./panels";
import { PANE_SECTIONS } from "./sections";
import { useMobCtx } from "../mob/mobCtx";
import type { PaneCtx, PaneSection } from "./types";
import { LOOK_CSS, lookOf } from "./looks";
import { keepTab, layoutOf, sandboxKey, tabFor, tabOf, tabsOf, type Layout, type Tab } from "./layout";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)", ON = "rgba(127,212,255,.6)";
const TAB_WORDS: Record<Tab, string> = { world: "World", creature: "Creature", fight: "Fight" };
/** Sections that start folded inside a tab (long, and used less often than the creature itself). */
const TUCKED = new Set(["mind", "take", "senses", "behaviour"]);

/** No control in the pane under 24 px (brief): buttons, fields, sliders and the rows of checkboxes. */
const SIZE_RULES = `
[data-behaviour-pane] :is(button, select, input:not([type=checkbox]):not([type=radio]), summary):not([data-place-dot]) { min-height: 24px; min-width: 24px; }
[data-behaviour-pane] label:has(> input[type=checkbox]) { min-height: 24px; }
[data-behaviour-pane] input[type=checkbox] { width: 16px; height: 16px; }
`;

const FOLD_KEY = "polio.sandbox.folds.v1";
function readFolds(): Record<string, boolean> { try { return JSON.parse(localStorage.getItem(FOLD_KEY) ?? "{}") as Record<string, boolean>; } catch { return {}; } }

/** One section with a one-line head that opens and folds, remembered in this browser (🖼 SHOWCASE's fold). */
function Fold({ s, c, start, force }: { s: PaneSection; c: PaneCtx; start: boolean; force?: boolean }) {
  const [on, setOn] = React.useState(() => force || (readFolds()[s.id] ?? start));
  const flip = () => { const v = !on; setOn(v); try { localStorage.setItem(FOLD_KEY, JSON.stringify({ ...readFolds(), [s.id]: v })); } catch { /* fine */ } };
  const note = s.note?.(c);
  return (
    <section data-pane-fold={s.id} data-pane-section={s.id} data-open={on ? "" : undefined} className="flex flex-col gap-1 rounded-md" style={{ padding: on ? "2px 6px 6px" : "0 6px", background: "rgba(255,255,255,.03)", border: `1px solid ${EDGE}` }}>
      <button type="button" data-pane-fold-toggle={s.id} aria-expanded={on} onClick={flip} className="flex items-center gap-1 text-left" style={{ color: INK, background: "transparent", border: 0, padding: 0, font: "inherit", cursor: "pointer" }}>
        {on ? <ChevronDown className="size-3.5 shrink-0" /> : <ChevronRight className="size-3.5 shrink-0" />}<s.icon className="size-3.5 shrink-0" /><b style={{ fontSize: 12.5 }}>{s.title}</b>{note ? <span className="truncate" style={{ color: DIM }}>· {note}</span> : null}
      </button>
      <div className="flex flex-col gap-1" style={{ display: on ? "flex" : "none" }}>{s.render(c)}</div>
    </section>
  );
}

/** A section shown as it is (no head): the first thing on its tab, or the one open beside the strip. */
function Plain({ s, c, hidden }: { s: PaneSection; c: PaneCtx; hidden?: boolean }) {
  return <section data-pane-fold={s.id} data-pane-section={s.id} data-open="" className="flex flex-col gap-1" style={{ display: hidden ? "none" : "flex" }}>{s.render(c)}</section>;
}

export function useLayout(): Layout {
  const [layout, setLayout] = React.useState<Layout>("tabs3");
  React.useEffect(() => {
    const read = () => setLayout(layoutOf(localStorage, !!navigator.webdriver));
    read();
    /* a layout chosen in another tab (or by a test) applies at once */
    window.addEventListener("storage", read);
    window.addEventListener("polio:pane-layout", read);
    return () => { window.removeEventListener("storage", read); window.removeEventListener("polio:pane-layout", read); };
  }, []);
  return layout;
}

function Tabs({ c, layout }: { c: PaneCtx; layout: Layout }) {
  const tabs = tabsOf(layout);
  const key = sandboxKey(c.sandbox?.members[0]?.url);
  const [tab, setTab] = React.useState<Tab>(() => { try { return tabOf(localStorage, key, tabs); } catch { return "creature"; } });
  React.useEffect(() => { try { setTab(tabOf(localStorage, key, tabs)); } catch { /* fine */ } }, [key, layout]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = PANE_SECTIONS.filter((s) => s.shown(c));
  const pick = (t: Tab) => { setTab(t); try { keepTab(localStorage, key, t); } catch { /* fine */ } };
  return (
    <>
      <div role="tablist" data-pane-tabs={layout} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
        {tabs.map((t) => {
          const n = shown.filter((s) => tabFor(layout, s.tab) === t).length;
          return (
            <button type="button" role="tab" key={t} data-pane-tab={t} aria-selected={tab === t} onClick={() => pick(t)} title={n ? undefined : t === "fight" ? "Fights need two or more creatures in the sandbox" : undefined}
              className="tactile rounded-md" style={{ height: 28, color: tab === t ? "#04121c" : n ? INK : DIM, background: tab === t ? "#7fd4ff" : "rgba(255,255,255,.06)", border: `1px solid ${tab === t ? "#7fd4ff" : EDGE}`, font: "inherit", fontWeight: 700 }}>
              {TAB_WORDS[t]}
            </button>
          );
        })}
      </div>
      {tabs.map((t) => {
        const mine = shown.filter((s) => tabFor(layout, s.tab) === t);
        const hidden = tab !== t;
        return (
          <div key={t} role="tabpanel" data-pane-tabpanel={t} className="flex flex-col gap-1.5" style={{ display: hidden ? "none" : "flex" }}>
            {mine.map((s) => (TUCKED.has(s.id) || (s.tab === "fight" && t === "creature") ? <Fold key={s.id} s={s} c={c} start={false} /> : <Plain key={s.id} s={s} c={c} />))}
            {!mine.length && t === "fight" ? <span data-pane-empty="fight" style={{ color: DIM }}>Fights need two or more creatures: Add a model above.</span> : null}
          </div>
        );
      })}
    </>
  );
}

function Rail({ c }: { c: PaneCtx }) {
  const shown = PANE_SECTIONS.filter((s) => s.shown(c));
  const key = sandboxKey(c.sandbox?.members[0]?.url);
  const [open, setOpen] = React.useState<string>(() => { try { return (JSON.parse(localStorage.getItem("polio.sandbox.rail.v1") ?? "{}") as Record<string, string>)[key] ?? "creature"; } catch { return "creature"; } });
  const cur = shown.some((s) => s.id === open) ? open : "creature";
  const pick = (id: string) => { setOpen(id); try { localStorage.setItem("polio.sandbox.rail.v1", JSON.stringify({ ...(JSON.parse(localStorage.getItem("polio.sandbox.rail.v1") ?? "{}") as object), [key]: id })); } catch { /* fine */ } };
  return (
    <div className="flex gap-1.5" style={{ alignItems: "flex-start" }}>
      <div data-pane-rail="" className="flex flex-col gap-1" style={{ flex: "none", position: "sticky", top: 0 }}>
        {shown.map((s) => (
          <button type="button" key={s.id} data-pane-rail-button={s.id} aria-pressed={cur === s.id} title={s.title} aria-label={s.title} onClick={() => pick(s.id)}
            className="tactile grid place-items-center" style={{ width: 30, height: 30, ...markStyle(s.id, cur === s.id, groupOf(s.id)) }}>
            <PanelMark id={s.id} Icon={s.icon} />
          </button>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {shown.map((s) => (
          <React.Fragment key={s.id}>
            {cur === s.id ? <b style={{ fontSize: 12.5 }}>{s.title}</b> : null}
            <Plain s={s} c={c} hidden={cur !== s.id} />
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

/**
 * 🧰 SANDPANELS (J, 9 Dec: "seperate all the panes and make them icons in the top left that i can toggle … give each panel
 * an icon"; "some of these can go together"): the icons sit in a column at the sandbox's top left, in four groups
 * (models and creature · behaviour · world · tools), one press opens or shuts that panel. The open ones stand in the
 * right-hand column, each with its own head and ×; with none open the column is gone and the sandbox has the room.
 */
const GROUPS: string[][] = [["models", "creature", "take", "mind"], ["behaviour", "senses", "sight", "fights"], ["world", "place", "minimap"]];
const groupOf = (id: string) => { const i = GROUPS.findIndex((g) => g.includes(id)); return i < 0 ? GROUPS.length : i; };

/**
 * 🗳 ROUNDTIDY2 (J, 10 Dec: "lets give these the better emojis too or icons, i just mean colored and different art types of
 * icons and button types"): each panel's icon is a coloured emoji on its own tint, and each group has its own button
 * shape (models and creature: rounded squares; behaviour: circles; world: cut corners; the big tools: tall pills).
 * A panel with no emoji here keeps its line icon, in its tint.
 */
const PANEL_MARK: Record<string, { emoji: string; tint: string }> = {
  models: { emoji: "🧊", tint: "#5ec8ff" }, creature: { emoji: "🐾", tint: "#ffb347" }, take: { emoji: "💬", tint: "#ff6fd8" }, mind: { emoji: "🧠", tint: "#ff8fb1" },
  behaviour: { emoji: "🎬", tint: "#b98cff" }, senses: { emoji: "👂", tint: "#ffd166" }, sight: { emoji: "👁️", tint: "#7fe0c2" }, fights: { emoji: "⚔️", tint: "#ff5a5a" },
  world: { emoji: "🌍", tint: "#4fd67a" }, place: { emoji: "🗺️", tint: "#e9c46a" }, minimap: { emoji: "👑", tint: "#ffcf3f" },
  mob: { emoji: "🎛️", tint: "#ff8a3d" }, hand: { emoji: "🧤", tint: "#ffd27a" }, bull: { emoji: "🐂", tint: "#ff3b3b" }, animmap: { emoji: "🕸️", tint: "#9fa8ff" }, interfaces: { emoji: "🖥️", tint: "#7fe8ff" },
};
const SHAPE: React.CSSProperties[] = [
  { borderRadius: 8 },
  { borderRadius: 999 },
  { borderRadius: 3, clipPath: "polygon(22% 0, 78% 0, 100% 22%, 100% 78%, 78% 100%, 22% 100%, 0 78%, 0 22%)" },
  { borderRadius: 999, height: 38 },
];
const EMOJI_FONT = "'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif";
/** A panel's button look: its tint (bright and filled when open), its group's shape. */
function markStyle(id: string, on: boolean, group: number): React.CSSProperties {
  const t = PANEL_MARK[id]?.tint ?? "#7fd4ff";
  return { ...SHAPE[Math.min(group, SHAPE.length - 1)], color: on ? "#04121c" : t, background: on ? `linear-gradient(160deg, ${t}, ${t}bb)` : `radial-gradient(circle at 35% 30%, ${t}44, rgba(10,8,26,0.9) 72%)`, border: `1px solid ${on ? t : `${t}88`}`, boxShadow: on ? `0 0 10px ${t}99` : `0 0 6px ${t}33` };
}
function PanelMark({ id, Icon, size = 16 }: { id: string; Icon?: React.ComponentType<{ className?: string }>; size?: number }) {
  const m = PANEL_MARK[id];
  if (m) return <span aria-hidden data-panel-emoji={id} style={{ fontFamily: EMOJI_FONT, fontSize: size, lineHeight: 1, filter: "drop-shadow(0 1px 1px rgba(0,0,0,.5))" }}>{m.emoji}</span>;
  return Icon ? <Icon className="size-4" /> : null;
}
/** The big tools: they pull over the sandbox's left side (one at a time) instead of standing in the column. */
export const WIDE_TOOLS: { id: Wide; title: string; mark: React.ReactNode }[] = [
  /* 🐂 SANDLAB */
  { id: "mob", title: "Every setting: colour, size, hitbox, damage, rig, range, senses, behaviour, relations and all its animations, for one creature on one page", mark: <span aria-hidden style={{ fontSize: 15, lineHeight: 1 }}>🎛️</span> },
  { id: "bull", title: "Rage Bull lab: every number that drives the bull, its run and its ram", mark: <span aria-hidden style={{ fontSize: 15, lineHeight: 1 }}>🐂</span> },
  { id: "animmap", title: "Animation map: every animation, what leads to what, swap and play them", mark: <Network className="size-4" /> },
];

/** The sections this sandbox has now, in their groups' order. */
export function panelList(c: PaneCtx): PaneSection[] {
  return PANE_SECTIONS.filter((s) => s.shown(c)).map((s, i) => ({ s, i })).sort((a, b) => groupOf(a.s.id) - groupOf(b.s.id) || a.i - b.i).map((x) => x.s);
}

/** How many of this sandbox's panels are open (the right-hand column hides at none). */
export function useOpenCount(c: PaneCtx): number {
  const open = usePanels((s) => s.open);
  return panelList(c).filter((s) => open.includes(s.id)).length;
}

export function PanelIcons({ c }: { c: PaneCtx }) {
  const open = usePanels((s) => s.open), wide = usePanels((s) => s.wide), flip = usePanels((s) => s.flip), setWide = usePanels((s) => s.setWide);
  /* 🧭 SANDUI: the sandbox's interfaces (Builder pages that pop up over it) and Place a button */
  const launcher = useSandUi((s) => s.launcher);
  /* 🎭 DOOMBEAM: what is in your hand (guns, Doom powers, lanterns): its panel opens here like any other */
  const handOn = useHand((s) => s.shown);
  React.useEffect(() => { usePanels.getState().load(); }, []);
  /* 🐂 SANDLAB: the big tools are drawn beside the pane, so they read the sandbox from here */
  React.useEffect(() => { useMobCtx.setState({ c }); });
  React.useEffect(() => () => useMobCtx.setState({ c: null }), []);
  const ref = React.useRef<HTMLDivElement>(null);
  const room = useBarRoom(ref);
  const list = panelList(c);
  const btn = (on: boolean, id: string, group: number): React.CSSProperties => ({ width: 32, height: 32, ...markStyle(id, on, group) });
  let last = -1;
  return (
    <div ref={ref} data-sandbox-panels="" className="absolute flex flex-col flex-wrap gap-1" style={{ left: 8, top: 44, zIndex: 4, maxHeight: `calc(100% - ${44 + room}px)`, alignContent: "flex-start" }}
      onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      {list.map((s) => {
        const g = groupOf(s.id), gap = last >= 0 && g !== last; last = g;
        const on = open.includes(s.id);
        return (
          <button type="button" key={s.id} data-sandbox-panel-icon={s.id} aria-pressed={on} title={`${s.title}${on ? " (open: press to shut)" : ""}`} aria-label={s.title} onClick={() => flip(s.id)}
            className="tactile grid place-items-center" style={{ ...btn(on, s.id, g), marginTop: gap ? 6 : 0 }}>
            <PanelMark id={s.id} Icon={s.icon} />
          </button>
        );
      })}
      {WIDE_TOOLS.map((w, i) => {
        const on = wide === w.id;
        return (
          <button type="button" key={w.id} data-sandbox-panel-icon={w.id} data-wide="" aria-pressed={on} title={w.title} aria-label={w.title} onClick={() => setWide(on ? null : w.id)}
            className="tactile grid place-items-center" style={{ ...btn(on, w.id, 3), marginTop: i === 0 ? 6 : 0 }}>
            {PANEL_MARK[w.id] ? <PanelMark id={w.id} /> : w.mark}
          </button>
        );
      })}
      <PauseButton stage={c.stage} look={(on) => ({ ...btn(on, "pause", 3), marginTop: 6 })} />
      <button type="button" data-sandbox-panel-icon="hand" aria-pressed={handOn} title={`In your hand: the settings of whatever you hold now, gun, lantern or Doom power (B)${handOn ? " (open: press to shut)" : ""}`} aria-label="In your hand"
        onClick={() => { showHand(!handOn); if (!handOn) useHand.setState({ open: "power" }); }} className="tactile grid place-items-center" style={{ ...btn(handOn, "hand", 3), marginTop: 6 }}>
        <PanelMark id="hand" />
      </button>
      <button type="button" data-sandbox-panel-icon="interfaces" aria-pressed={launcher} title="Interfaces: Builder pages that pop up over the sandbox (New mob, Questions …), and Place a button" aria-label="Interfaces"
        onClick={() => useSandUi.getState().setLauncher(!launcher)} className="tactile grid place-items-center" style={{ ...btn(launcher, "interfaces", 3), marginTop: 6 }}>
        <AppWindow className="size-4" />
      </button>
    </div>
  );
}

/** The open panels, each with its own head (its icon, its name, ×), in the order they were opened. */
function Opened({ c }: { c: PaneCtx }) {
  const open = usePanels((s) => s.open), close = usePanels((s) => s.close);
  const list = panelList(c);
  return (
    <>
      {list.map((s) => (
        <section key={s.id} data-pane-fold={s.id} data-pane-section={s.id} data-sandbox-panel={s.id} data-open={open.includes(s.id) ? "" : undefined} className="flex flex-col gap-1 rounded-md"
          style={{ display: open.includes(s.id) ? "flex" : "none", order: open.indexOf(s.id), padding: "2px 6px 6px", background: "rgba(255,255,255,.03)", border: `1px solid ${EDGE}` }}>
          <div className="flex items-center gap-1.5" style={{ minHeight: 26 }}>
            <s.icon className="size-3.5" />
            <b style={{ fontSize: 12.5 }}>{s.title}</b>
            <button type="button" data-sandbox-panel-close={s.id} aria-label={`Shut ${s.title}`} title="Shut this panel (its icon at the top left opens it again)" onClick={() => close(s.id)}
              className="tactile ml-auto grid place-items-center rounded-md" style={{ width: 24, height: 24, color: DIM, background: "transparent", border: `1px solid ${EDGE}` }}><X className="size-3.5" /></button>
          </div>
          {s.render(c)}
        </section>
      ))}
    </>
  );
}

/** 🗂 PANE3b: the panels' look (`looks.ts`), set on <html> so the pane and its picker both follow it. */
function useLook() {
  React.useEffect(() => {
    const read = () => { try { document.documentElement.dataset.sandboxLook = lookOf(localStorage); } catch { /* fine */ } };
    read();
    window.addEventListener("storage", read);
    window.addEventListener("polio:pane-layout", read);
    return () => { window.removeEventListener("storage", read); window.removeEventListener("polio:pane-layout", read); };
  }, []);
}

export function PaneLayout({ c }: { c: PaneCtx }) {
  const layout = useLayout();
  useLook();
  const shown = PANE_SECTIONS.filter((s) => s.shown(c));
  return (
    /* keyed by the layout: a switch (rare: J's pick) draws every section afresh, its Advanced folds included */
    <div key={layout} data-pane-layout={layout} className="flex flex-col gap-1.5">
      <style>{SIZE_RULES + LOOK_CSS}</style>
      {layout === "icons" && c.sandbox ? <Opened c={c} /> : !c.world ? (
        /* No world (a plain model view): the creature and its clips, as they always were. */
        shown.map((s) => <Plain key={s.id} s={s} c={c} />)
      ) : layout === "tabs3" || layout === "tabs2" ? <Tabs c={c} layout={layout} />
        : layout === "rail" ? <Rail c={c} />
        : shown.map((s) => <Fold key={s.id} s={s} c={c} start={s.id === "creature"} force={layout === "all"} />)}
    </div>
  );
}

/** For the picture round and J's console: choose the layout in this browser (`polio:pane-layout` redraws open panes). */
export function setPaneLayout(l: Layout | null): void {
  try { if (l) localStorage.setItem("polio.sandbox.layout.v1", l); else localStorage.removeItem("polio.sandbox.layout.v1"); window.dispatchEvent(new Event("polio:pane-layout")); } catch { /* fine */ }
}
