"use client";
/**
 * 💬 QHUB6 Part 3 (J, 29 Nov ~19:50, on a chat's "To look at": "hovering over the question shouldnt automatically force it
 * open it should ONLY open on hover unless clicked not open permanently … put questions stacked vertically here and make
 * each box one question all the same size with the slideshows being the options, and full controls under each box open
 * should be just clicking on the image no need for a button, delete, maybe a button to sort questions by chat or
 * recency, I WANT MODEL glb views not these pictures").
 *
 * One box per question or round, stacked, every box the same size. Inside each, its options as a slideshow (the one J
 * is on in the middle, its neighbours peeking in). Pointing at a box previews it (and only while pointing); a press on
 * the picture opens it for good (a model-take question in the model view, all its takes side by side), a press again
 * closes it. Under each box: its letters, Choose (or Pick for several), + line, and a line to type an answer. No Open
 * and no Delete button. A model-take option plays as a live model in the box, but only in the box pointed at or opened,
 * and only the one in the middle: every other one is its still picture (J's PC runs at 100%).
 */
import * as React from "react";
import { sortAsks, type AskSort } from "../askRow";
import { picksAnswer, togglePick } from "../shownOption";
import { useBoardLook } from "../inbox/BoardLookBar";
import { sizesOf } from "../inbox/qboardLook";

export type QOption = { key: string; label: string; desc: string; still: string; take: { name: string; url: string } | null };
export type QBox = { id: string; kind: "question" | "round"; title: string; chat: string; code: string; icon: string; tone: string; at: number; multi: boolean; options: QOption[] };

const SORT_KEY = "polio.manager.questionSort";
const readSort = (): AskSort => { try { return localStorage.getItem(SORT_KEY) === "chat" ? "chat" : "recent"; } catch { return "recent"; } };
const keepSort = (s: AskSort) => { try { localStorage.setItem(SORT_KEY, s); } catch { /* this visit only */ } };
const MID = 0.8, GAP = 0.03;
const INK = "#f6f1ff", SOFT = "#cfc6e6";

function Box({ b, hot, open, onHot, onOpen, onOpenOne, onChoose, onLine }: { b: QBox; hot: boolean; open: boolean; onHot: (on: boolean) => void; onOpen: () => void; onOpenOne: (key: string) => void; onChoose: (key: string) => Promise<string>; onLine: () => void }) {
  const [at, setAt] = React.useState(0);
  const [picks, setPicks] = React.useState<string[]>([]);
  const [own, setOwn] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const z = sizesOf(useBoardLook());
  const n = b.options.length, i = Math.min(at, Math.max(0, n - 1)), o = b.options[i];
  const send = async (answer: string, done: string) => {
    if (!answer || busy) return;
    setBusy(true);
    const r = await onChoose(answer);
    setBusy(false);
    setSaid(r || done);
    if (!r) { setPicks([]); setOwn(""); }
  };
  const btn = (on: boolean): React.CSSProperties => ({ height: Math.round(z.fs(24)), padding: "0 9px", borderRadius: 6, fontSize: z.fs(11.5), fontWeight: 800, color: on ? "#04121c" : INK, background: on ? "#fff" : "rgba(255,255,255,.1)", border: `1px solid ${on ? "#fff" : "rgba(255,255,255,.26)"}`, cursor: "pointer", textShadow: "none" });
  const keys = b.options.map((x) => x.key);
  return (
    <div data-qbox={b.id} data-qbox-kind={b.kind} data-qbox-chat={b.code} data-qbox-hot={hot ? "1" : "0"} data-qbox-open={open ? "1" : "0"} data-qbox-at={o?.key ?? ""}
      onMouseEnter={() => onHot(true)} onMouseLeave={() => onHot(false)}
      className="flex flex-col gap-1.5 rounded-lg" style={{ padding: 8, background: "rgba(0,0,0,.38)", border: `1px solid ${open ? b.tone : hot ? `${b.tone}aa` : "rgba(255,255,255,.16)"}`, boxShadow: open ? `0 0 10px ${b.tone}66` : "none" }}>
      <div data-qbox-head="" className="flex items-center gap-1.5" style={{ minHeight: 34, minWidth: 0 }}>
        <span aria-hidden style={{ flexShrink: 0, fontSize: 12, lineHeight: 1, padding: "2px 3px", borderRadius: 5, background: "rgba(255,255,255,.86)" }}>{b.icon}</span>
        <b style={{ flexShrink: 0, fontSize: 11.5, color: b.tone }}>{b.code}</b>
        <span title={b.title} style={{ minWidth: 0, fontSize: 12, lineHeight: 1.3, color: "#fff", fontWeight: 700, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{b.title}</span>
        <span className="flex-1" />
        <button type="button" data-qbox-open-cube="" aria-pressed={open} title={open ? "Close it" : "Open it in the workspace"} aria-label={open ? `Close ${b.title}` : `Open ${b.title} in the workspace`} onClick={onOpen} style={{ ...btn(open), flexShrink: 0 }}>🧊 {open ? "Close" : "Open"}</button>
      </div>
      <ul data-qbox-lines={n} className="m-0 flex list-none flex-col gap-1 p-0">
        {b.options.map((x, k) => (
          <li key={x.key} data-qbox-option={x.key} data-qbox-pos={k === i ? "mid" : "off"} className="flex items-center gap-2 rounded-md" onMouseEnter={() => setAt(k)}
            style={{ padding: "3px 5px", background: k === i ? "rgba(255,255,255,.08)" : "transparent" }}>
            {x.still || x.take ? (
              <button type="button" data-qbox-thumb={x.key} title={`Open ${x.key.toUpperCase()} alone in the workspace`} aria-label={`Open ${x.key.toUpperCase()} ${x.label} in the workspace`} onClick={() => { setAt(k); onOpenOne(x.key); }}
                className="relative shrink-0 overflow-hidden rounded p-0" style={{ width: Math.round(z.fs(56)), height: Math.round(z.fs(35)), border: `1px solid ${k === i && open ? b.tone : "rgba(255,255,255,.25)"}`, background: "#000", cursor: "pointer" }}>
                {x.still ? <img data-qbox-still={x.key} src={x.still} alt="" draggable={false} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} /> : null}
                {x.take ? <span aria-hidden className="absolute grid place-items-center" style={{ inset: x.still ? "auto 1px 1px auto" : 0, fontSize: x.still ? 11 : 16 }}>🧊</span> : null}
              </button>
            ) : null}
            <span className="min-w-0 flex-1 truncate" title={`${x.key.toUpperCase()} ${x.label}${x.desc ? `: ${x.desc}` : ""}`} style={{ fontSize: z.fs(12), color: SOFT }}><b style={{ color: "#fff" }}>{x.key.toUpperCase()}</b> {x.label}</span>
          </li>
        ))}
      </ul>
      <div data-qbox-controls="" className="flex flex-wrap items-center gap-1">
        {b.options.map((x, k) => (
          <button key={x.key} type="button" data-qbox-letter={x.key} aria-pressed={k === i} title={`${x.key.toUpperCase()} ${x.label}`} onMouseEnter={() => setAt(k)} onClick={() => (b.multi ? setPicks((p) => togglePick(p, x.key)) : setAt(k))}
            style={{ ...btn(k === i), width: 28, padding: 0, ...(picks.includes(x.key) ? { background: "#3dffae", borderColor: "#3dffae", color: "#04140b" } : null) }}>{x.key.toUpperCase()}</button>
        ))}
        {b.multi
          ? <button type="button" data-qbox-choose={picksAnswer(picks, keys) || ""} disabled={busy || !picks.length} onClick={() => void send(picksAnswer(picks, keys), `Chose ${picksAnswer(picks, keys).toUpperCase()}.`)} style={{ ...btn(!!picks.length), opacity: picks.length ? 1 : 0.5 }}>{picks.length ? `Choose ${picksAnswer(picks, keys).toUpperCase()}` : "Press letters to pick"}</button>
          : <button type="button" data-qbox-choose={o?.key ?? ""} disabled={busy || !o} onClick={() => o && void send(o.key, `Chose ${o.key.toUpperCase()}.`)} style={btn(true)}>Choose {o?.key.toUpperCase()}</button>}
        <button type="button" data-qbox-line="" title="Type a line about this one, for its chat" onClick={onLine} style={btn(false)}>+ line</button>
        <form data-qbox-own="" className="flex min-w-0 gap-1" style={{ flex: "1 1 150px" }} onSubmit={(e) => { e.preventDefault(); void send(own.trim(), "Answered in your words."); }}>
          <input data-qbox-own-words="" aria-label={`Or type your answer to: ${b.title}`} placeholder="Or type your answer…" value={own} onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => e.stopPropagation()}
            style={{ flex: 1, minWidth: 0, height: 24, padding: "0 8px", borderRadius: 6, border: "1px solid rgba(255,255,255,.22)", background: "rgba(0,0,0,.55)", color: "#fff", fontSize: 11 }} />
          <button type="submit" disabled={busy || !own.trim()} style={{ ...btn(!!own.trim()), opacity: own.trim() ? 1 : 0.5 }}>Answer</button>
        </form>
      </div>
      {said ? <span data-qbox-said="" role="status" style={{ fontSize: 11, color: /^Not/.test(said) ? "#ffc9c9" : "#b8f5c8" }}>{said}</span> : null}
    </div>
  );
}

export function QuestionStack({ boxes, open, onPreview, onOpen, onOpenOne, onChoose, onLine }: { boxes: QBox[]; open: string | null; onPreview: (id: string | null) => void; onOpen: (id: string) => void; /** 🔍 ONE TAKE: a picture's press opens that one take only. */ onOpenOne?: (id: string, key: string) => void; onChoose: (id: string, answer: string) => Promise<string>; onLine: (id: string) => void }) {
  const [sort, setSort] = React.useState<AskSort>(readSort);
  const [hot, setHot] = React.useState<string | null>(null);
  const list = React.useMemo(() => sortAsks(boxes, sort), [boxes, sort]);
  if (!boxes.length) return null;
  const flip = () => { const s: AskSort = sort === "recent" ? "chat" : "recent"; setSort(s); keepSort(s); };
  return (
    <div data-question-stack={boxes.length} data-question-sort={sort} className="flex flex-col gap-2">
      {/* ❓ QFIX item 2: pointing at an option's picture only makes it bigger, in place. */}
      <style>{"[data-qbox-thumb]{transition:transform 140ms ease;transform-origin:left center}[data-qbox-thumb]:hover{transform:scale(2.4);z-index:5;box-shadow:0 8px 28px rgba(0,0,0,.75)}"}</style>
      <div className="flex items-center gap-2" style={{ fontSize: 11.5, color: SOFT }}>
        <span>{boxes.length} {boxes.length === 1 ? "round" : "rounds"} · press a picture to open it in the workspace</span>
        <span className="flex-1" />
        <button type="button" data-question-sort-key={sort} onClick={flip} title="Sort by chat or by when each was asked"
          style={{ height: 22, padding: "0 9px", borderRadius: 6, fontSize: 11, fontWeight: 800, color: INK, background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.26)", cursor: "pointer" }}>Sort: {sort === "recent" ? "newest first" : "by chat"}</button>
      </div>
      {list.map((b) => (
        <Box key={b.id} b={b} hot={hot === b.id} open={open === b.id}
          /* ❓ QFIX item 3 (J, 2 Dec 01:38: "if i hover over the questions here it opens the home page over it … the
             questions page comes up and i have to close out the C3 options X"): pointing at a box only lights it; the
             workspace changes on a press (🧊 Open, a picture), never on hover. `onPreview` stays for callers. */
          onHot={(on) => { setHot(on ? b.id : null); void onPreview; }}
          onOpen={() => onOpen(b.id)} onOpenOne={(key) => (onOpenOne ? onOpenOne(b.id, key) : onOpen(b.id))} onChoose={(a) => onChoose(b.id, a)} onLine={() => onLine(b.id)} />
      ))}
    </div>
  );
}
