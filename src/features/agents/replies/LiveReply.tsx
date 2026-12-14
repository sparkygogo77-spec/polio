"use client";
/**
 * 💬 COORDCHAT (J, 12 Dec 2026, on a picture of the Claude app: "give me this view in the coordinator chat so the active
 * shifting of text makes it seem more live"): the foot of the coordinator's chat while it works. Its newest words type
 * themselves in, its task list ticks, and one line says what it is doing now, a light passing over it, with the time.
 * Read from GET /lanes/tokens (`live`, `plan`); when its turn ends the list folds to one line, then goes.
 */
import * as React from "react";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { ChatLine } from "../panel/ChatText";
import type { ChatTextPrefs } from "../panel/textPrefs";
import { useLanded } from "./NoteMass";
import { alreadySaid, elapsed, nowOf, stepsOf, type LiveChat, type LivePlan } from "./coordLive";

const CSS = `
@keyframes coordlive-sweep { from { background-position: 120% 0 } to { background-position: -120% 0 } }
@keyframes coordlive-dot { 0%, 60%, 100% { transform: none; opacity: .45 } 30% { transform: translateY(-3px); opacity: 1 } }
@keyframes coordlive-spin { to { transform: rotate(360deg) } }
@keyframes coordlive-tick { 0% { transform: scale(.4) } 60% { transform: scale(1.25) } 100% { transform: none } }
[data-coord-doing] b { background: linear-gradient(100deg, #9b96a5 40%, #fff 50%, #9b96a5 60%) 120% 0 / 220% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: coordlive-sweep 2.4s linear infinite }
[data-coord-dots] i { width: 3px; height: 3px; border-radius: 9px; background: #e8835f; animation: coordlive-dot 1.1s ease-in-out infinite }
[data-coord-task="in_progress"] svg { animation: coordlive-spin 1.1s linear infinite }
[data-coord-task="completed"] svg { animation: coordlive-tick .35s ease-out }
@keyframes coordlive-land { 0% { transform: scale(2); opacity: 0 } 100% { transform: none; opacity: 1 } }
[data-coord-landed] span { animation: coordlive-land .35s cubic-bezier(.2,.8,.2,1) }
@media (prefers-reduced-motion: reduce) { [data-coord-live] * { animation: none !important } [data-coord-doing] b { color: #d9d3e3; background: none } }
`;

/** `words` typed in over about a second when they change; what already stands stays. */
function useTyped(words: string): string {
  const [n, setN] = React.useState(0);
  const had = React.useRef("");
  React.useEffect(() => {
    let same = 0;
    while (same < words.length && same < had.current.length && words[same] === had.current[same]) same++;
    had.current = words;
    if (same === words.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(words.length); return; }
    let raf = 0;
    const t0 = performance.now(), ms = Math.min(1600, 400 + (words.length - same) * 6);
    const tick = () => { const k = Math.min(1, (performance.now() - t0) / ms); setN(same + Math.round((words.length - same) * k)); if (k < 1) raf = requestAnimationFrame(tick); };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [words]);
  return words.slice(0, n);
}

/** The time now, each second while `on`. */
export function useSecond(on: boolean): number {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { if (!on) return; setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [on]);
  return now;
}

export function Mark({ state }: { state: string }) {
  return (
    <svg aria-hidden width={13} height={13} viewBox="0 0 14 14" fill="none" strokeWidth={1.5} style={{ flex: "none" }}>
      {state === "completed" ? <><circle cx={7} cy={7} r={6} fill="#a09ba8" /><path d="M4.3 7.2 6.3 9.1 9.8 5.2" stroke="#14121a" /></>
        : state === "in_progress" ? <><circle cx={7} cy={7} r={5.5} stroke="#ffffff33" /><path d="M7 1.5a5.5 5.5 0 0 1 5.5 5.5" stroke="#fff" strokeLinecap="round" /></>
        : <circle cx={7} cy={7} r={5.5} stroke="#8d8896" strokeDasharray="2.2 2.1" />}
    </svg>
  );
}

export function Tasks({ plan, folded }: { plan: LivePlan; folded: boolean }) {
  const [open, setOpen] = React.useState(false);
  const done = plan.items.filter((x) => x.status === "completed").length;
  if (folded && !open) return (
    <button type="button" data-coord-tasks-folded="" title="Show its task list" onClick={() => setOpen(true)} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: 0, border: 0, background: "transparent", color: "#a09ba8", font: "inherit", cursor: "pointer" }}>
      <Mark state="completed" />{done} of {plan.items.length} done
    </button>
  );
  return (
    <ul data-coord-tasks={`${done}/${plan.items.length}`} aria-label="Its task list" style={{ listStyle: "none", margin: 0, padding: "7px 10px", display: "flex", flexDirection: "column", gap: 5, borderRadius: 9, border: "1px solid #ffffff14", background: "#ffffff06" }}>
      {plan.items.map((x, i) => (
        <li key={i} data-coord-task={x.status} style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0, color: x.status === "in_progress" ? "#fff" : "#a09ba8", transition: "color .4s" }}>
          <Mark key={x.status} state={x.status} /><span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{x.content}</span>
        </li>
      ))}
    </ul>
  );
}

/** `messages`: what already stands in the chat, so its words never show twice; `onGrow`: keep the chat at its foot. */
export function LiveReply({ id, prefs, messages, scrub, onGrow }: { id: string; prefs: ChatTextPrefs; messages: readonly string[]; scrub: (s: string) => string; onGrow: () => void }) {
  useTokensLive();
  const chat = useTokenStore((s) => s.byId[id]) as LiveChat | undefined;
  const busy = !!nowOf(chat, Date.now())?.busy;
  const now = useSecond(busy);
  const v = nowOf(chat, now);
  const said = v && !alreadySaid(v.said, messages) ? scrub(v.said) : "";
  const typed = useTyped(said);
  const landed = useLanded((s) => s.list);
  /* J, 12 Dec 02:32, on the app's working line: "need this too": its arrow opens the turn's steps. */
  const [steps, setSteps] = React.useState(false);
  const box = React.useRef<HTMLLIElement>(null);
  const grow = React.useRef(onGrow); grow.current = onGrow;
  React.useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(() => grow.current()); ro.observe(el); return () => ro.disconnect(); }, [!!v]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!v) return null;
  return (
    <li ref={box} data-coord-live={v.busy ? "busy" : "done"} style={{ listStyle: "none" }}>
      <style>{CSS}</style>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        {typed ? <ChatLine who="them" prefs={prefs} text={typed} dataAttrs={{ "data-coord-said": "" }} /> : null}
        {v.plan ? <li><Tasks plan={v.plan} folded={!v.busy} /></li> : null}
        {v.busy && steps ? (
          <li><ol data-coord-steps="" aria-label="The steps of this turn" style={{ listStyle: "none", margin: 0, padding: "0 0 0 8px", borderLeft: "1px solid #ffffff22", display: "flex", flexDirection: "column", gap: 2, fontSize: "0.9em", color: "#8f899e" }}>
            {stepsOf(chat, v.since).map((s) => <li key={`${s.at}:${s.words}`} style={{ display: "flex", gap: 8, minWidth: 0 }}><span style={{ flex: "1 1 auto", minWidth: 0, overflowWrap: "anywhere" }}>{scrub(s.words)}</span><span style={{ flex: "none", fontVariantNumeric: "tabular-nums", opacity: 0.7 }}>{elapsed(s.at - v.since)}</span></li>)}
          </ol></li>
        ) : null}
        {v.busy ? (
          <li data-coord-doing="" role="status" style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
            <span aria-hidden data-coord-dots="" style={{ display: "inline-flex", gap: 3, flex: "none" }}>{[0, 1, 2].map((k) => <i key={k} style={{ animationDelay: `${k * 0.16}s` }} />)}</span>
            <b key={v.doing} style={{ fontWeight: 500, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{scrub(v.doing)}</b>
            {/* The notes it just read, landed from the mass in their own colours. */}
            {landed.length ? <span data-coord-landed={landed.map((n) => n.label).join(" ")} title="The notes it just read" style={{ flex: "none", display: "inline-flex", gap: 5, fontWeight: 800 }}>{landed.slice(-4).map((n) => <span key={n.id} style={{ color: n.ink, textShadow: `0 0 8px ${n.ink}` }}>{n.label}</span>)}</span> : null}
            <span data-coord-elapsed="" style={{ flex: "none", color: "#7d7888", fontVariantNumeric: "tabular-nums" }}>{elapsed(now - v.since)}</span>
            <button type="button" data-coord-steps-key="" aria-expanded={steps} aria-label={steps ? "Hide the steps" : "Show the steps of this turn"} title={steps ? "Hide the steps" : "Show the steps of this turn"} onClick={() => setSteps((o) => !o)}
              style={{ flex: "none", width: 18, height: 18, padding: 0, border: 0, background: "transparent", color: "#a09ba8", fontSize: 15, lineHeight: "16px", cursor: "pointer", transform: steps ? "rotate(90deg)" : "none", transition: "transform .15s" }}>›</button>
          </li>
        ) : null}
      </ul>
    </li>
  );
}
