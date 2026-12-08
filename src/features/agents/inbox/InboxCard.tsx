"use client";
/**
 * 📨 INBOX: THE DEFAULT CARDS (J, 21 Nov 2026: "I would like to see how these questions would come up, then im
 * going to try and import that as an interface and create messages how i want to receive them").
 *
 * A coordinator's message as it arrives in the Builder: first the Since block (what landed since J's last message
 * and is not yet told), then each question whole: who asks and when, the question, What / Why / How, every option
 * with what it gives and the coordinator's pick marked, and a line to type an answer or ask for new options.
 *
 * Built to be picked onto a board (the top bar's pick, `studio/interface/pick`): plain parts only, words as words
 * (no canvas, no pictures of text), and every part names itself with its own `data-inbox-part` on its own line, so
 * the code index ties each one to the line that draws it and J can move, size and rename them there.
 *
 * A press answers through the Helper's `POST /lanes/answer` (the same door as the panes' questions); asking for
 * new options goes to `POST /lanes/ask`.
 */
import * as React from "react";
import { sendPicturesAfter, useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import { ANSWER_URL, ASK_URL } from "../Decisions";
import { STATE_COLOUR, ageOf, carriedWords, isMultiSet, pictureKind, pictureUrl, whenOf, type Decision, type PictureRound } from "../lanes";
import { SafePicture, hoverTake } from "../RoundSwap";
import { partsOf, useCardDesign, type CardPart } from "./design";
import { HELPER_ORIGIN } from "../context";
import { dismissQuestion, undoDismiss, useDismissed } from "./dismiss";
import { sinceParts, type SinceLine } from "./inbox";
import { VerdictButtons } from "@/features/verdict/VerdictButtons";
import { pickAnswer } from "@/features/verdict/verdictRules";
import { clamp2 } from "@/features/verdict/OptionCard";
import { useBoardLook } from "./BoardLookBar";
import { sizesOf } from "./qboardLook";
import { modelTake, picksAnswer, togglePick } from "../shownOption";

const INK = "#f6f1ff", SOFT = "#d9d0ee", DIM = "#a9b6c8", BLUE = "#9fe3ff";
const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const LIVE_BUILDER = "https://polio-two.vercel.app";

type Reply = { ok: true } | { ok: false; says: string };
async function send(url: string, body: Record<string, string>): Promise<Reply> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 4000);
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    return r.ok && j?.ok ? { ok: true } : { ok: false, says: `Not sent: ${j?.error ?? `the Helper answered ${r.status}`}.` };
  } catch {
    return { ok: false, says: window.location.origin === LIVE_BUILDER ? "Not sent: the Helper isn't running. Start it, then press again." : "Not sent: the Helper takes answers from the live Builder only, while it runs." };
  } finally { clearTimeout(timer); }
}

const card: React.CSSProperties = { boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 8, padding: "12px 13px", borderRadius: 14, background: "#161126", border: "1px solid rgba(255,255,255,.2)", color: INK, fontFamily: mono };
const field: React.CSSProperties = { boxSizing: "border-box", minWidth: 0, flex: 1, height: 28, padding: "0 10px", borderRadius: 8, border: "1px solid rgba(255,255,255,.28)", background: "rgba(0,0,0,.5)", color: "#fff", font: `12px ${mono}` };
const small: React.CSSProperties = { height: 28, padding: "0 12px", borderRadius: 8, fontSize: 11.5, fontWeight: 700, color: INK, background: "rgba(255,255,255,.14)", border: "1px solid rgba(255,255,255,.3)" };

/** The first part of every message: what landed since J's last message, newest first; what he was told folds under it. */
export function SinceCard({ untold, told, folded = false }: { untold: SinceLine[]; told: SinceLine[]; folded?: boolean }) {
  const [older, setOlder] = React.useState(false);
  const line = (l: SinceLine, i: number, isNew: boolean) => {
    const p = sinceParts(l.text);
    return (
      <li key={i} data-inbox-since-line={isNew ? "new" : "told"} className="flex flex-col gap-0.5" style={{ padding: "6px 9px", borderRadius: 9, background: isNew ? "rgba(61,255,174,.09)" : "rgba(255,255,255,.05)", borderLeft: `3px solid ${isNew ? STATE_COLOUR.done : "rgba(255,255,255,.25)"}` }}>
        {p.when ? <span style={{ fontSize: 10.5, color: DIM }}>{p.when}</span> : null}
        <span style={{ fontSize: 12, lineHeight: 1.35, color: isNew ? INK : SOFT, overflowWrap: "anywhere" }}>{p.words}</span>
      </li>
    );
  };
  const shown = folded ? untold.slice(0, 3) : untold;
  return (
    <section
      data-inbox-card="since"
      aria-label="Since your last message"
      style={{ ...card, borderColor: untold.length ? STATE_COLOUR.done : "rgba(255,255,255,.2)" }}
    >
      <header
        data-inbox-part="since-head"
        data-label="Since head"
        className="flex items-baseline gap-2"
      >
        <b style={{ fontSize: 13, color: "#fff" }}>Since your last message</b>
        <span data-inbox-since-count={untold.length} style={{ fontSize: 11, color: untold.length ? STATE_COLOUR.done : DIM }}>{untold.length ? `${untold.length} not yet told` : "nothing new"}</span>
      </header>
      {shown.length ? (
        <ul
          data-inbox-part="since-new"
          data-label="Not yet told"
          className="m-0 flex list-none flex-col gap-1 p-0"
        >
          {shown.map((l, i) => line(l, i, true))}
        </ul>
      ) : <p data-inbox-part="since-none" data-label="Nothing new" className="m-0" style={{ fontSize: 12, color: SOFT }}>Nothing has landed since you were last told.</p>}
      {folded && untold.length > shown.length ? <span style={{ fontSize: 11, color: DIM }}>and {untold.length - shown.length} more under Since</span> : null}
      {!folded && told.length ? (
        <div
          data-inbox-part="since-told"
          data-label="Told already"
          className="flex flex-col gap-1"
        >
          <button type="button" data-inbox-told-toggle="" aria-expanded={older} className="self-start underline" style={{ fontSize: 11.5, color: BLUE }} onClick={() => setOlder((o) => !o)}>{older ? "Hide what you were told" : `Told already · ${told.length}`}</button>
          {older ? <ul className="m-0 flex list-none flex-col gap-1 p-0">{told.map((l, i) => line(l, i, false))}</ul> : null}
        </div>
      ) : null}
    </section>
  );
}

/**
 * 🧩 SETPICK 2 (J, 26 Nov: picture rounds in Questions & guides): one open picture round as a card of the same make:
 * the chat it belongs to in its colour, the round's question, a small strip of its option pictures, and Open, which
 * shows it in the round view (its sets and all). Choosing there takes it off this list.
 */
export function RoundCard({ r, who, colour, base, now, onOpen }: { r: PictureRound; who: string; colour: string; base: string; now: number; onOpen: () => void }) {
  const pics = r.options.filter((o) => pictureKind(o.picture) === "image");
  const done = r.sets.filter((x) => x.chosen).length;
  return (
    <article data-inbox-card="round" data-inbox-round={r.id} aria-label={`Picture round: ${r.title}`} style={{ ...card, borderColor: colour }}>
      <header data-inbox-part="from" data-label="Who asks" className="flex flex-wrap items-baseline gap-x-2" style={{ fontSize: 11 }}>
        <b data-inbox-round-who="" style={{ color: colour }}>{who || r.lane || "a chat"}</b>
        <span style={{ color: DIM }}>asks · picture round · {r.options.length} pictures{r.at ? ` · ${whenOf(r.at)} (${ageOf(r.at, now)} ago)` : ""}</span>
      </header>
      <h3 data-inbox-part="question" data-label="Question" className="m-0 font-bold" style={{ fontSize: 15, lineHeight: 1.25, color: "#fff", overflowWrap: "anywhere" }}>{r.title}</h3>
      {isMultiSet(r) ? <p data-inbox-round-sets="" className="m-0" style={{ fontSize: 11.5, color: SOFT }}><b style={{ color: "#fff" }}>{done} of {r.sets.length} chosen</b> · one choice in each set</p> : null}
      {pics.length ? (
        <button type="button" data-inbox-round-strip={pics.length} aria-label={`Open the round: ${r.title}`} title="Open the round" onClick={onOpen} className="flex gap-1 overflow-x-auto p-0 text-left" style={{ background: "none", border: 0, scrollbarWidth: "none", cursor: "pointer" }}>
          {pics.map((o) => <SafePicture key={o.key} src={pictureUrl(base, o.picture)} alt={o.label} style={{ display: "block", flex: "0 0 auto", width: 96, height: 64, objectFit: "cover", borderRadius: 6, background: "#000", border: `1px solid ${r.pick === o.key ? STATE_COLOUR.done : "rgba(255,255,255,.2)"}` }} />)}
        </button>
      ) : null}
      <button type="button" data-inbox-round-open={r.id} onClick={onOpen} className="self-start rounded-md font-black" style={{ padding: "4px 12px", fontSize: 12, color: "#04121c", background: "#fff" }}>Open ▸</button>
    </article>
  );
}

/** One question whole, answerable where it stands. `who` is the chat it is about, as J reads it. */
export function QuestionCard({ d, who, colour, now, onAnswered, base = "", onPicture }: { d: Decision; who: string; colour: string; now: number; onAnswered: (d: Decision, answer: string) => void; /** 🔠 QBOARD: the picture folder, for each option's thumbnail. */ base?: string; /** 🔠 QBOARD: a press on a thumbnail or a cube opens the question in the workspace. */ onPicture?: () => void }) {
  /* 🔠 QBOARD (J, 1 Dec: "too many words on small font"): J's text size, spacing and density; What / Why / How behind "more". */
  const look = useBoardLook();
  const z = sizesOf(look);
  const [more, setMore] = React.useState(false);
  const full = look.detail === "full" || more;
  const [busy, setBusy] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const [text, setText] = useDraft(`inbox:${d.id}`);
  /* 🖼 PROMPTPICS3: pictures pasted on the line go after the answer (or the ask for new options), to its chat. */
  const pp = usePromptPictures(text, setText, `inbox:${d.id}`);
  const [tweak, setTweak] = React.useState(false);
  const [askedFor, setAskedFor] = React.useState(d.ask);
  /* 📄 PAPERVIEW2 (J picked 3 of 4 on modelbench-q1 and one arrived): a question takes several unless it says `multi: false`. */
  const multi = d.multi !== false;
  const [picks, setPicks] = React.useState<string[]>([]);
  const press = async (answer: string) => {
    if (busy || !answer.trim()) return;
    setBusy(true); setSaid("");
    const r = tweak ? await send(ASK_URL, { id: d.id, ask: answer }) : await send(ANSWER_URL, { id: d.id, answer });
    setBusy(false);
    if (!r.ok) { setSaid(r.says); return; }
    const late = await sendPicturesAfter(pp, d.owner ?? d.id, `Pictures with J's ${tweak ? "ask for new options on" : "answer to"} "${d.question}": ${answer.trim()}`);
    if (late) setSaid(late);
    setText("");
    if (tweak) { setAskedFor(answer.trim()); setTweak(false); } else onAnswered(d, answer.trim());
  };
  const pick = d.options.find((o) => o.pick);
  /* Piece two: the parts in J's own order (the default until he keeps one from a board), a part he left off not drawn. */
  const design = useCardDesign((s) => s.design);
  const shown = partsOf(design);
  const at = (p: CardPart): React.CSSProperties => (shown.includes(p) ? { order: shown.indexOf(p) } : { display: "none" });
  /* 💬 QHUB4 Part 4 (J, 29 Nov 06:56: "should be able to delete questions here"): Delete hides it at once, Undo for a
     few seconds, then a delete press asks the coordinator to close it (with a backup). */
  const gone = useDismissed((x) => !!x.hidden[d.id]), waiting = useDismissed((x) => !!x.waiting[d.id]);
  if (gone && !waiting) return null;
  if (gone) return (
    <p data-inbox-deleted={d.id} className="m-0 flex items-center gap-2" style={{ fontSize: 12, color: SOFT }}>
      Deleted “{d.question.slice(0, 60)}”
      <button type="button" data-inbox-undo={d.id} onClick={() => undoDismiss(d.id)} style={{ ...small, flex: "none" }}>Undo</button>
    </p>
  );
  return (
    <article
      data-inbox-card="question"
      data-inbox-question={d.id}
      data-inbox-design={design ? "mine" : "default"}
      data-inbox-order={shown.join()}
      aria-label={`Question: ${d.question}`}
      data-qboard-detail={full ? "full" : "question"}
      style={{ ...card, padding: z.pad, gap: z.gap, lineHeight: z.line, borderColor: colour, opacity: busy ? 0.75 : 1 }}
    >
      <header
        data-inbox-part="from"
        data-label="Who asks"
        className="flex flex-wrap items-baseline gap-x-2"
        style={{ fontSize: z.fs(11), ...at("from") }}
      >
        <b style={{ color: colour }}>{who || d.about || "the coordinator"}</b>
        <span style={{ color: DIM }}>{carriedWords(d, who) || "asks"}{d.asked ? ` · ${whenOf(d.asked)} (${ageOf(d.asked, now)} ago)` : ""}</span>
      </header>
      <h3
        data-inbox-part="question"
        data-label="Question"
        className="m-0 font-bold"
        style={{ fontSize: z.fs(15), lineHeight: Math.min(z.line, 1.35), color: "#fff", overflowWrap: "anywhere", ...at("question") }}
      >
        {d.question}
      </h3>
      {(d.what || d.why || d.how || d.context) && look.detail !== "full" ? (
        <button type="button" data-qboard-more={d.id} aria-expanded={more} onClick={() => setMore((m) => !m)} className="self-start underline" style={{ fontSize: z.fs(11.5), color: BLUE, order: shown.includes("question") ? shown.indexOf("question") : 0 }}>{more ? "less ▴" : "more ▾ (what, why, how)"}</button>
      ) : null}
      {full && (d.what || d.why || d.how) ? (
        <dl
          data-inbox-part="whole"
          data-label="What, why, how"
          className="m-0 grid gap-x-2 gap-y-1"
          style={{ gridTemplateColumns: "3.2em 1fr", fontSize: z.fs(12), lineHeight: z.line, color: SOFT, ...at("whole") }}
        >
          {d.what ? <><dt className="font-bold text-white">What</dt><dd data-inbox-part="what" data-label="What" className="m-0">{d.what}</dd></> : null}
          {d.why ? <><dt className="font-bold text-white">Why</dt><dd data-inbox-part="why" data-label="Why" className="m-0">{d.why}</dd></> : null}
          {d.how ? <><dt className="font-bold text-white">How</dt><dd data-inbox-part="how" data-label="How" className="m-0">{d.how}</dd></> : null}
        </dl>
      ) : null}
      {full && d.context ? <details data-inbox-part="background" data-label="Background" style={{ fontSize: z.fs(12), color: SOFT, ...at("background") }}><summary className="cursor-pointer" style={{ color: BLUE }}>Background</summary><p className="m-0 mt-1 whitespace-pre-wrap">{d.context}</p></details> : null}
      <div
        data-inbox-part="options"
        data-label="Options"
        className="flex flex-col"
        style={{ gap: Math.max(4, z.gap - 3), ...at("options") }}
      >
        {d.options.map((o) => { const img = base && pictureKind(o.picture ?? "") === "image" ? pictureUrl(base, o.picture!) : ""; const take = modelTake(o, HELPER_ORIGIN); return (
          <div
            key={o.key}
            data-inbox-option={o.key}
            {...hoverTake(o)}
            data-pick={o.pick ? "1" : undefined}
            aria-label={`Option ${o.key.toUpperCase()}: ${o.label}`}
            className="flex flex-wrap items-center gap-2"
            style={{ minHeight: z.rowH, boxSizing: "border-box", padding: look.density === "roomy" ? "8px 10px" : "4px 8px", borderRadius: 10, background: o.pick ? "rgba(61,255,174,.1)" : "rgba(255,255,255,.06)", border: `1px solid ${o.pick ? STATE_COLOUR.done : "rgba(255,255,255,.18)"}` }}
          >
            {/* 🔠 QBOARD (J: "the images and the models should open in the workspace"): one small picture at most; a press opens it there. */}
            {img || take ? (
              <button type="button" data-qboard-thumb={o.key} data-qboard-thumb-kind={img ? "picture" : "model"} disabled={!onPicture} onClick={onPicture} title={onPicture ? "Open it in the workspace" : o.label} aria-label={`Open ${o.key.toUpperCase()} in the workspace`}
                className="relative shrink-0 overflow-hidden rounded-md p-0" style={{ width: Math.round(64 * look.size), height: Math.round(40 * look.size), border: "1px solid rgba(255,255,255,.25)", background: "#000", cursor: onPicture ? "zoom-in" : "default" }}>
                {img ? <SafePicture src={img} alt={o.label} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} /> : null}
                {take ? <span aria-hidden className="absolute grid place-items-center" style={{ inset: img ? "auto 2px 2px auto" : 0, fontSize: img ? 12 : 18 }}>🧊</span> : null}
              </button>
            ) : null}
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span title={o.label} style={{ fontSize: z.fs(12.5), lineHeight: Math.min(z.line, 1.35), color: "#fff", ...clamp2 }}><b>{o.key.toUpperCase()}</b> {o.label}{o.pick ? <span data-inbox-pick="" data-label="Pick mark" className="ml-1.5 rounded-full px-1.5 font-bold" style={{ fontSize: 10, color: "#04140b", background: STATE_COLOUR.done }}>pick</span> : null}</span>
              {o.desc && full ? <span data-inbox-gives="" data-label="What it gives" title={o.desc} style={{ fontSize: z.fs(11), lineHeight: z.line, color: SOFT, ...clamp2 }}>{o.desc}</span> : null}
            </span>
            <VerdictButtons question={d.id} option={o.key} answer={!multi} disabled={busy} pickAttrs={{ "data-inbox-choose": o.key }} toggle={multi ? { on: picks.includes(o.key), flip: () => setPicks((p) => togglePick(p, o.key)) } : undefined} onSent={(l, w) => { if (l === "pick") onAnswered(d, pickAnswer(o.key, w)); }} />
          </div>
        ); })}
        {multi && picks.length ? <button type="button" data-inbox-send-picks={picksAnswer(picks, d.options.map((o) => o.key))} disabled={busy} onClick={() => { setTweak(false); void press(picksAnswer(picks, d.options.map((o) => o.key))); }} className="self-start rounded-md font-black" style={{ padding: "4px 14px", fontSize: 12.5, color: "#04121c", background: "#3dffae" }}>Choose {picksAnswer(picks, d.options.map((o) => o.key)).toUpperCase()}</button> : null}
      </div>
      {pick ? (
        <p
          data-inbox-part="pick"
          data-label="The coordinator's pick"
          className="m-0"
          style={{ fontSize: z.fs(11.5), color: STATE_COLOUR.done, ...at("pick") }}
        >
          The coordinator would pick {pick.key.toUpperCase()}: {pick.label}
        </p>
      ) : null}
      <form
        data-inbox-part="reply"
        data-label="Type an answer"
        className="flex gap-1.5"
        style={at("reply")}
        onSubmit={(e) => { e.preventDefault(); void press(text); }}
      >
        <input data-inbox-type={d.id} aria-label={tweak ? "New options, because" : `Or type an answer to: ${d.question}`} placeholder={tweak ? "New options, because…" : "Or type an answer"} value={text} onChange={(e) => setText(e.target.value)} style={field} {...pp.field} />
        <button type="submit" data-inbox-send={d.id} data-label="Send" disabled={busy || !text.trim()} style={{ ...small, flex: "none", opacity: busy || !text.trim() ? 0.5 : 1 }}>{tweak ? "Ask" : "Send"}</button>
        <button type="button" data-inbox-tweak={tweak ? "on" : "off"} aria-pressed={tweak} title="Ask the coordinator for new options instead of answering" style={{ ...small, flex: "none", whiteSpace: "nowrap", background: tweak ? BLUE : small.background, color: tweak ? "#04121c" : INK }} onClick={() => setTweak((t) => !t)}>New options</button>
        <button type="button" data-inbox-delete={d.id} title="Delete this question: Undo for a few seconds, then the coordinator closes it" style={{ ...small, flex: "none", color: "#ffc9c9" }}
          onClick={() => dismissQuestion(d.id, () => { void fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "delete", target: d.id }) }).catch(() => undefined); })}>Delete</button>
      </form>
      {pp.row ? <div data-inbox-pics={d.id} style={at("reply")}>{pp.row}</div> : null}
      {askedFor ? <p data-inbox-asked-for="" data-label="Asked for new options" className="m-0" style={{ fontSize: 11.5, color: BLUE, order: 98 }}>Asked for new options: <span style={{ color: SOFT }}>{askedFor}</span></p> : null}
      {said ? <p data-inbox-said={d.id} role="status" className="m-0" style={{ fontSize: 12, color: "#ffc9c9", order: 99 }}>{said}</p> : null}
    </article>
  );
}
