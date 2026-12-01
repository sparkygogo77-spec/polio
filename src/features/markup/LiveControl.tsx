"use client";
/**
 * 🎚️ MARKLIVE (J, 1 Dec 2026 via coordinator 56: "I should have the option to switch a control immediately for my
 * interfaces: when I grab something with my crosshair it should behave exactly as the button or link behaves when it's
 * actually in use, so I can change it for the next merge queued there"):
 *
 *   · The crosshair, on a control (a button, link, slider, switch, box to tick, list to choose from, tab, menu item),
 *     no longer takes a dead picture of it: the control stays the real one and works as in use (press, hover, open),
 *     and a small card beside it names what kind of control it is.
 *   · On the card J picks another kind (button → switch, link → button, slider → stepper …): a working one of that kind
 *     stands in the control's place, at its size and with its words, to try there and then.
 *   · "Queue it" saves the swap as one of Mark up's marks (the queue the coordinator box shows and sends), with the
 *     code file that draws the control, for the next merge there. "On the board" still takes it as a picked part.
 *
 * General: any control anywhere in the Builder, read from the element itself (its tag and role), never one page.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { X } from "lucide-react";
import { publish } from "@/core/toasts/store";
import { describe } from "./register";
import { loadKept, nextIdOf, setEdits, useKept } from "./kept";
import type { Edit } from "./edits";

export const CONTROL_KINDS = ["button", "switch", "link", "slider", "stepper", "tick box", "choice list", "menu", "tabs"] as const;
export type ControlKind = (typeof CONTROL_KINDS)[number];

const SEL = "button, a[href], input, select, summary, [role=button], [role=link], [role=switch], [role=slider], [role=checkbox], [role=tab], [role=menuitem], [role=combobox], [role=spinbutton]";
/** Mark up's, the crosshair's and this card's own parts are never a control to swap. */
const OURS = "[data-markup-layer], [data-markup-slot], [data-markup-dock], [data-markup-ui], [data-dissect-ui], [data-dissect-press], [data-live-control]";

/** The control an element is (or sits in), or null: a box to type in is not one. */
export function controlOf(el: Element | null): HTMLElement | null {
  const c = el?.closest?.(SEL) as HTMLElement | null;
  if (!c || c.closest(OURS)) return null;
  if (c.tagName === "INPUT" && !["range", "checkbox", "radio", "button", "submit", "number", "color"].includes((c as HTMLInputElement).type)) return null;
  const r = c.getBoundingClientRect();
  return r.width >= 4 && r.height >= 4 ? c : null;
}

/** What kind of control it is, read from its tag and role. */
export function kindOf(el: Element): ControlKind {
  const role = el.getAttribute("role");
  const t = el.tagName;
  const type = (el as HTMLInputElement).type;
  if (role === "switch" || el.hasAttribute("aria-pressed")) return "switch";
  if (role === "slider" || (t === "INPUT" && type === "range")) return "slider";
  if (role === "spinbutton" || (t === "INPUT" && type === "number")) return "stepper";
  if (role === "checkbox" || (t === "INPUT" && (type === "checkbox" || type === "radio"))) return "tick box";
  if (t === "SELECT" || role === "combobox") return "choice list";
  if (role === "tab") return "tabs";
  if (role === "menuitem" || el.hasAttribute("aria-haspopup") || t === "SUMMARY") return "menu";
  if (role === "link" || t === "A") return "link";
  return "button";
}

/** The control's own words: what it says, else its label. */
export function wordsOf(el: Element): string {
  const own = ((el as HTMLElement).innerText ?? el.textContent ?? "").replace(/\s+/g, " ").trim();
  return (own || el.getAttribute("aria-label") || el.getAttribute("title") || (el as HTMLInputElement).value || "").slice(0, 60);
}

type Open = { el: HTMLElement; from: ControlKind; words: string; files: string[] };
type State = { open: Open | null; to: ControlKind | null; saved: string };
export const useLiveControl = create<State>(() => ({ open: null, to: null, saved: "" }));

/** The crosshair took a control: it stays live, with the card beside it. `files`: the code that draws it, best first. */
export function openLiveControl(el: HTMLElement, files: string[] = []) {
  useLiveControl.setState({ open: { el, from: kindOf(el), words: wordsOf(el), files }, to: null, saved: "" });
}
export const closeLiveControl = () => useLiveControl.setState({ open: null, to: null, saved: "" });

/** The swap in words, as the queue and the chats read it. */
export function swapWords(o: Pick<Open, "from" | "words" | "files">, to: ControlKind): string {
  const name = o.words ? `"${o.words}"` : `the ${o.from}`;
  const file = o.files[0] ? ` (drawn in ${o.files[0]})` : "";
  return `Make ${name} a ${to} instead of a ${o.from}${file}: it should work as a ${to} does in use. Queued from the crosshair's live control for the next merge there.`;
}

/** Saves the swap as one of Mark up's kept marks, in the same queue. Returns its words. */
export function queueSwap(o: Open, to: ControlKind): string {
  loadKept();
  const said = swapWords(o, to);
  const target = { ...describe(o.el, "reshaped"), place: o.files[0] };
  const box = target.box;
  setEdits((all) => [...all, { id: nextIdOf(all), note: said, after: [], said, kind: "reshape", target, box, shape: "note" } as Edit]);
  return said;
}

/* ------------------------------------------------------------------ the stand-ins: one working control of each kind */

const ink = "#ffd23f";
function StandIn({ kind, words, box }: { kind: ControlKind; words: string; box: DOMRect }) {
  const [on, setOn] = React.useState(false);
  const [n, setN] = React.useState(0);
  const [v, setV] = React.useState(50);
  const [menu, setMenu] = React.useState(false);
  const [tab, setTab] = React.useState(0);
  const label = words || "Option";
  const h = Math.max(20, Math.round(box.height));
  const base: React.CSSProperties = { height: h, fontSize: Math.max(11, Math.min(14, h * 0.45)), fontFamily: "Inter, system-ui, sans-serif", color: "#fff" };
  const said = (s: string) => <span data-live-standin-said="" style={{ marginLeft: 6, fontSize: 10.5, color: "#c9bfe0", whiteSpace: "nowrap" }}>{s}</span>;
  switch (kind) {
    case "button":
      return <span style={{ display: "inline-flex", alignItems: "center" }}><button type="button" data-live-standin-press="" className="tactile" onClick={() => setN((x) => x + 1)} style={{ ...base, padding: "0 12px", borderRadius: 6, background: "#7c5cff", border: 0, fontWeight: 700 }}>{label}</button>{n ? said(`pressed ${n}×`) : null}</span>;
    case "switch":
      return (
        <button type="button" role="switch" aria-checked={on} data-live-standin-switch={on ? "on" : "off"} onClick={() => setOn((x) => !x)} style={{ ...base, display: "inline-flex", alignItems: "center", gap: 8, background: "transparent", border: 0, padding: 0 }}>
          <span style={{ width: h * 1.7, height: h * 0.8, borderRadius: h, background: on ? "#4ff08f" : "rgba(255,255,255,.25)", position: "relative", transition: "background .15s" }}>
            <span style={{ position: "absolute", top: h * 0.08, left: on ? h * 0.98 : h * 0.08, width: h * 0.64, height: h * 0.64, borderRadius: h, background: "#fff", transition: "left .15s" }} />
          </span>{label}
        </button>
      );
    case "link":
      return <span style={{ display: "inline-flex", alignItems: "center" }}><a href="#" data-live-standin-link="" onClick={(e) => { e.preventDefault(); setN((x) => x + 1); }} style={{ ...base, display: "inline-flex", alignItems: "center", color: "#8fc7ff", textDecoration: "underline" }}>{label}</a>{n ? said("would open its page") : null}</span>;
    case "slider":
      return <span style={{ ...base, display: "inline-flex", alignItems: "center", gap: 6 }}><input type="range" data-live-standin-slider="" min={0} max={100} value={v} onChange={(e) => setV(Number(e.target.value))} style={{ width: Math.max(80, box.width), accentColor: "#ff9238" }} /><span style={{ fontVariantNumeric: "tabular-nums" }}>{v}</span></span>;
    case "stepper":
      return (
        <span data-live-standin-stepper={n} style={{ ...base, display: "inline-flex", alignItems: "center", gap: 2, border: "1px solid rgba(255,255,255,.3)", borderRadius: 6, padding: "0 2px" }}>
          <button type="button" aria-label="Less" onClick={() => setN((x) => x - 1)} style={{ width: h - 4, height: h - 4, border: 0, borderRadius: 4, background: "rgba(255,255,255,.12)", color: "#fff" }}>−</button>
          <span style={{ minWidth: 28, textAlign: "center", fontVariantNumeric: "tabular-nums" }}>{n}</span>
          <button type="button" aria-label="More" data-live-standin-more="" onClick={() => setN((x) => x + 1)} style={{ width: h - 4, height: h - 4, border: 0, borderRadius: 4, background: "rgba(255,255,255,.12)", color: "#fff" }}>+</button>
        </span>
      );
    case "tick box":
      return <label style={{ ...base, display: "inline-flex", alignItems: "center", gap: 6 }}><input type="checkbox" data-live-standin-tick="" checked={on} onChange={(e) => setOn(e.target.checked)} />{label}</label>;
    case "choice list":
      return <select data-live-standin-choice="" style={{ ...base, background: "#1d1530", border: "1px solid rgba(255,255,255,.3)", borderRadius: 6, padding: "0 6px" }} defaultValue={label}><option>{label}</option><option>Second choice</option><option>Third choice</option></select>;
    case "menu":
      return (
        <span style={{ position: "relative", display: "inline-flex" }}>
          <button type="button" aria-haspopup="menu" aria-expanded={menu} data-live-standin-menu={menu ? "open" : "shut"} onClick={() => setMenu((x) => !x)} style={{ ...base, padding: "0 10px", borderRadius: 6, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.3)" }}>{label} ▾</button>
          {menu ? (
            <span role="menu" style={{ position: "absolute", top: "100%", left: 0, marginTop: 4, display: "flex", flexDirection: "column", minWidth: 140, padding: 4, borderRadius: 8, background: "#1d1530", border: "1px solid rgba(255,255,255,.2)", zIndex: 2 }}>
              {[label, "Second item", "Third item"].map((m) => <button key={m} type="button" role="menuitem" onClick={() => setMenu(false)} style={{ textAlign: "left", padding: "4px 8px", border: 0, borderRadius: 4, background: "transparent", color: "#fff", fontSize: 12 }}>{m}</button>)}
            </span>
          ) : null}
        </span>
      );
    case "tabs":
      return (
        <span role="tablist" style={{ ...base, display: "inline-flex", gap: 2 }}>
          {[label, "Second", "Third"].map((t, i) => <button key={t} type="button" role="tab" aria-selected={tab === i} data-live-standin-tab={i} onClick={() => setTab(i)} style={{ padding: "0 10px", border: 0, borderBottom: `2px solid ${tab === i ? ink : "transparent"}`, background: "transparent", color: tab === i ? "#fff" : "#a99fc4", fontSize: 12 }}>{t}</button>)}
        </span>
      );
  }
}

/* ------------------------------------------------------------------ the card */

export function LiveControl() {
  const { open, to, saved } = useLiveControl();
  const [box, setBox] = React.useState<DOMRect | null>(null);
  React.useEffect(() => {
    if (!open) { setBox(null); return; }
    let raf = 0;
    const look = () => {
      if (!open.el.isConnected) { closeLiveControl(); return; }
      const r = open.el.getBoundingClientRect();
      setBox((b) => (b && b.left === r.left && b.top === r.top && b.width === r.width && b.height === r.height ? b : r));
      raf = requestAnimationFrame(look);
    };
    look();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") closeLiveControl(); };
    window.addEventListener("keydown", esc);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", esc); };
  }, [open]);
  if (!open || !box || typeof document === "undefined") return null;
  const trying = to && to !== open.from ? to : null;
  const below = box.bottom + 150 < window.innerHeight;
  const left = Math.max(8, Math.min(box.left, window.innerWidth - 330));
  const chip = (on: boolean): React.CSSProperties => ({ height: 22, padding: "0 8px", borderRadius: 11, fontSize: 11.5, fontWeight: 700, whiteSpace: "nowrap", color: on ? "#120814" : "#f4eef8", background: on ? ink : "rgba(255,255,255,.1)", border: `1px solid ${on ? ink : "rgba(255,255,255,.22)"}`, cursor: "pointer" });
  return createPortal(
    <div data-live-control={open.from} data-live-control-to={trying ?? ""} style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 2147482000 }}>
      {/* The real control stays where it is and works; a ring says it is the one picked. A stand-in covers it while one is tried. */}
      <div aria-hidden style={{ position: "fixed", left: box.left - 3, top: box.top - 3, width: box.width + 6, height: box.height + 6, borderRadius: 6, outline: `2px solid ${ink}`, boxShadow: `0 0 10px ${ink}88` }} />
      {trying ? (
        <div data-live-standin={trying} style={{ position: "fixed", left: box.left, top: box.top, minWidth: box.width, minHeight: box.height, display: "flex", alignItems: "center", padding: "0 4px", borderRadius: 6, background: "rgba(14,8,22,.97)", pointerEvents: "auto" }}>
          <StandIn key={trying} kind={trying} words={open.words} box={box} />
        </div>
      ) : null}
      <div data-live-control-card="" role="dialog" aria-label="Live control: try another kind"
        style={{ position: "fixed", left, top: below ? box.bottom + 10 : undefined, bottom: below ? undefined : window.innerHeight - box.top + 10, width: 320, display: "flex", flexDirection: "column", gap: 6, padding: 8, borderRadius: 10, background: "rgba(14,8,22,.95)", border: `1px solid ${ink}`, color: "#f6f1ff", fontFamily: "Inter, system-ui, sans-serif", pointerEvents: "auto", boxShadow: "0 6px 20px rgba(0,0,0,.5)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <b style={{ fontSize: 12.5, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {open.words ? `"${open.words}"` : "This control"} <span style={{ color: "#a99fc4", fontWeight: 600 }}>· a {open.from}{trying ? `, trying a ${trying}` : ", live: use it"}</span>
          </b>
          <button type="button" data-live-control-close="" aria-label="Close (Esc)" title="Close (Esc)" onClick={closeLiveControl} style={{ background: "transparent", border: 0, color: "#c9bfe0", cursor: "pointer" }}><X className="size-3.5" /></button>
        </div>
        <div role="radiogroup" aria-label="Control kind" style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {CONTROL_KINDS.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={(trying ?? open.from) === k} data-live-control-kind={k} style={chip((trying ?? open.from) === k)}
              onClick={() => useLiveControl.setState({ to: k === open.from ? null : k, saved: "" })}>{k === open.from ? `${k} (as is)` : k}</button>
          ))}
        </div>
        {open.files[0] ? <span data-live-control-file={open.files[0]} style={{ fontSize: 10.5, color: "#a99fc4", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Drawn in {open.files[0]}</span> : null}
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button type="button" data-live-control-queue="" disabled={!trying}
            onClick={() => { if (!trying) return; const said = queueSwap(open, trying); useLiveControl.setState({ saved: said }); publish({ key: "live-control", title: `Queued: make it a ${trying}`, body: said, level: "success", source: "markup" }); }}
            style={{ height: 26, padding: "0 10px", borderRadius: 6, fontSize: 11.5, fontWeight: 800, border: 0, color: "#120814", background: ink, opacity: trying ? 1 : 0.45, cursor: trying ? "pointer" : "default" }}>
            {trying ? `Queue: make it a ${trying}` : "Pick a kind to try it"}
          </button>
          {saved ? <span data-live-control-saved="" role="status" style={{ fontSize: 11, color: "#b8f5c8" }}>In the queue for the next merge</span> : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* 🎚️ MARKLIVE (tests/marklive.mjs): open a control by hand, and read the queue's words. */
if (typeof window !== "undefined") {
  (window as unknown as { __liveControl?: unknown }).__liveControl = {
    queued: () => { loadKept(); return useKept.getState().edits.map((e) => e.said ?? e.note); },
    state: () => { const s = useLiveControl.getState(); return s.open ? { from: s.open.from, words: s.open.words, to: s.to } : null; },
  };
}
