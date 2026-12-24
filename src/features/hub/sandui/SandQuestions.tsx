"use client";
/**
 * ❓ SANDQ (J, 10 Dec, on the round page): the sandbox's own Questions, built on 🧭 SANDUI's pop-up.
 *
 * - "questions need to be seperated from animations at all times": two sides, never mixed. Questions (left): what each
 *   chat asks, its chat's icon first. Animations (right): every model and animation take of every question, in one place,
 *   each a single icon button ("single icon buttons only display its info once clicked"); no still pictures ("i dont want
 *   to see this version of the image only the fully rendered rotatable animation models").
 * - A click on an animation brings it into the world he is in (it teleports in from its feet up), turns the camera to it
 *   and plays its own clip ("it should make the animation happen next naturally"); its info shows only then.
 * - "things only go out when i finalize them or check them for testing": Pick and the 1-10 rating are held here
 *   (`holdRules.ts`); only the take's check box sends. The box shows on hover; a take with no tick glows red on hover.
 * - "bring this question back to me if it does mark with only one pick": a question he started here stays until every
 *   take of it is ticked, even when the Builder's feed drops it.
 * - "put the icon of the chat in the prompt as a chip when i press a button that is meant to prompt": 💬 puts the
 *   question's chat icon as a chip in the sandbox's prompt (the "Verdict & words" panel opens to show it).
 */
import * as React from "react";
import { questionItem } from "../../play/inventory";
import type { HeldItem } from "../../play/hotbar";
import { create } from "zustand";
import { isMultiSet, productNow } from "@/features/agents/lanes";
import type { Slide } from "@/features/agents/manager";
import { useSandbox } from "@/features/creatures/sandbox";
import { postPress } from "@/features/markup/MarkupLayer";
import { RateTen } from "@/features/verdict/RateTen";
import { sendVerdict } from "@/features/verdict/verdictStore";
import { usePanels } from "../pane/panels";
import { promptKey, useMentions } from "./mentions";
import { chooseIn, sameUrl, takesOf, useSlides, verdictKey } from "./Questions";
import { checkedNote, chipLine, chipWhat, done, finished, hold, HOLD_KEY, holdKey, isTicked, markSent, picksOf, readHold, remember, shown, tick, unticked, type HoldState, type Snap, type SnapTake } from "./holdRules";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)", RED = "#ff4d5e", GREEN = "#3dffae";

/* ---- J's held answers, kept in this browser ---- */
const readNow = (): HoldState => (typeof window === "undefined" ? { held: {}, snaps: {} } : readHold(localStorage.getItem(HOLD_KEY)));
export const useHold = create<{ s: HoldState; set: (f: (s: HoldState) => HoldState) => void }>()((set, get) => ({
  s: readNow(),
  set: (f) => { const n = f(get().s); if (n === get().s) return; set({ s: n }); try { localStorage.setItem(HOLD_KEY, JSON.stringify(n)); } catch { /* this visit */ } },
}));
if (typeof window !== "undefined") window.addEventListener("storage", (e) => { if (e.key === HOLD_KEY) useHold.setState({ s: readNow() }); });

const timeOf = (x: Slide) => { const t = Date.parse(x.kind === "round" ? x.r.at ?? "" : x.d.asked || x.d.askedAt); return Number.isFinite(t) ? t : 0; };
export function snapOf(s: Slide): Snap {
  const chat = s.chat ? productNow(s.chat) : null;
  return {
    id: s.id, kind: s.kind, title: s.title, who: s.who, emoji: chat?.emoji ?? "", at: timeOf(s),
    takes: takesOf(s).map(({ o, t }) => ({ key: o.key, label: o.label, name: t.name, url: t.url, vkey: verdictKey(s, o.key), ...(o.clip ? { clip: o.clip } : {}), ...(o.desc ? { desc: o.desc } : {}) })),
  };
}

/** What the sandbox's prompt is about now (the selected member's prompt). */
function promptUrl(): string {
  const sb = useSandbox.getState();
  return sb.selected === "main" ? sb.main ?? "" : sb.guests.find((g) => g.id === sb.selected)?.url ?? sb.main ?? "";
}

export function SandQuestions({ look, play, equip }: { equip: (item: HeldItem) => boolean; look: (id: string) => void; /** a member of the sandbox does a clip now */ play: (id: string, clip: string) => void }) {
  const { slides, reached } = useSlides();
  const S = useHold((x) => x.s), setS = useHold.getState().set;
  const guests = useSandbox((s) => s.guests), main = useSandbox((s) => s.main);
  const live = React.useMemo(() => slides.map(snapOf).filter((x) => x.takes.length), [slides]);
  React.useEffect(() => { if (live.length) setS((s) => remember(s, live, Date.now())); }, [live, setS]);
  const [now] = React.useState(() => Date.now());
  const list = React.useMemo(() => shown(S, live, now), [S, live, now]);
  const finishedList = React.useMemo(() => done(S, now), [S, now]);
  const [showDone, setShowDone] = React.useState(false);
  const [only, setOnly] = React.useState<string | null>(null);
  const [find, setFind] = React.useState("");
  const [open, setOpen] = React.useState<{ q: string; key: string } | null>(null);
  const [said, setSaid] = React.useState("");
  const qs = showDone ? finishedList.map((snap) => ({ snap, back: false })) : list;
  const here = (url: string) => (main && sameUrl(main, url) ? "main" : guests.find((g) => sameUrl(g.url, url))?.id ?? null);
  const bySlide = React.useMemo(() => new Map(slides.map((s) => [s.id, s])), [slides]);

  /* the camera turn and the prompt's focus still to come: the newest press wins, and both go when this closes */
  const lookT = React.useRef(0), focusT = React.useRef(0);
  React.useEffect(() => () => { window.clearTimeout(lookT.current); window.clearTimeout(focusT.current); }, []);

  /* an animation pressed: it comes into the world (or the camera turns to it) and plays its own clip; its info opens */
  const show = (snap: Snap, t: SnapTake) => {
    window.clearTimeout(lookT.current);
    setOpen({ q: snap.id, key: t.key });
    const item = questionItem(t);
    if (item && equip(item)) return;
    const sb = useSandbox.getState();
    let id = here(t.url);
    if (!id) id = sb.add({ name: t.name, url: t.url });
    else sb.select(id);
    if (!id) { setSaid("No sandbox is open to bring it into."); return; }
    const at = id;
    if (t.clip) play(at, t.clip);
    lookT.current = window.setTimeout(() => look(at), here(t.url) ? 0 : 900);
  };
  const promptChip = (snap: Snap, t?: SnapTake) => {
    const url = promptUrl();
    if (!url) { setSaid("No sandbox prompt to put it in."); return; }
    useMentions.getState().add(promptKey(url), { what: chipWhat(snap), kind: "question", size: "", where: "", icon: snap.emoji || "❓", line: chipLine(snap, t) });
    const pn = usePanels.getState();
    pn.load();
    if (!pn.open.includes("take")) pn.flip("take");
    window.clearTimeout(focusT.current);
    focusT.current = window.setTimeout(() => (document.querySelector("[data-sandbox-prompt-words]") as HTMLTextAreaElement | null)?.focus(), 80);
    setSaid(`${snap.emoji || "❓"} ${snap.who}: in the prompt`);
  };
  /* the tick: the only thing that lets an answer go */
  const setTick = async (snap: Snap, t: SnapTake, on: boolean) => {
    setS((s) => tick(s, snap.id, t.key, on, Date.now()));
    if (!on) { setSaid(`${t.key.toUpperCase()} unticked: held here again`); return; }
    const h = useHold.getState().s.held[holdKey(snap.id, t.key)] ?? {};
    const why = h.level || h.score
      ? await sendVerdict(t.vkey, t.key, h.level ?? "again", "", { answer: false, ...(h.score ? { score: h.score } : {}) })
      : await postPress({ kind: "note", target: snap.id, text: checkedNote(snap, t) });
    if (why) { setSaid(`Ticked; ${why}`); return; }
    setS((s) => markSent(s, snap.id, t.key));
    const after = useHold.getState().s;
    if (!finished(after, snap)) { setSaid(`${t.key.toUpperCase()} ticked and sent. ${snap.takes.filter((x) => !isTicked(after, snap.id, x.key)).length} left on this question.`); return; }
    /* every take ticked: the round's picks close it in the Builder too */
    const slide = bySlide.get(snap.id), picks = picksOf(after, snap);
    let closing = "";
    if (slide && picks.length) for (const p of slide.kind === "round" && isMultiSet(slide.r) ? picks : picks.slice(0, 1)) closing = (await chooseIn(slide, p.key)) || closing;
    setSaid(closing ? `Finished; ${closing}` : `Finished: "${snap.title}" is done${picks.length ? `, ${picks.map((p) => p.key.toUpperCase()).join(", ")} picked` : ""}.`);
  };

  if (!reached && !list.length) return <p style={{ color: DIM }}>Reading the chats… (the Helper on this PC gives them)</p>;
  /* 🧺 LEFTOVERS (❓ SANDQ's Not done: hundreds of animation icons, no search): one box narrows both lists */
  const words = find.trim().toLowerCase();
  const hit = (s: string | undefined) => !!s && s.toLowerCase().includes(words);
  const takeHit = (snap: (typeof qs)[number]["snap"], t: (typeof qs)[number]["snap"]["takes"][number]) => !words || hit(snap.title) || hit(snap.who) || hit(t.name) || hit(t.label) || hit(t.key);
  const qsShown = words ? qs.filter(({ snap }) => snap.takes.some((t) => takeHit(snap, t))) : qs;
  const shelf = qsShown.filter((x) => !only || x.snap.id === only);
  const left = unticked(S, list);
  const openSnap = open ? qs.find((x) => x.snap.id === open.q)?.snap ?? S.snaps[open.q] : undefined;
  const openTake = openSnap?.takes.find((t) => t.key === open?.key);
  return (
    <div data-sandui-sand-questions={list.length} data-sandq-left={left} className="flex h-full min-h-0 flex-col gap-2">
      <style>{CSS}</style>
      <div className="flex items-center gap-2" style={{ color: DIM }}>
        <span className="min-w-0 flex-1">{showDone ? `${finishedList.length} finished` : list.length ? `${list.length} ${list.length === 1 ? "question" : "questions"} · ${left} ${left === 1 ? "animation waits" : "animations wait"} for your tick: nothing leaves until you tick it` : "No questions with models or animations are waiting."}</span>
        <input type="search" data-sandq-search="" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find…" aria-label="Find a question or animation" className="shrink-0 rounded-md px-2" style={{ ...btn, width: 120 }} />
        <button type="button" data-sandq-finished-list="" aria-pressed={showDone} onClick={() => { setShowDone((v) => !v); setOnly(null); setOpen(null); }} className="tactile shrink-0 rounded-md px-2" style={btn}>{showDone ? "Waiting" : `✓ Finished (${finishedList.length})`}</button>
      </div>
      <div className="flex min-h-0 flex-1 gap-2">
        {/* the questions, apart from the animations */}
        <section aria-label="Questions" data-sandq-questions={qs.length} className="flex min-h-0 flex-col gap-1.5" style={{ width: "42%", minWidth: 0, overflowY: "auto" }}>
          <b style={{ fontSize: 11, color: DIM, letterSpacing: ".04em" }}>QUESTIONS</b>
          {qsShown.map(({ snap, back }) => {
            const n = snap.takes.length, ticked = snap.takes.filter((t) => isTicked(S, snap.id, t.key)).length, on = only === snap.id;
            return (
              <div key={snap.id} role="button" tabIndex={0} data-sandui-question={snap.id} data-sandq-back={back ? "" : undefined} aria-pressed={on}
                onClick={() => setOnly(on ? null : snap.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOnly(on ? null : snap.id); } }}
                className="flex flex-col gap-1 rounded-md" style={{ padding: 7, cursor: "pointer", background: on ? "rgba(127,232,255,.1)" : "rgba(255,255,255,.04)", border: `1px solid ${on ? "#7fe8ff88" : EDGE}` }}>
                <span className="flex items-start gap-1.5">
                  <span data-sandq-chat={snap.who} title={snap.who} className="inline-flex shrink-0 items-center gap-1 rounded-full" style={{ padding: "0 6px", fontSize: 11, color: INK, background: "rgba(255,225,77,.14)", border: "1px solid #ffe14d66" }}><span aria-hidden>{snap.emoji || "❓"}</span><span className="max-w-[90px] truncate">{snap.who}</span></span>
                  <button type="button" data-sandq-prompt={snap.id} onClick={(e) => { e.stopPropagation(); promptChip(snap); }} title="Ask about it: its chat's icon goes in the sandbox's prompt as a chip" className="tactile ml-auto shrink-0 rounded-md px-1.5" style={{ ...btn, height: 20 }}>💬</button>
                </span>
                <span style={{ fontSize: 12.5, fontWeight: 700 }}>{snap.title}</span>
                <span style={{ color: DIM, fontSize: 11 }}>{n} {n === 1 ? "animation" : "animations"} · {ticked} ticked{back ? " · back: the Builder closed it, it is still yours to finish" : ""}</span>
              </div>
            );
          })}
        </section>
        {/* the animations, every one in one place */}
        <section aria-label="Animations" data-sandq-animations="" className="flex min-h-0 flex-1 flex-col gap-1.5" style={{ minWidth: 0, overflowY: "auto" }}>
          <b style={{ fontSize: 11, color: DIM, letterSpacing: ".04em" }}>ANIMATIONS{only ? ` · ${S.snaps[only]?.title ?? ""}` : ""}</b>
          <div className="flex flex-wrap gap-1.5">
            {shelf.flatMap(({ snap }) => snap.takes.filter((t) => takeHit(snap, t)).map((t) => {
              const h = S.held[holdKey(snap.id, t.key)] ?? {}, ok = !!h.checked, isOpen = open?.q === snap.id && open.key === t.key, inWorld = !!here(t.url);
              const mark = h.level === "pick" ? GREEN : h.score ? (h.score <= 4 ? "#ff8a8a" : "#ffd166") : "transparent";
              return (
                <div key={`${snap.id}:${t.key}`} className="sandq-take relative" data-sandq-ticked={ok ? "1" : "0"} data-sandq-held={h.level ?? ""}>
                  <button type="button" data-sandui-take={t.name} data-sandq-take={`${snap.id}:${t.key}`} data-in-sandbox={inWorld ? "" : undefined} aria-pressed={isOpen}
                    onClick={() => show(snap, t)} title={`${snap.emoji || "❓"} ${t.key.toUpperCase()} ${t.label}: press to bring it in and play it`}
                    className="tactile grid place-items-center rounded-lg" style={{ width: 46, height: 46, color: INK, background: isOpen ? "rgba(127,232,255,.18)" : "rgba(10,8,26,.7)", border: `1px solid ${inWorld ? "#7fe8ff88" : EDGE}`, cursor: "pointer", lineHeight: 1 }}>
                    <span aria-hidden style={{ fontSize: 17 }}>{t.clip ? "🎬" : "🧊"}</span>
                    <b style={{ fontSize: 10 }}>{t.key.toUpperCase()}</b>
                  </button>
                  {mark !== "transparent" ? <span aria-hidden style={{ position: "absolute", left: 3, top: 3, width: 7, height: 7, borderRadius: 9, background: mark }} /> : null}
                  {/* the check box: on hover only (a ticked one keeps a small tick) */}
                  <button type="button" role="checkbox" aria-checked={ok} data-sandq-tick={`${snap.id}:${t.key}`} aria-label={`${ok ? "Untick" : "Tick"} ${t.key.toUpperCase()} ${t.label}: ${ok ? "back to held" : "finished, send it"}`}
                    onClick={() => void setTick(snap, t, !ok)} title={ok ? "Ticked: sent. Untick to hold it again" : "Tick: finished (or checked for testing); only now does it go to the coordinator"}
                    className="sandq-box grid place-items-center rounded" style={{ position: "absolute", right: -4, top: -4, width: 17, height: 17, fontSize: 11, fontWeight: 900, color: "#04121c", background: ok ? GREEN : "#fff", border: `1px solid ${ok ? GREEN : RED}`, cursor: "pointer" }}>{ok ? "✓" : ""}</button>
                </div>
              );
            }))}
          </div>
          {openSnap && openTake ? <TakeInfo snap={openSnap} t={openTake} S={S} inWorld={!!here(openTake.url)} show={() => show(openSnap, openTake)} chip={() => promptChip(openSnap, openTake)} tickIt={(on) => void setTick(openSnap, openTake, on)} /> : <p style={{ color: DIM, margin: 0, fontSize: 11.5 }}>Press an animation: it comes into this sandbox and plays; what it is shows here.</p>}
          {said ? <span role="status" data-sandq-said="" style={{ color: "#b8f5c8", fontSize: 11.5 }}>{said}</span> : null}
        </section>
      </div>
    </div>
  );
}

/** One animation's info, shown only once it is pressed: what it is, its held answer, its tick. */
function TakeInfo({ snap, t, S, inWorld, show, chip, tickIt }: { snap: Snap; t: SnapTake; S: HoldState; inWorld: boolean; show: () => void; chip: () => void; tickIt: (on: boolean) => void }) {
  const h = S.held[holdKey(snap.id, t.key)] ?? {}, ok = !!h.checked;
  const set = useHold.getState().set;
  return (
    <div data-sandq-info={`${snap.id}:${t.key}`} className="flex flex-col gap-1.5 rounded-md" style={{ padding: 8, background: "rgba(255,255,255,.04)", border: `1px solid ${ok ? `${GREEN}88` : EDGE}` }}>
      <span><b style={{ fontSize: 12.5 }}>{t.key.toUpperCase()} {t.label}</b> <span style={{ color: DIM }}>· {t.name}{t.clip ? ` · plays ${t.clip}` : ""}</span></span>
      {t.desc ? <span style={{ color: DIM, fontSize: 11.5 }}>{t.desc}</span> : null}
      <span style={{ color: DIM, fontSize: 11 }}>For {snap.emoji || "❓"} {snap.who}: {snap.title}</span>
      <div className="flex flex-wrap items-center gap-1">
        <button type="button" data-sandui-look={inWorld ? t.name : undefined} data-sandui-bring={inWorld ? undefined : t.name} onClick={show} className="tactile rounded-md px-1.5" style={btn}>{inWorld ? "▶ Play it again" : "⤓ Bring in"}</button>
        <button type="button" data-sandq-prompt-take={t.key} onClick={chip} title="Ask about it: its chat's icon goes in the sandbox's prompt as a chip" className="tactile rounded-md px-1.5" style={btn}>💬 Ask about it</button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5" style={{ opacity: ok ? 0.55 : 1 }}>
        <RateTen score={h.score} onRate={(n) => set((s) => hold(s, snap.id, t.key, { score: n }))} disabled={ok} size="tiny" label={t.key.toUpperCase()} />
      </div>
      <label className="flex items-center gap-1.5" style={{ fontSize: 11.5, cursor: "pointer", color: ok ? GREEN : INK }}>
        <input type="checkbox" data-sandq-tick-info={t.key} checked={ok} onChange={(e) => tickIt(e.target.checked)} />
        {ok ? (h.sent ? "Finished: sent to the coordinator" : "Finished: sending…") : h.level || h.score ? "Held here. Tick when it is finished (or checked for testing) to send it" : "Tick when it is finished or checked for testing"}
      </label>
    </div>
  );
}

const btn: React.CSSProperties = { height: 24, fontSize: 11.5, color: INK, background: "rgba(255,255,255,.07)", border: `1px solid ${EDGE}`, cursor: "pointer" };
/* the box shows on hover; a take with no tick glows red on hover */
const CSS = `
.sandq-take .sandq-box{opacity:0;transition:opacity .12s}
.sandq-take:hover .sandq-box,.sandq-take:focus-within .sandq-box,.sandq-take[data-sandq-ticked="1"] .sandq-box{opacity:1}
.sandq-take[data-sandq-ticked="0"]:hover>button:first-child{box-shadow:0 0 0 1px ${RED},0 0 14px 3px rgba(255,60,80,.6)}
.sandq-take[data-sandq-ticked="1"] .sandq-box{transform:scale(.8)}
`;
