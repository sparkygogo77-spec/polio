"use client";
/**
 * 🧭 SANDUI (J, 11 Dec, his mark on a picture round: "this page should be dissolved into the sandbox but still be
 * considered the question interface that is within the sandbox project … i want our question interface for the builder
 * to be seperate from the question interface in the sandbox"; and "work on getting all of my views for models being from
 * the sandbox, all questions all of it").
 *
 * Two question interfaces, never the same one:
 * - `BuilderQuestions`: the Builder's own (the picture round's grid, one round at a time, ◂ ▸), popped up over the
 *   sandbox as it is.
 * - `SandQuestions` (❓ SANDQ moved it to SandQuestions.tsx and made it questions apart from animations): the sandbox's own. Every open round and question with model takes, newest first; each take is seen
 *   in the sandbox itself: "Bring in" makes it join the world he is in (it teleports in from its feet up), "Look" turns
 *   the camera to it, and Pick / Bad attempt / Try again answer from here. Its own list of what he set aside
 *   ("Not now"), separate from the Builder's.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { ANSWER_URL } from "@/features/agents/Decisions";
import { boardShown, readLanes, useLive } from "@/features/agents/feed";
import { isMultiSet, setOf } from "@/features/agents/lanes";
import { columnsOf, slidesOf, type Slide } from "@/features/agents/manager";
import { optionsOf } from "@/features/agents/RoundSwap";
import { modelTake } from "@/features/agents/shownOption";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)";
const RoundGrid = React.lazy(() => import("@/features/agents/RoundSwap").then((m) => ({ default: m.RoundGrid })));

/** The feed, read while a question interface is open (every 5 s, as the board reads it). */
export function useSlides(): { slides: Slide[]; base: string; reached: boolean } {
  React.useEffect(() => boardShown(), []);
  const lanes = useLive((s) => s.lanes);
  const slides = React.useMemo(() => (lanes.feed ? slidesOf(lanes.feed, columnsOf(lanes.feed)) : []), [lanes.feed]);
  return { slides, base: lanes.base, reached: !!lanes.feed };
}

async function post(url: string, body: Record<string, unknown>): Promise<string> {
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(12_000) });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    return r.ok && j?.ok !== false ? "" : `Not saved: ${j?.error ?? `the Helper answered ${r.status}`}.`;
  } catch (e) {
    return (e as Error | null)?.name === "TimeoutError" ? "The Helper took too long to answer, so it may not have been saved. Try again." : "Not saved: the Helper isn't running on this PC.";
  }
}
/** One answer, the way the Builder's round page sends it (a set's question, a round's choose press, a question's answer). */
export async function chooseIn(s: Slide, key: string): Promise<string> {
  let says: string;
  if (s.kind === "round" && isMultiSet(s.r)) {
    const set = setOf(s.r, key);
    if (!set) return "Not saved: that picture is in none of this round's sets.";
    says = set.question ? await post(ANSWER_URL, { id: set.question, answer: key }) : await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "choose", target: s.id, option: key });
  } else says = s.kind === "question" ? await post(ANSWER_URL, { id: s.id, answer: key }) : await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "choose", target: s.id, option: key });
  if (!says) setTimeout(() => void readLanes(), 300);
  return says;
}

/* ---- the Builder's question interface, popped up over the sandbox ---- */

export function BuilderQuestions() {
  const { slides, base, reached } = useSlides();
  const [at, setAt] = React.useState(0);
  const s = slides[Math.min(at, slides.length - 1)];
  if (!reached) return <p style={{ color: DIM }}>Reading the chats… (the Helper on this PC gives them)</p>;
  if (!s) return <p style={{ color: DIM }}>No rounds or questions are waiting.</p>;
  return (
    <div data-sandui-builder-questions="" className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex items-center gap-2">
        <button type="button" className="tactile rounded-md px-2" style={btn} onClick={() => setAt((i) => Math.max(0, i - 1))} disabled={at <= 0}>◂ Previous</button>
        <span className="min-w-0 flex-1 truncate" style={{ color: DIM }}>{s.who} · {s.kind === "round" ? "picture round" : "question"} {Math.min(at, slides.length - 1) + 1} of {slides.length}</span>
        <button type="button" className="tactile rounded-md px-2" style={btn} onClick={() => setAt((i) => Math.min(slides.length - 1, i + 1))} disabled={at >= slides.length - 1}>Next ▸</button>
      </div>
      <b style={{ fontSize: 13 }}>{s.title}</b>
      <div className="relative min-h-0 flex-1" style={{ minHeight: 240 }}>
        <React.Suspense fallback={<span style={{ color: DIM }}>Opening…</span>}>
          <RoundGrid slide={s} base={base} onChoose={chooseIn} />
        </React.Suspense>
      </div>
    </div>
  );
}

/* ---- the sandbox's own question interface ---- */

/** The verdict's key, as the sandbox pane and the round page keep it (a several-set round: per set). */
export function verdictKey(s: Slide, key: string): string {
  if (s.kind !== "round" || !isMultiSet(s.r)) return s.id;
  const set = setOf(s.r, key);
  return set ? `${s.r.id}/${set.key}` : s.id;
}

/** The model takes of a slide, as the sandbox loads them. */
export function takesOf(s: Slide) {
  return optionsOf(s).map((o) => ({ o, t: modelTake(o, HELPER_ORIGIN) })).filter((x): x is { o: ReturnType<typeof optionsOf>[number]; t: { name: string; url: string } } => !!x.t);
}

/* ❓ SANDQ: the sandbox's own list is `SandQuestions.tsx` (questions apart from animations, held answers, the tick). */

const btn: React.CSSProperties = { height: 24, fontSize: 11.5, color: INK, background: "rgba(255,255,255,.07)", border: `1px solid ${EDGE}`, cursor: "pointer" };
const fileOf = (u: string) => { try { const p = new URL(u, "http://x").searchParams.get("path"); return (p ?? u).toLowerCase(); } catch { return u.toLowerCase(); } };
export const sameUrl = (a: string, b: string) => a === b || fileOf(a) === fileOf(b);
