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
 * - `SandQuestions`: the sandbox's own. Every open round and question with model takes, newest first; each take is seen
 *   in the sandbox itself: "Bring in" makes it join the world he is in (it teleports in from its feet up), "Look" turns
 *   the camera to it, and Pick / Bad attempt / Try again answer from here. Its own list of what he set aside
 *   ("Not now"), separate from the Builder's.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { ANSWER_URL } from "@/features/agents/Decisions";
import { boardShown, readLanes, useLive } from "@/features/agents/feed";
import { isMultiSet, pictureUrl, setOf } from "@/features/agents/lanes";
import { columnsOf, slidesOf, type Slide } from "@/features/agents/manager";
import { optionsOf } from "@/features/agents/RoundSwap";
import { modelTake } from "@/features/agents/shownOption";
import { useSandbox } from "@/features/creatures/sandbox";
import { VerdictButtons } from "@/features/verdict/VerdictButtons";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)";
const RoundGrid = React.lazy(() => import("@/features/agents/RoundSwap").then((m) => ({ default: m.RoundGrid })));

/** The feed, read while a question interface is open (every 5 s, as the board reads it). */
function useSlides(): { slides: Slide[]; base: string; reached: boolean } {
  React.useEffect(() => boardShown(), []);
  const lanes = useLive((s) => s.lanes);
  const slides = React.useMemo(() => (lanes.feed ? slidesOf(lanes.feed, columnsOf(lanes.feed)) : []), [lanes.feed]);
  return { slides, base: lanes.base, reached: !!lanes.feed };
}

async function post(url: string, body: Record<string, unknown>): Promise<string> {
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    return r.ok && j?.ok !== false ? "" : `Not saved: ${j?.error ?? `the Helper answered ${r.status}`}.`;
  } catch { return "Not saved: the Helper isn't running on this PC."; }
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

const ASIDE_KEY = "polio.sandbox.questions.aside.v1";
const readAside = (): string[] => { try { const v = JSON.parse(localStorage.getItem(ASIDE_KEY) ?? "[]") as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; } };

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

export function SandQuestions({ look }: { /** turn the sandbox's camera to a member */ look: (id: string) => void }) {
  const { slides, base, reached } = useSlides();
  const guests = useSandbox((s) => s.guests), main = useSandbox((s) => s.main);
  const [aside, setAside] = React.useState<string[]>(() => (typeof window === "undefined" ? [] : readAside()));
  const [showAside, setShowAside] = React.useState(false);
  const withTakes = slides.filter((s) => takesOf(s).length);
  const list = withTakes.filter((s) => showAside === aside.includes(s.id));
  const here = (url: string) => (main && sameUrl(main, url) ? "main" : guests.find((g) => sameUrl(g.url, url))?.id ?? null);
  const bring = (takes: { name: string; url: string }[]) => {
    const sb = useSandbox.getState();
    const fresh = takes.filter((t) => !here(t.url));
    if (!fresh.length) return;
    if (fresh.length > 1) sb.compareTakes(fresh); else sb.add(fresh[0]!);
  };
  const setAsideNow = (id: string, on: boolean) => { const n = on ? [...new Set([...aside, id])] : aside.filter((x) => x !== id); setAside(n); try { localStorage.setItem(ASIDE_KEY, JSON.stringify(n)); } catch { /* this visit */ } };
  if (!reached) return <p style={{ color: DIM }}>Reading the chats… (the Helper on this PC gives them)</p>;
  return (
    <div data-sandui-sand-questions={list.length} className="flex flex-col gap-2">
      <div className="flex items-center gap-2" style={{ color: DIM }}>
        <span className="min-w-0 flex-1">{withTakes.length ? `${list.length} ${showAside ? "set aside" : "waiting"}: each take comes into this sandbox to be looked at` : "No rounds with model takes are waiting."}</span>
        {aside.length ? <button type="button" className="tactile rounded-md px-2" style={btn} aria-pressed={showAside} onClick={() => setShowAside((v) => !v)}>{showAside ? "Waiting" : `Set aside (${aside.filter((id) => withTakes.some((s) => s.id === id)).length})`}</button> : null}
      </div>
      {list.map((s) => {
        const takes = takesOf(s);
        return (
          <section key={s.id} data-sandui-question={s.id} className="flex flex-col gap-1.5 rounded-md" style={{ padding: 8, background: "rgba(255,255,255,.04)", border: `1px solid ${EDGE}` }}>
            <div className="flex items-start gap-2">
              <span className="min-w-0 flex-1"><b style={{ fontSize: 12.5 }}>{s.title}</b><br /><span style={{ color: DIM }}>{s.who} · {s.kind === "round" ? "picture round" : "question"} · {takes.length} model {takes.length === 1 ? "take" : "takes"}</span></span>
              <button type="button" data-sandui-bring-all={s.id} className="tactile shrink-0 rounded-md px-2" style={{ ...btn, color: "#04121c", background: "#7fe8ff", border: 0, fontWeight: 800 }} onClick={() => bring(takes.map((x) => x.t))} title="Every take of this round joins the sandbox you are in (each teleports in from its feet up)">⤓ Bring all in</button>
              <button type="button" className="tactile shrink-0 rounded-md px-2" style={btn} onClick={() => setAsideNow(s.id, !showAside)} title={showAside ? "Back to the waiting list" : "Not now: off this list (the Builder's question list keeps it)"}>{showAside ? "Back" : "Not now"}</button>
            </div>
            <div className="grid gap-1.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
              {takes.map(({ o, t }) => {
                const id = here(t.url);
                const k = `${s.id}:${o.key}`;
                return (
                  <div key={o.key} data-sandui-take={t.name} data-in-sandbox={id ? "" : undefined} className="flex flex-col gap-1 rounded-md" style={{ padding: 6, background: "rgba(10,8,26,.6)", border: `1px solid ${id ? "#7fe8ff88" : EDGE}` }}>
                    {o.picture ? <img src={pictureUrl(base, o.picture)} alt="" loading="lazy" style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: 5, background: "#0a0818" }} /> : null}
                    <span className="truncate" title={o.label}><b>{o.key.toUpperCase()}</b> {o.label}</span>
                    <div className="flex flex-wrap gap-1">
                      {id
                        ? <button type="button" data-sandui-look={t.name} className="tactile rounded-md px-1.5" style={btn} onClick={() => look(id)} title="Turn the camera to it, here in the sandbox">👁 Look</button>
                        : <button type="button" data-sandui-bring={t.name} className="tactile rounded-md px-1.5" style={btn} onClick={() => bring([t])} title="It joins the sandbox you are in, from its feet up">⤓ Bring in</button>}
                    </div>
                    {/* the same verdict the sandbox's pane gives the take (Pick, Bad attempt, Try again), under the same key */}
                    <div data-sandui-verdict={k}><VerdictButtons question={verdictKey(s, o.key)} option={o.key} answer={false} size="tiny" subject={t.name} /></div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

const btn: React.CSSProperties = { height: 24, fontSize: 11.5, color: INK, background: "rgba(255,255,255,.07)", border: `1px solid ${EDGE}`, cursor: "pointer" };
const fileOf = (u: string) => { try { const p = new URL(u, "http://x").searchParams.get("path"); return (p ?? u).toLowerCase(); } catch { return u.toLowerCase(); } };
export const sameUrl = (a: string, b: string) => a === b || fileOf(a) === fileOf(b);
