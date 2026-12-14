"use client";
/**
 * ✏ MARKPROMPT (J, 29 Nov 2026: "on markups prompt boxes should open in 3d space like how the lines do"): each mark's
 * words box sits in the scene beside its ink, and turns with the model like the ink does.
 *
 * 🖍 MARKNOTES (J, 13 Dec 2026): "give me the seend button with the prompts that are floating in the sandbox with enter",
 * "lets make the boxes look better", and the x, y, z stretch grips and the "1 ·f1" key marked for removal:
 *  - the box is the note's number in its colour, his words, Send and ×. Enter sends; Shift+Enter starts the next note;
 *  - the angle, the frame and the time still go with the note (`session.payload`), only the keys for them are gone;
 *  - it stands beside what he marked, never over it, and boxes never lie on each other (`placeBoxes`);
 *  - three looks (`BOX_LOOKS`), "line" live until he picks another.
 *
 * `spots` are the session's `wordSpots()` made relative to the box the canvas sits in.
 */
import * as React from "react";
import { Send } from "lucide-react";
import { ownWords } from "./correction";
import type { Mark3d } from "./session";
import { keepKeys } from "./ModelLines";
import { KeepInput } from "./KeepInput";
import { sendNotes } from "./sendNotes";
import { placeBoxes, type Rect } from "./placeBoxes";
import { markPictures } from "./markPictures";

export type WordSpot = ReturnType<Mark3d["wordSpots"]>[number];
const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";

export const BOX_LOOKS = ["line", "glass", "bare"] as const;
export type BoxLook = (typeof BOX_LOOKS)[number];
export const BOX_LOOK_KEY = "polio.markbox.look";
const lookNow = (): BoxLook => { try { const v = localStorage.getItem(BOX_LOOK_KEY) as BoxLook; return BOX_LOOKS.includes(v) ? v : "line"; } catch { return "line"; } };

const SHELL: Record<BoxLook, (ink: string) => React.CSSProperties> = {
  /* a slim dark line with the note's colour down its left edge */
  line: (ink) => ({ borderRadius: 6, background: "rgba(8,6,16,.86)", border: "1px solid rgba(255,255,255,.14)", borderLeft: `3px solid ${ink}` }),
  /* see-through glass, round, edged in the note's colour */
  glass: (ink) => ({ borderRadius: 14, background: "rgba(16,14,30,.42)", backdropFilter: "blur(7px)", border: `1px solid ${ink}88` }),
  /* no box: the words on the world, one line under them */
  bare: (ink) => ({ borderRadius: 0, background: "transparent", borderBottom: `2px solid ${ink}`, textShadow: "0 0 3px #000, 0 0 6px #000, 0 1px 1px #000" }),
};
const WIDE = 232, TALL = 28;

/** The panels, bars and map over the sandbox, in its own pixels: a note's box keeps off them, and off every key. */
const OVER = "[data-behaviour-pane],[data-minimap],[data-sandbox-panels],[data-model-board-foot],[data-model-board-markup],[data-play-hotbar],button,input,select,textarea";
function useOver(mark: React.RefObject<HTMLElement | null>, on: boolean): readonly Rect[] {
  const [over, setOver] = React.useState<readonly Rect[]>([]);
  React.useEffect(() => {
    if (!on) return;
    const look = () => {
      const root = mark.current?.parentElement;
      if (!root) return;
      const r = root.getBoundingClientRect(), k = r.width / (root.offsetWidth || r.width || 1) || 1;
      const next = [...root.querySelectorAll<HTMLElement>(OVER)].filter((e) => !e.closest("[data-mark-words-3d]")).map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0 && b.width * b.height < r.width * r.height * 0.6)
        .map((b) => ({ x: Math.round((b.left - r.left) / k), y: Math.round((b.top - r.top) / k), w: Math.round(b.width / k), h: Math.round(b.height / k) }));
      setOver((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
    };
    look();
    const t = window.setInterval(look, 400);
    return () => window.clearInterval(t);
  }, [mark, on]);
  return over;
}

export function MarkWords3d({ session, spots, width, height }: { session: Mark3d; spots: readonly WordSpot[]; width?: number; height?: number }) {
  React.useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const [look, setLook] = React.useState(lookNow);
  React.useEffect(() => { const f = () => setLook(lookNow()); window.addEventListener("storage", f); return () => window.removeEventListener("storage", f); }, []);
  const shown = spots.filter((s) => session.get(s.correction));
  const mark = React.useRef<HTMLSpanElement>(null);
  const over = useOver(mark, shown.length > 0);
  if (!shown.length) return null;
  const at = placeBoxes(shown, { w: width || 1e4, h: height || 1e4 }, { w: WIDE, h: TALL }, over);
  return (
    <>
      <span ref={mark} hidden />
      {shown.map((s, i) => {
        const c = session.get(s.correction)!, p = at[i]!, mp = markPictures(session, c);
        const said = session.current === c.n ? session.said : "";
        return (
          <div key={s.correction} data-mark-words-3d={s.correction} data-mark-words-away={s.away ? "1" : "0"} data-mark-words-look={look} data-mark-words-spot={[s.x0, s.y0, s.x, s.y1].map(Math.round).join()} data-markup-pass=""
            className="pointer-events-auto absolute"
            style={{ left: p.x, top: p.y, width: WIDE, opacity: s.away ? 0.6 : 1, zIndex: 2 }}
            onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-1" style={{ height: TALL, padding: "0 4px 0 6px", boxSizing: "border-box", ...SHELL[look](s.color) }}>
              {/* the note's number; pressed, it proposes a colour for the marked part (its ground then wears it) */}
              <label data-mark-words-n={c.n} data-mark-colour={c.colour ?? ""} title={c.colour ? `Note ${c.n}: colour ${c.colour} proposed. Right-click takes it off` : `Note ${c.n}: press to propose a colour for this part`}
                onContextMenu={(e) => { if (c.colour) { e.preventDefault(); e.stopPropagation(); session.setColour(c.n, undefined); } }}
                style={{ position: "relative", flex: "none", minWidth: 14, textAlign: "center", borderRadius: 4, font: `800 11px/16px ${mono}`, color: c.colour ? "#fff" : s.color, background: c.colour, textShadow: c.colour ? "0 0 2px #000, 0 0 3px #000" : undefined, cursor: "pointer" }}>
                {c.n}<input type="color" aria-label={`Colour for the part in note ${c.n}`} value={c.colour ?? "#ffffff"} onChange={(e) => session.setColour(c.n, e.target.value)} {...keepKeys} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer" }} />
              </label>
              <KeepInput who={c.n} read={() => ownWords(c)} take={(w) => session.setWords(c.n, w)} data-mark-words-input={s.correction} aria-label={`What to change at note ${c.n}`} placeholder="what to change here" maxLength={500}
                title="Enter sends your notes. Shift+Enter starts the next note"
                onFocus={() => session.current !== c.n && session.select(c.n)}
                {...keepKeys} {...mp.field}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Escape") { e.currentTarget.blur(); return; }
                  if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  if (!e.shiftKey) { void sendNotes(session); return; }
                  session.nextNote();
                  document.querySelector<HTMLInputElement>("[data-mark3d-box]")?.focus();
                }}
                style={{ flex: "1 1 auto", minWidth: 0, height: 22, padding: "0 2px", border: 0, background: "transparent", color: "#fff", caretColor: s.color, font: `12px ${mono}`, outline: "none", textShadow: "inherit" }} />
              <button type="button" data-mark-words-send={c.n} disabled={session.busy} aria-label={session.corrections.length > 1 ? `Send your ${session.corrections.length} notes` : "Send this note"} title={session.corrections.length > 1 ? `Send your ${session.corrections.length} notes (Enter)` : "Send this note (Enter)"}
                onClick={(e) => { e.stopPropagation(); void sendNotes(session); }}
                style={{ flex: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", width: 22, height: 20, padding: 0, borderRadius: 5, border: 0, color: "#120814", background: "#ffd23f", cursor: "pointer", opacity: session.busy ? 0.5 : 1 }}><Send size={12} /></button>
              {/* 🧱 SANDFIX2 (J, 7 Dec: "i need delete buttons here"): take this mark away, its ink and its words with it. */}
              <button type="button" data-mark-words-delete={c.n} aria-label={`Delete note ${c.n}`} title={`Delete note ${c.n}`}
                onClick={(e) => { e.stopPropagation(); session.remove(c.n); }}
                style={{ flex: "none", width: 16, height: 20, padding: 0, fontSize: 13, lineHeight: "18px", fontWeight: 800, color: "#ff8a9d", background: "transparent", border: 0, cursor: "pointer" }}>×</button>
            </div>
            {mp.row}
            {said ? <span data-mark-words-said="" role="status" style={{ display: "block", marginTop: 2, padding: "2px 6px", borderRadius: 5, background: "rgba(8,6,16,.86)", color: "#fff", font: "11px/1.35 Inter, system-ui, sans-serif" }}>{said}</span> : null}
          </div>
        );
      })}
    </>
  );
}

/** Mark up is shut and notes wait: they are kept, not sent; Send and the way back are here, where the Mark up bar was (the hotbar stands over it). */
export function NotesWaiting({ session, onOpen }: { session: Mark3d; onOpen: () => void }) {
  React.useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const n = session.corrections.length;
  const self = React.useRef<HTMLDivElement>(null);
  const [up, setUp] = React.useState(60);
  React.useEffect(() => {
    const foot = self.current?.parentElement?.querySelector<HTMLElement>("[data-model-board-foot]");
    if (!foot) return;
    const fit = () => setUp(8 + foot.offsetHeight + 4);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(foot);
    return () => ro.disconnect();
  }, [n > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!n) return null;
  const key: React.CSSProperties = { height: 22, padding: "0 9px", borderRadius: 6, fontWeight: 800, fontSize: 11.5 };
  return (
    <div ref={self} data-model-notes-waiting={n} data-markup-pass="" role="status" className="pointer-events-auto absolute flex items-center gap-2"
      style={{ left: "50%", transform: "translateX(-50%)", bottom: up, zIndex: 4, whiteSpace: "nowrap", padding: "4px 6px 4px 10px", borderRadius: 8, background: "rgba(8,6,16,.86)", border: "1px solid #ffd23f88", color: "#fff", font: "600 12px/1.3 Inter, system-ui, sans-serif", maxWidth: 420 }}
      onPointerDown={(e) => e.stopPropagation()}>
      <span>{session.said && !/^Sent/.test(session.said) ? session.said : `${n === 1 ? "1 note" : `${n} notes`} kept, not sent`}</span>
      <button type="button" data-model-notes-send={n} disabled={session.busy} onClick={() => void sendNotes(session)} style={{ ...key, color: "#120814", background: "#ffd23f", border: 0, opacity: session.busy ? 0.5 : 1 }}>Send</button>
      <button type="button" data-model-notes-open="" onClick={onOpen} style={{ ...key, color: "#fff", background: "transparent", border: "1px solid rgba(255,255,255,.25)" }}>Open</button>
    </div>
  );
}
