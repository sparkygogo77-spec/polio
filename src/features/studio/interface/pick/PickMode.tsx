"use client";
/**
 * PICK A PART OF THE BUILDER ONTO A BOARD (🧬 DISSECT, J 18 Nov 2026: "i
 * should not only be able to select what part of the ui instantly goes in").
 *
 * A press in the top bar (or the command "Pick a part onto a board") turns
 * pick mode on. Moving over the Builder outlines the part under the pointer
 * with its name and the code file that draws it; ↑ takes the next bigger part
 * around it (all the way out to a whole column or panel), ↓ goes back in;
 * a click or Enter takes it, Esc stops. The part, cut into its own named
 * parts, lands on the open Interface build's board (`dissect.ts`).
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Crosshair } from "lucide-react";
import { create } from "zustand";
import { publish } from "@/core/toasts/store";
import { Button } from "@/core/ui/button";
import { Tooltip } from "@/core/ui/tooltip";
import { useBuilds } from "@/features/builds/store";
import { useStudio } from "@/features/studio/board/store";
import { FocusBar } from "../focus/FocusBar";
import { ScreenList } from "./ScreenList";
import { PartWords } from "./PartWords";
import { LiveControl } from "@/features/markup/LiveControl";
import { partChip, type Verdict } from "./toPrompt";
import { openChip } from "@/features/studio/pastepic/store";
import { codeOf, landPending, loadHooks, movesText, nameOf, partAt, takePart, type CodeTie } from "./dissect";

export const usePick = create<{ on: boolean; busy: boolean; set: (on: boolean) => void }>()((set) => ({
  on: false,
  busy: false,
  set: (on) => set({ on }),
}));

/**
 * ✏️ MARKSNAP: the docked C-Panel itself, when the pick is the panel, one of its columns or a chat's pane (anything that
 * holds a chat pane); a button or a line inside it is still a part like any other. Never the floating twin.
 */
export function livePanelPick(el: Element): Element | null {
  const panel = el.closest("[data-agents-docked]");
  if (!panel || el.closest("[data-agents-twin], [data-float-panel]")) return null;
  const big = el === panel || el.matches("[data-manager-column], [data-manager-column-body]") || !!el.querySelector("[data-manager-column], [data-pane-asks], [data-qbox]");
  return big ? panel : null;
}

/** Pick mode on or off, from a command or a key. */
export const togglePick = () => usePick.getState().set(!usePick.getState().on);

/** "Reformat": what J moved, resized or renamed among the picked parts, copied as words for a chat. */
export async function copyMoves(): Promise<string> {
  const text = movesText(useStudio.getState().nodes);
  if (!text) {
    publish({ key: "dissect", title: "Nothing moved yet", body: "Drag, resize or rename a picked part on the board, then copy what moved.", level: "info", source: "dissect" });
    return "";
  }
  try { await navigator.clipboard.writeText(text); } catch { /* shown below */ }
  const n = text.split("\n").length - 1;
  publish({ key: "dissect", title: "What moved is copied", body: `${n} change${n === 1 ? "" : "s"}, each with its code file: paste it to a chat or into Mark up's note.`, level: "success", source: "dissect" });
  return text;
}

interface Seen { el: Element; name: string; code: CodeTie; box: DOMRect }

type MenuAct = "chip" | "remove" | "edit" | "board" | "stop";
const ACTS: [MenuAct, string, string][] = [
  ["chip", "⌖ Into the prompt", "Its picture as a chip; picking goes on (Shift+click)"],
  ["remove", "✕ Remove it", "Into the prompt, asking for it to be taken out of the Builder"],
  ["edit", "✥ Move or draw on it", "Opens its picture over the workspace, its parts there to move"],
  ["board", "▦ Onto a board", "Cut into its parts on an Interface board"],
  ["stop", "Stop picking", "Esc"],
];
/** 🎯 The right press's list while picking: what to do with the outlined part. */
function PickMenu({ at, name, run }: { at: { x: number; y: number }; name: string; run: (what: MenuAct) => void }) {
  return (
    <div data-dissect-ui="" data-pick-menu="" role="menu" aria-label={name} className="fixed flex flex-col" style={{ zIndex: 2147483001, left: Math.min(at.x, window.innerWidth - 190), top: Math.min(at.y, window.innerHeight - 150), width: 180, padding: 4, borderRadius: 8, background: "#1d1530", border: "1px solid #7c5cff", boxShadow: "0 10px 30px rgba(0,0,0,.6)" }}>
      {ACTS.map(([id, label, title]) => (
        <button key={id} type="button" role="menuitem" data-pick-act={id} title={title} onClick={() => run(id)} className="rounded px-2 py-1 text-left text-[12px] font-semibold text-white hover:bg-white/15" style={{ cursor: "pointer" }}>{label}</button>
      ))}
    </div>
  );
}

function Outline({ seen, depth, added }: { seen: Seen; depth: number; added: number }) {
  const b = seen.box;
  const f = seen.code.files[0];
  const where = f ? `${f.file}${f.line ? `:${f.line}` : ""}` : "no known code file";
  const below = b.top < 40;
  return (
    <div data-dissect-ui="" aria-hidden className="pointer-events-none fixed inset-0 z-[2147483000]">
      <div data-dissect-outline="" className="absolute rounded-[3px]" style={{ left: b.left, top: b.top, width: b.width, height: b.height, outline: "2px solid #7c5cff", background: "rgba(124,92,255,0.10)", boxShadow: "0 0 0 1px rgba(255,255,255,0.6) inset" }} />
      <div data-dissect-tag="" className="absolute max-w-[min(560px,90vw)] truncate rounded-md px-2 py-1 text-[11px] leading-tight text-white shadow-lg"
        style={{ left: Math.max(4, Math.min(b.left, window.innerWidth - 300)), top: below ? b.bottom + 6 : b.top - 30, background: "#1d1530" }}>
        {/* 🪟 FLOAT: a part of a board of its own (the coordinator panel's floating twin) says which board it is on. */}
        {seen.el.closest("[data-own-board]") ? <span data-dissect-board={seen.el.closest("[data-own-board]")!.getAttribute("data-own-board") ?? ""} className="mr-1.5 rounded px-1 opacity-90" style={{ background: "#3b2c6b" }}>floating panel</span> : null}
        <b data-dissect-name="">{seen.name}</b>
        <span className="ml-2 opacity-80" data-dissect-code={f ? where : ""} data-sure={seen.code.sure}>{where}{f && seen.code.sure !== "MEASURED" ? " (around it)" : ""}</span>
        <span className="ml-2 opacity-60">{depth ? `${depth} out · ` : ""}↑ bigger · ↓ smaller · {added ? `${added} in the prompt · click adds the last · Shift+click adds more` : "click takes it · Shift+click into the prompt"} · right click for more · Esc stops</span>
      </div>
    </div>
  );
}

/**
 * The press that takes a part is the pick's alone (🔎 BOARDCHECK, 22 Nov: taking a part turns pick mode off on
 * pointerdown, so the release and the click of the same press reached the part underneath; picking a chat's icon
 * also opened that chat in the desktop app). Its pointerup, mouseup and click are kept from the page until the
 * click has passed, or a moment after the release when no click follows.
 */
function swallowRestOfPress() {
  const types = ["pointerup", "mouseup", "click", "dblclick", "contextmenu"] as const;
  let t = 0;
  const stop = () => { window.clearTimeout(t); for (const k of types) window.removeEventListener(k, eat, true); };
  function eat(e: Event) {
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    if (e.type === "click") stop();
    else if (e.type === "mouseup") { window.clearTimeout(t); t = window.setTimeout(stop, 80); }
  }
  for (const k of types) window.addEventListener(k, eat, true);
  /* A press never released over the window (dragged out of it) must not eat a later click. */
  t = window.setTimeout(stop, 15_000);
}

function PickLayer() {
  const [seen, setSeen] = React.useState<Seen | null>(null);
  const trail = React.useRef<Element[]>([]);
  const point = React.useRef<Element | null>(null);
  const off = React.useCallback(() => usePick.getState().set(false), []);
  /* 🎯 CROSSCHIP: how many parts this pick has put in the prompt, and the right press's list. */
  const [added, setAdded] = React.useState(0);
  const count = React.useRef(0);
  const [menu, setMenu] = React.useState<{ x: number; y: number } | null>(null);
  const menuRef = React.useRef(menu); menuRef.current = menu;
  const act = React.useRef<(what: MenuAct) => void>(() => {});

  React.useEffect(() => {
    let alive = true;
    let idx: Awaited<ReturnType<typeof loadHooks>> | null = null;
    /* The code index can arrive after the hand has stopped (live, J 18 Nov: nothing outlined until the next move):
       when it does, outline what is under the pointer now. */
    void loadHooks().then((i) => { idx = i; if (alive && lastXY) aim(lastXY[0], lastXY[1]); });
    const show = (el: Element | null) => {
      if (!el || !idx) { setSeen(null); return; }
      setSeen({ el, name: nameOf(el, idx.noise), code: codeOf(el, idx), box: el.getBoundingClientRect() });
    };
    const current = () => trail.current[trail.current.length - 1] ?? null;
    /* 📝 NOTES4 (J, 11 Dec 07:57: "shift enter should add the exact thing i select to the prompt as a chip for the
       interface"): Shift+Enter or Shift+click puts the outlined part in the prompt line as a chip.
       🎯 CROSSCHIP (J, 11 Dec 19:16: "shift clicking when crosshair importing shouldnt close the feature it should let me
       add multiple things to the prompt line for every shift click and a regular click sends the final one"): picking goes
       on after each; once one is in, a plain click puts the last one in and stops. */
    const chip = async (last = false, verdict?: Verdict) => {
      const el = current();
      if (!el) return null;
      if (last) { setSeen(null); off(); }
      const got = await partChip(el, verdict);
      if (!got) return null;
      count.current++;
      if (alive) setAdded(count.current);
      return got;
    };
    act.current = (what) => {
      setMenu(null);
      if (what === "stop") { off(); return; }
      if (what === "board") { void take(); return; }
      if (what === "edit") { void chip(true).then(async (c) => { if (c && (await c.ready)) await openChip(c.token); }); return; }
      void chip(false, what === "remove" ? "remove" : undefined);
    };
    const take = async () => {
      const el = current();
      if (!el || usePick.getState().busy) return;
      /* 📝 NOTES4 (J, 11 Dec 07:57: "remove this bo xthat comes up ill never use it"): a control is taken like any
         part; MARKLIVE's swap card ("a slider, live: use it") no longer opens. */
      /* ✏️ MARKSNAP (J, 8 Dec 02:18: "how this imported coordinator chat looks … one is also inaccurate"): a copy of the
         C-Panel's parts never reads like the panel. Picking the panel, one of its columns or a chat's pane floats the
         live panel there instead (🪟 FLOAT's twin: the same chats and presses, drawn by the same code), at that place and size. */
      const whole = livePanelPick(el);
      if (whole) {
        setSeen(null);
        off();
        const r = whole.getBoundingClientRect();
        const box = { x: Math.round(r.left + 24), y: Math.round(r.top + 24), w: Math.max(300, Math.round(r.width)), h: Math.max(260, Math.round(r.height)) };
        /* Loaded on use: the panel's file is large and imports half the Builder (this file is in its import chain). */
        void import("@/features/agents/FloatPanel").then((f) => { f.setFloat(true); f.useFloat.setState({ box }); });
        publish({ key: "dissect", title: "The coordinator panel floats, live", body: "Not a copy: the real panel, the same chats and presses. Drag its head to move it, its corner to size it; × puts it away.", level: "success", source: "dissect" });
        return;
      }
      usePick.setState({ busy: true });
      setSeen(null);
      off();
      try {
        const r = await takePart(el);
        if (!alive && !r.ids.length) return;
        publish({ key: "dissect", title: `${r.name} is on the board`, body: `${r.sections} named part${r.sections === 1 ? "" : "s"}, each tied to its code. Move, rename and mark them up there.`, level: "success", source: "dissect" });
      } catch (e) {
        publish({ key: "dissect", title: "That part could not be taken", body: e instanceof Error ? e.message : String(e), level: "error", source: "dissect" });
      } finally {
        usePick.setState({ busy: false });
      }
    };
    function aim(x: number, y: number) {
      if (!idx || menuRef.current) return;
      const under = document.elementFromPoint(x, y);
      if (under === point.current) return;
      point.current = under;
      const part = partAt(under, idx);
      trail.current = part ? [part] : [];
      show(part);
    }
    const move = (e: PointerEvent) => aim(e.clientX, e.clientY);
    const ours = (t: EventTarget | null) => t instanceof Element && !!t.closest("[data-dissect-ui], [data-dissect-press]");
    const press = (e: PointerEvent | MouseEvent) => {
      if (ours(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      /* 🎯 (J, 19:16: "right click gives me settings to delete options or move buttons maybe like markup does") */
      if (e.type === "contextmenu") { if (!trail.current.length) aim(e.clientX, e.clientY); if (current()) setMenu({ x: e.clientX, y: e.clientY }); return; }
      if (e.type === "pointerdown" && (e as PointerEvent).button === 0) {
        if (menuRef.current) { setMenu(null); return; }
        /* A press with nothing outlined yet takes what is under it. */
        if (!trail.current.length) aim(e.clientX, e.clientY);
        if (e.shiftKey) { void chip(); return; }
        swallowRestOfPress();
        if (count.current) void chip(true); else void take();
      }
    };
    const key = (e: KeyboardEvent) => {
      if (!idx) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (menuRef.current) setMenu(null); else off(); return; }
      if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (e.shiftKey) void chip(); else if (count.current) void chip(true); else void take(); return; }
      if (e.key === "ArrowUp") {
        e.preventDefault(); e.stopPropagation();
        const el = current();
        const up = el?.parentElement ? partAt(el.parentElement, idx) : null;
        if (up) { trail.current.push(up); show(up); }
      }
      if (e.key === "ArrowDown") {
        e.preventDefault(); e.stopPropagation();
        if (trail.current.length > 1) trail.current.pop();
        show(current());
      }
    };
    const redraw = () => show(current());
    window.addEventListener("pointermove", move, true);
    for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "dblclick", "contextmenu"] as const) window.addEventListener(t, press, true);
    window.addEventListener("keydown", key, true);
    window.addEventListener("scroll", redraw, true);
    window.addEventListener("resize", redraw);
    document.documentElement.style.cursor = "crosshair";
    return () => {
      alive = false;
      window.removeEventListener("pointermove", move, true);
      for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "dblclick", "contextmenu"] as const) window.removeEventListener(t, press, true);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("scroll", redraw, true);
      window.removeEventListener("resize", redraw);
      document.documentElement.style.cursor = "";
    };
  }, [off]);

  return seen ? createPortal(<><Outline seen={seen} depth={trail.current.length - 1} added={added} />{menu ? <PickMenu at={menu} name={seen.name} run={(w) => act.current(w)} /> : null}</>, document.body) : null;
}

/** The top bar's press, the layer while picking, and a pick that waited for its build to open. */
/* Where the pointer is, kept from before pick mode starts, so the first outline needs no move. */
let lastXY: [number, number] | null = null;
if (typeof window !== "undefined") window.addEventListener("pointermove", (e) => { lastXY = [e.clientX, e.clientY]; }, { passive: true, capture: true });

export function PickPress() {
  const on = usePick((s) => s.on);
  const busy = usePick((s) => s.busy);
  const activeId = useBuilds((s) => s.activeId);
  /* The code index read once the page has settled, so it is here before the first pick. */
  React.useEffect(() => { const t = window.setTimeout(() => void loadHooks(), 2500); return () => window.clearTimeout(t); }, []);
  React.useEffect(() => {
    /* After a build switch or the page change to /builder, the board needs a moment to have the new document. */
    let t = 0;
    const land = () => {
      t = window.setTimeout(() => {
        const ids = landPending();
        if (ids.length) publish({ key: "dissect", title: "Your picked part is on the board", body: "Each of its parts is named and tied to its code.", level: "success", source: "dissect" });
      }, 400);
    };
    /* Only onto the document as read: a pick laid before the board has read it would be written over. */
    const stop = useStudio.persist.hasHydrated() ? (land(), () => {}) : useStudio.persist.onFinishHydration(land);
    return () => { stop(); window.clearTimeout(t); };
  }, [activeId]);
  return (
    <>
      <Tooltip content={on ? "Stop picking (Esc)" : "Pick a part of the Builder onto a board"}>
        <Button variant={on ? "default" : "ghost"} size="icon" data-dissect-press="" data-on={on ? "1" : "0"} aria-pressed={on} disabled={busy}
          aria-label={on ? "Stop picking" : "Pick a part onto a board"} onClick={togglePick}>
          <Crosshair />
        </Button>
      </Tooltip>
      {on ? <PickLayer /> : null}
      <ScreenList />
      <FocusBar />
      {/* 🖍️ PICKMARK 2: a picked piece's parts are real (moved, deleted, worded, coloured), and a double-click changes a part's words. */}
      <PartWords />
      {/* 🎚️ MARKLIVE: a control taken with the crosshair, live, with the kinds to swap it for. */}
      <LiveControl />
    </>
  );
}
