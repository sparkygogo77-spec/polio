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
import { ModelStage } from "@/features/models/viewer";
import { sortAsks, type AskSort } from "../askRow";
import { picksAnswer, togglePick } from "../shownOption";

export type QOption = { key: string; label: string; desc: string; still: string; take: { name: string; url: string } | null };
export type QBox = { id: string; kind: "question" | "round"; title: string; chat: string; code: string; icon: string; tone: string; at: number; multi: boolean; options: QOption[] };

const SORT_KEY = "polio.manager.questionSort";
const readSort = (): AskSort => { try { return localStorage.getItem(SORT_KEY) === "chat" ? "chat" : "recent"; } catch { return "recent"; } };
const keepSort = (s: AskSort) => { try { localStorage.setItem(SORT_KEY, s); } catch { /* this visit only */ } };
const MID = 0.8, GAP = 0.03;
const INK = "#f6f1ff", SOFT = "#cfc6e6";

/** One model take, live, filling its box; its still picture until it has loaded, and if it cannot. */
function LiveTake({ take, still, label }: { take: { name: string; url: string }; still: string; label: string }) {
  const host = React.useRef<HTMLDivElement>(null);
  const [state, setState] = React.useState<"loading" | "live" | "failed">("loading");
  React.useEffect(() => {
    if (!host.current) return;
    let stage: ModelStage | null = null, gone = false;
    setState("loading");
    try { stage = new ModelStage(host.current); } catch { setState("failed"); return; }
    stage.load(take.url, take.name).then(() => { if (gone || !stage) return; stage.setFloor(true); setState("live"); }, () => { if (!gone) setState("failed"); });
    return () => { gone = true; stage?.dispose(); };
  }, [take.url, take.name]);
  return (
    <div data-qbox-live-take={take.name} data-qbox-live-state={state} style={{ position: "absolute", inset: 0, background: "#000" }}>
      {state !== "live" && still ? <img src={still} alt={label} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.7 }} /> : null}
      <div ref={host} style={{ position: "absolute", inset: 0, visibility: state === "failed" ? "hidden" : "visible" }} />
      <span style={{ position: "absolute", left: 6, bottom: 5, fontSize: 10.5, color: INK, background: "rgba(0,0,0,.6)", borderRadius: 999, padding: "1px 7px", pointerEvents: "none" }}>{state === "loading" ? "▶ loading the model…" : state === "failed" ? "the model would not load: its picture" : "▶ live model"}</span>
    </div>
  );
}

function Still({ o }: { o: QOption }) {
  return o.still
    ? <img src={o.still} alt={`${o.key.toUpperCase()} ${o.label}`} draggable={false} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
    : <span className="grid h-full place-items-center px-3 text-center" style={{ fontSize: 12.5, lineHeight: 1.3, color: INK }}><span><b>{o.key.toUpperCase()}</b> {o.label}{o.desc ? <span style={{ display: "block", marginTop: 4, fontSize: 11, color: SOFT }}>{o.desc}</span> : null}</span></span>;
}

function Box({ b, hot, open, onHot, onOpen, onChoose, onLine }: { b: QBox; hot: boolean; open: boolean; onHot: (on: boolean) => void; onOpen: () => void; onChoose: (key: string) => Promise<string>; onLine: () => void }) {
  const [at, setAt] = React.useState(0);
  const [picks, setPicks] = React.useState<string[]>([]);
  const [own, setOwn] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const frame = React.useRef<HTMLDivElement>(null);
  const n = b.options.length, i = Math.min(at, Math.max(0, n - 1)), o = b.options[i];
  const step = React.useCallback((by: number) => setAt((a) => Math.max(0, Math.min(n - 1, a + by))), [n]);
  React.useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let last = 0;
    const wheel = (e: WheelEvent) => {
      if (n < 2) return;
      e.preventDefault(); e.stopPropagation();
      if (Math.abs(e.deltaY) < 4 || Date.now() - last < 160) return;
      last = Date.now();
      step(e.deltaY > 0 ? 1 : -1);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [n, step]);
  const send = async (answer: string, done: string) => {
    if (!answer || busy) return;
    setBusy(true);
    const r = await onChoose(answer);
    setBusy(false);
    setSaid(r || done);
    if (!r) { setPicks([]); setOwn(""); }
  };
  const live = hot || open;
  const btn = (on: boolean): React.CSSProperties => ({ height: 24, padding: "0 9px", borderRadius: 6, fontSize: 11.5, fontWeight: 800, color: on ? "#04121c" : INK, background: on ? "#fff" : "rgba(255,255,255,.1)", border: `1px solid ${on ? "#fff" : "rgba(255,255,255,.26)"}`, cursor: "pointer", textShadow: "none" });
  const keys = b.options.map((x) => x.key);
  return (
    <div data-qbox={b.id} data-qbox-kind={b.kind} data-qbox-chat={b.code} data-qbox-hot={hot ? "1" : "0"} data-qbox-open={open ? "1" : "0"} data-qbox-at={o?.key ?? ""}
      onMouseEnter={() => onHot(true)} onMouseLeave={() => onHot(false)}
      className="flex flex-col gap-1.5 rounded-lg" style={{ padding: 8, background: "rgba(0,0,0,.38)", border: `1px solid ${open ? b.tone : hot ? `${b.tone}aa` : "rgba(255,255,255,.16)"}`, boxShadow: open ? `0 0 10px ${b.tone}66` : "none" }}>
      <div data-qbox-head="" className="flex items-center gap-1.5" style={{ height: 34, minWidth: 0 }}>
        <span aria-hidden style={{ flexShrink: 0, fontSize: 12, lineHeight: 1, padding: "2px 3px", borderRadius: 5, background: "rgba(255,255,255,.86)" }}>{b.icon}</span>
        <b style={{ flexShrink: 0, fontSize: 11.5, color: b.tone }}>{b.code}</b>
        <span title={b.title} style={{ minWidth: 0, fontSize: 12, lineHeight: 1.3, color: "#fff", fontWeight: 700, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{b.title}</span>
      </div>
      <div ref={frame} data-qbox-frame="" tabIndex={0} role="group" aria-roledescription="slideshow" aria-label={`${n} options; ${o ? o.key.toUpperCase() : ""} in the middle. Arrow keys or the wheel move one; a press opens it.`}
        onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); step(e.key === "ArrowRight" ? 1 : -1); } }}
        className="relative overflow-hidden rounded-md" style={{ aspectRatio: "16 / 9", background: "rgba(0,0,0,.55)", outline: "none" }}>
        <div className="absolute inset-y-0 left-0 flex w-full" style={{ gap: `${GAP * 100}%`, transform: `translateX(${((1 - MID) / 2 - i * (MID + GAP)) * 100}%)`, transition: "transform .22s ease-out" }}>
          {b.options.map((x, k) => {
            const pos = k === i ? "mid" : Math.abs(k - i) === 1 ? "side" : "off";
            return (
              <button key={x.key} type="button" data-qbox-option={x.key} data-qbox-pos={pos} tabIndex={pos === "mid" ? 0 : -1} aria-hidden={pos === "off" ? true : undefined}
                title={pos === "mid" ? (open ? "Close it" : x.take ? "Open every take in the model view" : "Open it") : `${x.key.toUpperCase()} ${x.label}`}
                onClick={() => (k === i ? onOpen() : step(k - i))}
                className="relative block h-full shrink-0 overflow-hidden rounded-md p-0" style={{ flex: `0 0 ${MID * 100}%`, border: 0, background: "#000", cursor: "pointer", opacity: pos === "mid" ? 1 : 0.5, transition: "opacity .22s" }}>
                {pos === "mid" && live && x.take ? <LiveTake take={x.take} still={x.still} label={x.label} /> : <Still o={x} />}
                <span style={{ position: "absolute", left: 6, top: 5, fontSize: 11, fontWeight: 900, color: "#04121c", background: "#fff", borderRadius: 5, padding: "0 6px", pointerEvents: "none" }}>{x.key.toUpperCase()}</span>
              </button>
            );
          })}
        </div>
        {n > 1 ? <span className="pointer-events-none absolute right-1.5 top-1.5 rounded-full font-bold" style={{ padding: "1px 8px", fontSize: 11, color: "#04121c", background: "#fff" }}>{i + 1} of {n}</span> : null}
      </div>
      <span data-qbox-label="" className="truncate" style={{ fontSize: 11.5, color: SOFT, height: 16 }} title={o ? `${o.label}${o.desc ? `: ${o.desc}` : ""}` : ""}>{o ? <><b style={{ color: "#fff" }}>{o.key.toUpperCase()}</b> {o.label}{o.desc ? ` · ${o.desc}` : ""}</> : "No options"}</span>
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

export function QuestionStack({ boxes, open, onPreview, onOpen, onChoose, onLine }: { boxes: QBox[]; open: string | null; onPreview: (id: string | null) => void; onOpen: (id: string) => void; onChoose: (id: string, answer: string) => Promise<string>; onLine: (id: string) => void }) {
  const [sort, setSort] = React.useState<AskSort>(readSort);
  const [hot, setHot] = React.useState<string | null>(null);
  const list = React.useMemo(() => sortAsks(boxes, sort), [boxes, sort]);
  if (!boxes.length) return null;
  const flip = () => { const s: AskSort = sort === "recent" ? "chat" : "recent"; setSort(s); keepSort(s); };
  return (
    <div data-question-stack={boxes.length} data-question-sort={sort} className="flex flex-col gap-2">
      <div className="flex items-center gap-2" style={{ fontSize: 11.5, color: SOFT }}>
        <span>{boxes.length} {boxes.length === 1 ? "question" : "questions"} · point to look, press the picture to open</span>
        <span className="flex-1" />
        <button type="button" data-question-sort-key={sort} onClick={flip} title="Sort by chat or by when each was asked"
          style={{ height: 22, padding: "0 9px", borderRadius: 6, fontSize: 11, fontWeight: 800, color: INK, background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.26)", cursor: "pointer" }}>Sort: {sort === "recent" ? "newest first" : "by chat"}</button>
      </div>
      {list.map((b) => (
        <Box key={b.id} b={b} hot={hot === b.id} open={open === b.id}
          onHot={(on) => { setHot(on ? b.id : null); onPreview(on ? b.id : null); }}
          onOpen={() => onOpen(b.id)} onChoose={(a) => onChoose(b.id, a)} onLine={() => onLine(b.id)} />
      ))}
    </div>
  );
}
