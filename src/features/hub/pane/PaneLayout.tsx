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
import { ChevronDown, ChevronRight } from "lucide-react";
import { PANE_SECTIONS } from "./sections";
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

function useLayout(): Layout {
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
            className="tactile grid place-items-center rounded-md" style={{ width: 30, height: 30, color: cur === s.id ? "#04121c" : INK, background: cur === s.id ? "#7fd4ff" : "rgba(255,255,255,.06)", border: `1px solid ${cur === s.id ? "#7fd4ff" : EDGE}` }}>
            <s.icon className="size-4" />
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
      {!c.world ? (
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
