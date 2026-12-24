"use client";
/**
 * 📝 NOTELINE: what a status line shows at its end (words and why: `stepChanges.ts`): the green and red line counts of a
 * change, a small page for a document, the pictures the chat looked at. Hover opens the change or the picture big.
 * `ShineCss`: the light that passes over a working chat's pane (its words lost theirs: 📝 NOTEANSWER, J 12 Dec) (J: "while fonts are working, give them a shine
 * over them periodically to show that its active, along with the status panes").
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { HELPER_ORIGIN } from "../context";
import { pollHelper } from "../since";
import { useLive } from "../feed";
import { useLiveWork, watchLive } from "../livework/live";
import { BigPicture } from "./LinePicture";
import { roomNow } from "@/features/studio/pastepic/room";
import { openPastePic } from "@/features/studio/pastepic/store";
import { openDoc } from "../coordpanel/files/DocOver";
import { useDocFace } from "@/features/docs/LookBar";
import { docId, readWhole, useDocs } from "@/features/docs/store";
import { cardSpot, cardTop, type CardSpot } from "@/features/docs/rules";
import { isDoc, readLooks, type Look, type StepChange } from "./stepChanges";

const GREEN = "#4ee08a", RED = "#ff6b6b", MONO = "ui-monospace, Menlo, Consolas, monospace";
const asking = () => document.visibilityState !== "hidden" && useLive.getState().helper.state !== "off";

/* ------------------------------------------------------------ the two reads, one timer each for the whole page */
const useLooks = create<{ chats: Record<string, Look[]>; pics: Record<string, string> }>(() => ({ chats: {}, pics: {} }));
const LOOKS_MS = 6000, OLD_HELPER_MS = 300_000;
let users = 0, halt: (() => void) | null = null;
/** False when the Helper has no such answer (an older one refuses the path): the next asks come further and further apart. */
async function askLooks(signal: AbortSignal): Promise<boolean> {
  if (!asking()) return true;
  const r = await fetch(`${HELPER_ORIGIN}/lanes/looks`, { cache: "no-store", signal });
  if (!r.ok) return false;
  useLooks.setState({ chats: readLooks(await r.json()) });
  return true;
}
/** This chat's changes and the pictures it looked at, read while a feed is on screen. */
export function useSteps(chat: string | null): { events: StepChange[]; looks: Look[] } {
  React.useEffect(() => {
    const stop = watchLive(HELPER_ORIGIN, asking);
    users += 1;
    if (users === 1) halt = pollHelper(askLooks, { every: LOOKS_MS, max: OLD_HELPER_MS });
    return () => { stop(); users -= 1; if (users === 0) { halt?.(); halt = null; } };
  }, []);
  /* The list is read anew every 2 s: the feed draws again only when this chat changed something. */
  const sign = useLiveWork((s) => s.events.filter((e) => e.chat === chat).map((e) => e.at).join());
  const events = React.useMemo(() => useLiveWork.getState().events.filter((e) => e.chat === chat), [sign, chat]); // eslint-disable-line react-hooks/exhaustive-deps
  const looks = useLooks((s) => (chat ? s.chats[chat] : undefined));
  return { events, looks: looks ?? NONE };
}
const NONE: Look[] = [];

/* ------------------------------------------------------------ the change */
/** 📄 DOCOPEN (J, 12 Dec: "make it open form higher so i can see more and make it wider so i can read more too"). */
const spotBy = (el: HTMLElement): CardSpot => cardSpot(el.getBoundingClientRect(), roomNow());
/** A document's key or card, pressed, opens it in the workspace's document editor; the chat pane stays. */
export const docPress = (change: StepChange | null) => (change && isDoc(change.file) ? () => openDoc({ file: change.file, folder: change.folder ?? "" }, change.add) : undefined);
/**
 * 📝 NOTEANSWER (J, 12 Dec: "moving off the coordinator should allow me to scroll into the pane that hovers"; "i should be
 * able to click the key of the document in the chat pane that made the change here, it should ignore the chat pane expand
 * click box"): the card waits a moment, so the pointer can go from the key into it and scroll; a press on the key keeps it
 * open (press again, Esc or anywhere else shuts it) and never reaches the pane.
 */
const LEAVE_MS = 700;
export function useReachCard(press?: () => void) {
  const [at, setAt] = React.useState<CardSpot | null>(null);
  const [held, setHeld] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const stay = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  const shut = React.useCallback(() => { stay(); setAt(null); setHeld(false); }, []);
  const leave = () => { stay(); if (!held) timer.current = setTimeout(shut, LEAVE_MS); };
  React.useEffect(() => stay, []);
  React.useEffect(() => {
    if (!held) return;
    const off = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.("[data-step-card],[data-reach-key]")) shut(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); shut(); } };
    window.addEventListener("pointerdown", off, true);
    window.addEventListener("keydown", esc, true);
    return () => { window.removeEventListener("pointerdown", off, true); window.removeEventListener("keydown", esc, true); };
  }, [held, shut]);
  const open = (el: HTMLElement) => { stay(); if (!held) setAt(spotBy(el)); };
  const flip = (el: HTMLElement) => { if (press) { shut(); press(); } else if (held) shut(); else { stay(); setAt(spotBy(el)); setHeld(true); } };
  return {
    at, held,
    keys: {
      "data-reach-key": held ? "held" : "", role: "button", tabIndex: 0, "aria-expanded": !!at,
      onMouseEnter: (e: React.MouseEvent<HTMLElement>) => open(e.currentTarget), onMouseLeave: leave,
      onClick: (e: React.MouseEvent<HTMLElement>) => { e.preventDefault(); e.stopPropagation(); flip(e.currentTarget); },
      onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); e.stopPropagation(); flip(e.currentTarget); },
    },
    card: { onMouseEnter: stay, onMouseLeave: leave, onClick: (e: React.MouseEvent) => { e.stopPropagation(); /* words picked out to copy are no press */ if (press && !window.getSelection()?.toString()) { shut(); press(); } }, onWheel: (e: React.WheelEvent) => e.stopPropagation() },
  };
}
type Reach = ReturnType<typeof useReachCard>["card"];
export function ChangeCard({ change, at, reach }: { change: StepChange; at: CardSpot; reach: Reach }) {
  const me = React.useRef<HTMLDivElement>(null);
  const [top, setTop] = React.useState(at.roof);
  const doc = isDoc(change.file), face = useDocFace();
  const ref = { file: change.file, folder: change.folder ?? "" };
  const whole = useDocs((s) => (doc ? s.whole[docId(ref)] : undefined));
  React.useEffect(() => { if (doc) void readWhole({ file: change.file, folder: change.folder ?? "" }); }, [doc, change.file, change.folder]);
  React.useLayoutEffect(() => { setTop(cardTop(at, me.current?.offsetHeight ?? 0, window.innerHeight)); }, [at, whole, change.add]);
  const rows = whole !== undefined ? whole.split("\n") : change.add ? change.add.split("\n") : [];
  const more = whole !== undefined ? 0 : change.lines - rows.length;
  return createPortal(
    <div ref={me} data-step-card={change.file} {...reach} title={doc ? "Press to open it in your document editor" : undefined} style={{ position: "fixed", left: at.left, top, zIndex: 2600, width: at.width, maxHeight: `calc(100vh - ${at.roof + 8}px)`, cursor: doc ? "pointer" : undefined, display: "flex", flexDirection: "column", borderRadius: 10, overflow: "hidden", border: "1px solid rgba(160,170,200,.45)", background: doc ? face.background : "#0b0f17", boxShadow: "0 16px 40px rgba(0,0,0,.6)", font: `12px/1.5 ${MONO}` }}>
      <div style={{ flex: "none", display: "flex", gap: 8, padding: "5px 10px", background: "#151b28", color: "#dfe6f5", fontWeight: 700 }}>
        <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{change.file}</span><Counts change={change} />
      </div>
      <div data-step-card-scroll="" tabIndex={-1} style={{ minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", scrollbarWidth: "thin", padding: doc ? "10px 14px" : "6px 0", ...(doc ? face : { color: "#d5f7e2" }), whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
        {rows.map((r, i) => doc ? <div key={i}>{r || " "}</div> : <div key={i} style={{ padding: "0 10px", background: "rgba(78,224,138,.1)" }}><span style={{ color: GREEN }}>+ </span>{r}</div>)}
        {rows.length ? null : <div style={{ padding: "0 10px", color: doc ? undefined : "#9aa6b8", opacity: doc ? 0.7 : 1 }}>No words to show for this file.</div>}
        {more > 0 ? <div style={{ padding: "2px 10px", color: doc ? undefined : "#9aa6b8", opacity: doc ? 0.7 : 1 }}>and {more} more {more === 1 ? "line" : "lines"}</div> : null}
        {change.gone ? <div style={{ padding: "2px 10px", color: RED }}>− {change.gone} {change.gone === 1 ? "line" : "lines"} taken out</div> : null}
      </div>
    </div>, document.body);
}
const Counts = ({ change }: { change: StepChange }) => (
  <span data-step-counts="" style={{ display: "inline-flex", gap: 3, font: `900 10.5px/1 ${MONO}`, alignItems: "center" }}>
    {change.lines ? <span style={{ color: GREEN }}>+{change.lines}</span> : null}{change.gone ? <span style={{ color: RED }}>-{change.gone}</span> : null}
  </span>
);

export function ChangeBit({ change }: { change: StepChange }) {
  const { at, keys, card } = useReachCard(docPress(change));
  return (
    <><span data-step-change={change.file} {...keys} aria-label={`${change.lines} lines in, ${change.gone} out: ${change.file}`} className="inline-flex shrink-0 items-center"
      style={{ gap: 4, padding: "1px 5px", borderRadius: 5, background: "#0b0f17", border: "1px solid rgba(160,170,200,.35)", cursor: "pointer" }}>
      {isDoc(change.file) ? (
        <span aria-hidden data-step-page="" style={{ width: 15, height: 18, borderRadius: 2, background: "#fbfaf6", overflow: "hidden", display: "block", boxShadow: "0 0 0 1px rgba(0,0,0,.4)" }}>
          <span style={{ display: "block", width: 150, padding: 10, boxSizing: "border-box", transform: "scale(.1)", transformOrigin: "0 0", font: "700 14px/1.3 system-ui, sans-serif", color: "#22252c", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{change.add.slice(0, 260)}</span>
        </span>
      ) : null}
      <Counts change={change} />
    </span>
    {at ? <ChangeCard change={change} at={at} reach={card} /> : null}</>
  );
}

/* ------------------------------------------------------------ the pictures */
const asked = new Set<string>();
export function LookBit({ chat, look }: { chat: string; look: Look }) {
  const key = `${chat}/${look.id}`;
  const src = useLooks((s) => s.pics[key]);
  const [big, setBig] = React.useState(false);
  React.useEffect(() => {
    if (src || asked.has(key)) return;
    asked.add(key);
    void fetch(`${HELPER_ORIGIN}/lanes/looks/pic?chat=${encodeURIComponent(chat)}&id=${encodeURIComponent(look.id)}`, { cache: "no-store" }).then(async (r) => {
      const j = r.ok ? (await r.json()) as { mime?: string; data?: string } : null;
      if (j?.data && /^image\/[a-z+]+$/.test(j.mime ?? "")) useLooks.setState((s) => ({ pics: { ...s.pics, [key]: `data:${j.mime};base64,${j.data}` } }));
    }).catch(() => { asked.delete(key); });
  }, [chat, key, look.id, src]);
  if (!src) return null;
  return (
    <span data-step-look={look.id} title={`${look.what || "A picture this chat looked at"} · press to open it in your picture editor`} role="button" tabIndex={0}
      onClick={(e) => { e.stopPropagation(); setBig(false); void fetch(src).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then((b) => openPastePic(b, look.what || "picture")).catch(() => {}); }}
      onKeyDown={(e) => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); e.stopPropagation(); e.currentTarget.click(); }} className="inline-flex shrink-0" onMouseEnter={() => setBig(true)} onMouseLeave={() => setBig(false)}
      style={{ width: 26, height: 18, borderRadius: 3, border: "1px solid #ff9fd6", background: `#111 url("${src}") center / cover no-repeat`, cursor: "pointer" }}>
      {big ? <BigPicture src={src} edge="#ff9fd6" /> : null}
    </span>
  );
}

/* ------------------------------------------------------------ the light over working words and panes */
const SHINE = `
@keyframes noteline-shine{0%{background-position:130% 0}32%,100%{background-position:-60% 0}}
[data-shine]::after{content:attr(data-shine);position:absolute;inset:0;pointer-events:none;overflow:hidden;white-space:inherit;text-overflow:inherit;-webkit-text-fill-color:transparent;-webkit-background-clip:text;background-clip:text;background-image:linear-gradient(105deg,transparent 42%,#fff 50%,transparent 58%);background-size:220% 100%;background-repeat:no-repeat;background-position:130% 0;animation:noteline-shine 4.2s ease-in-out infinite}
[data-manager-pane][data-glow="work"]{position:relative}
[data-manager-pane][data-glow="work"]::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background-image:linear-gradient(105deg,transparent 42%,rgba(255,255,255,.16) 50%,transparent 58%);background-size:220% 100%;background-repeat:no-repeat;background-position:130% 0;animation:noteline-shine 6.5s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){[data-manager-pane][data-glow="work"]::after{animation:none}}
`;
export const ShineCss = () => <style data-noteline-shine="">{SHINE}</style>;
