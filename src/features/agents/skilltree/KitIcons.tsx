"use client";
/**
 * 🧿 PANEICONS (J, 7 Dec 2026: "I want each individual chat to have icons of each of its kit type and when its clicked
 * it should open where the status lines are opened"; "just make sure the kit icons are in the chat status line next
 * to the folder"; "the kit and the icon which on hover should expand its sentence").
 *
 *  - `KitIcons`: one icon per kit the chat was given, beside the folder on its status line. Hover opens the kit's
 *    sentence (in the Builder's own dark look, never a white box).
 *  - A press opens the chat's kit map INSIDE its pane, right under the status line (where the status lines open):
 *    every chat's rules, then its kit, then its add-ons, each with what it does. A second press, its X or Esc shuts it.
 *
 * The map is drawn into a small box put just after the pane's info line (`[data-info-line]`), so it opens in place
 * without changing the pane's own code.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { create } from "zustand";
import { CORE, kitById, kitsOf, useKits, type Kit, type KitId } from "./kits";
import { KitIcon } from "./KitIcon";
import { openKitPage } from "./store";

const INK = "#f6f1ff", DIM = "#a9b6c8";
const SANS = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";

/** Which pane's kit map is open (one at a time), and the kit pressed in it. Keyed by the icon row's own id. */
export const usePaneKits = create<{ at: string | null; kit: KitId | null }>(() => ({ at: null, kit: null }));
export const flipPaneKits = (at: string, kit: KitId) => usePaneKits.setState((s) => (s.at === at && s.kit === kit ? { at: null, kit: null } : { at, kit }));
export const shutPaneKits = () => usePaneKits.setState({ at: null, kit: null });

/** The kit's sentence: what it does for a chat, else what it carries. */
export const sentenceOf = (k: Kit): string => (k.does ?? k.carries ?? "").trim();

/** A chat's kits, base kit first; a coordinator with none wears the coordinator kit. */
export function kitIdsOf(chat: { kit?: string | null; kind?: string }): KitId[] {
  const ids = kitsOf(chat.kit ?? undefined);
  if (!ids.length && chat.kind === "coordinator" && kitById("coordinator")) ids.push("coordinator");
  return ids;
}

/** The hover card: the kit's name and its whole sentence, in the pane's own dark look. */
function Hover({ k, at }: { k: Kit; at: { x: number; y: number } }) {
  return createPortal(
    <div data-kit-icons-hover={k.id} role="tooltip" className="pointer-events-none fixed z-[90]"
      style={{ left: at.x, top: at.y, maxWidth: 260, background: "rgba(8,10,18,.96)", border: `1px solid ${k.colour}88`, borderRadius: 6, padding: "4px 8px", font: `500 11px/1.35 ${SANS}`, color: INK, boxShadow: `0 0 10px ${k.colour}33` }}>
      <b style={{ color: k.colour, fontWeight: 800 }}>{k.name}</b>
      {sentenceOf(k) ? <div style={{ color: DIM }}>{sentenceOf(k)}</div> : null}
    </div>,
    document.body,
  );
}

export function KitIcons({ chat, size = 12 }: { chat: { kit?: string | null; kind?: string }; size?: number }) {
  useKits((st) => st.kits);
  const me = React.useId();
  const row = React.useRef<HTMLSpanElement>(null);
  const [hover, setHover] = React.useState<{ id: KitId; x: number; y: number } | null>(null);
  const at = usePaneKits((s) => s.at), pressed = usePaneKits((s) => s.kit);
  const open = at === me;
  const ids = kitIdsOf(chat);
  if (!ids.length) return null;
  const hk = hover ? kitById(hover.id) : undefined;
  return (
    <span ref={row} data-kit-icons={ids.join(" ")} role="group" aria-label={`Kits: ${ids.map((i) => kitById(i)?.name ?? i).join(", ")}`} className="inline-flex shrink-0 items-center" style={{ gap: 3 }}>
      {ids.map((id) => {
        const k = kitById(id)!;
        const words = `${k.name}${sentenceOf(k) ? `: ${sentenceOf(k)}` : ""}. Press to open its kit map in this pane.`;
        return (
          <button key={id} type="button" data-kit-icon-key={id} aria-pressed={open && pressed === id} aria-label={words}
            onClick={(e) => { e.stopPropagation(); setHover(null); flipPaneKits(me, id); }}
            onMouseEnter={(e) => { const r = e.currentTarget.getBoundingClientRect(); setHover({ id, x: r.left, y: r.bottom + 4 }); }} onMouseLeave={() => setHover(null)}
            onFocus={(e) => { const r = e.currentTarget.getBoundingClientRect(); setHover({ id, x: r.left, y: r.bottom + 4 }); }} onBlur={() => setHover(null)}
            className="inline-grid shrink-0 place-items-center" style={{ width: size + 4, height: size + 4, padding: 0, border: 0, borderRadius: 4, background: open && pressed === id ? `${k.colour}33` : "transparent", cursor: "pointer" }}>
            <KitIcon id={id} size={size} />
          </button>
        );
      })}
      {hk && hover ? <Hover k={hk} at={hover} /> : null}
      {open ? <PaneKitMap anchor={row} ids={ids} lit={pressed} /> : null}
    </span>
  );
}

/** A box right after the pane's info line, made while the map is open and taken away when it shuts. */
function useHost(anchor: React.RefObject<HTMLElement | null>): HTMLElement | null {
  const [host, setHost] = React.useState<HTMLElement | null>(null);
  React.useLayoutEffect(() => {
    const line = anchor.current?.closest("[data-info-line]") ?? anchor.current?.parentElement;
    if (!line?.parentElement) return;
    const box = document.createElement("div");
    box.setAttribute("data-pane-kits-host", "");
    line.after(box);
    setHost(box);
    return () => { box.remove(); setHost(null); };
  }, [anchor]);
  return host;
}

/** The chat's kit map: every chat's rules, then its kit, then each add-on, joined by a line; the pressed kit lit. */
function PaneKitMap({ anchor, ids, lit }: { anchor: React.RefObject<HTMLElement | null>; ids: KitId[]; lit: KitId | null }) {
  const host = useHost(anchor);
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") shutPaneKits(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  if (!host) return null;
  const chain: Kit[] = [CORE, ...ids.map((i) => kitById(i)).filter((k): k is Kit => !!k)];
  return createPortal(
    <div data-pane-kits={ids.join(" ")} role="region" aria-label="This chat's kit map" onClick={(e) => e.stopPropagation()}
      style={{ position: "relative", margin: "2px 0 4px", padding: "6px 8px 6px 8px", borderRadius: 8, background: "rgba(6,4,14,.72)", border: "1px solid rgba(255,255,255,.14)", font: `500 11px/1.35 ${SANS}`, color: INK }}>
      <div className="flex items-center" style={{ gap: 6, marginBottom: 4 }}>
        <b style={{ font: `800 10.5px/1 ${SANS}`, letterSpacing: ".04em", color: DIM }}>KIT MAP</b>
        <button type="button" data-pane-kits-all="" onClick={() => openKitPage(lit ?? ids[0]!)} title="Open every kit on the Kits page"
          style={{ marginLeft: "auto", border: 0, background: "transparent", color: DIM, font: `700 10.5px/1 ${SANS}`, cursor: "pointer", textDecoration: "underline" }}>All kits</button>
        <button type="button" data-pane-kits-close="" aria-label="Close the kit map" title="Close (Esc)" onClick={shutPaneKits}
          className="grid place-items-center" style={{ width: 18, height: 18, border: 0, borderRadius: 4, background: "transparent", color: INK, cursor: "pointer" }}><X style={{ width: 13, height: 13 }} /></button>
      </div>
      <ol className="m-0 list-none p-0" style={{ display: "grid", gap: 0 }}>
        {chain.map((k, n) => {
          const on = lit === k.id;
          return (
            <li key={k.id} data-pane-kit={k.id} data-lit={on ? "1" : "0"} className="flex items-start" style={{ gap: 7, paddingLeft: Math.min(n, 2) * 14, position: "relative" }}>
              <span className="flex shrink-0 flex-col items-center" style={{ width: 22 }}>
                {k.id === "core" ? <span aria-hidden style={{ width: 12, height: 12, margin: 4, borderRadius: "50%", background: DIM }} /> : <KitIcon id={k.id} size={13} ring={on} />}
                {n < chain.length - 1 ? <span aria-hidden style={{ width: 1, flex: 1, minHeight: 6, background: "rgba(246,241,255,.28)" }} /> : null}
              </span>
              <span className="min-w-0" style={{ padding: "2px 0 5px" }}>
                <b style={{ color: k.id === "core" ? INK : k.colour, fontWeight: 800 }}>{k.name}</b>
                {k.extends?.length ? <span style={{ color: DIM }}> · add-on</span> : null}
                {sentenceOf(k) ? <span className="block" style={{ color: on ? INK : DIM }}>{sentenceOf(k)}</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </div>,
    host,
  );
}
