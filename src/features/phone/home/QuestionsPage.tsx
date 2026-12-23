"use client";
/**
 * 📱 PHONEBUILD: what waits on him, one option at a time in 3D: swipe the words (or ‹ ›) for the next, 1 to 10 under the
 * thumb, and nothing goes until Send for the whole round (🎚 RATESEND's rule: a 10 is the pick).
 */
import * as React from "react";
import type { ModelStage } from "../../models/viewer";
import { scoreColour } from "../../verdict/verdictRules";
import { useDrafts, setDraft } from "../../verdict/drafts";
import { sendRound, takeBack, useSentRounds } from "../../verdict/roundSend";
import { fileUrl, markAnswered, modelUrl, press, readPhone, useAnswered, usePhone } from "./data";
import { PcOffline } from "../PcOffline";
import type { HomeAsk, HomeRound } from "./homeFeed";
import { ModelView, Moves } from "./ModelView";
import { Page, back, go } from "./parts";

const TEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function Round({ r }: { r: HomeRound }) {
  const [i, setI] = React.useState(0), [said, setSaid] = React.useState(""), [busy, setBusy] = React.useState(false);
  const [ready, setReady] = React.useState<{ moves: string[]; stage: ModelStage | null }>({ moves: [], stage: null });
  const mine = useDrafts((s) => s.all[r.id]), o = r.options[i]!, d = mine?.[o.key], n = Object.keys(mine ?? {}).length;
  const turn = (by: number) => setI((x) => (x + by + r.options.length) % r.options.length);
  const from = React.useRef<{ x: number; y: number } | null>(null);
  const onReady = React.useCallback((moves: string[], stage: ModelStage | null) => setReady({ moves, stage }), []);
  const show = React.useMemo(() => (o.path ? { url: modelUrl(o.path), name: o.label, clip: o.clip } : null), [o]);
  const score = (s: number) => setDraft(r.id, o.key, d?.score === s ? (d.words ? { score: undefined } : null) : { score: s, at: Date.now() });
  const swiped = (e: React.PointerEvent) => {
    const f = from.current;
    from.current = null;
    if (f && Math.abs(e.clientX - f.x) > 40 && Math.abs(e.clientX - f.x) > Math.abs(e.clientY - f.y)) turn(e.clientX < f.x ? 1 : -1);
  };
  const send = async () => {
    setBusy(true);
    const why = await sendRound({ id: r.id, title: r.title, several: r.several });
    setBusy(false);
    if (why) setSaid(why); else back();
  };
  return (
    <Page name="round" title={r.title} right={<button type="button" className="go" data-ph-sendround="" disabled={busy || !n} onClick={() => void send()}>Send{n ? ` ${n}` : ""}</button>}>
      <div className="ph-split">
        {show ? <ModelView show={show} keep={r.id} onReady={onReady} /> : (
          <div className="ph-stage" data-ph-picture={o.key}>{o.picture ? <img src={fileUrl(o.picture)} alt={o.label} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <p style={{ padding: 12 }}>This one has no picture.</p>}</div>
        )}
        <div className="ph-side">
          <div className="ph-row" data-ph-option={o.key} style={{ touchAction: "pan-y" }} onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY }; }} onPointerCancel={() => { from.current = null; }} onPointerUp={swiped}>
            <button type="button" data-ph-prev="" aria-label="The one before" onClick={() => turn(-1)} style={{ fontSize: 24 }}>‹</button>
            <div style={{ flex: 1, minWidth: 0, textAlign: "center" }}>
              <b>{o.label}</b>
              <div className="ph-soft" data-ph-why="" style={{ overflow: "auto" }}>{o.why}</div>
              <span className="ph-soft">{i + 1} of {r.options.length}</span>
            </div>
            <button type="button" data-ph-next="" aria-label="The next one" onClick={() => turn(1)} style={{ fontSize: 24 }}>›</button>
          </div>
          {show ? <Moves {...ready} /> : null}
          <input type="text" value={d?.words ?? ""} onChange={(e) => setDraft(r.id, o.key, e.target.value || d?.score ? { words: e.target.value } : null)} aria-label="Words for this one" placeholder="Words for this one" style={{ flex: "0 0 auto" }} />
          <div className="ph-ten" role="group" aria-label="Your score">
            {TEN.map((s) => <button key={s} type="button" data-ph-score={s} aria-pressed={d?.score === s} onClick={() => score(s)} style={d?.score === s ? { background: scoreColour(s), color: "#0b0718" } : { color: scoreColour(s) }}>{s}</button>)}
          </div>
          <div className="ph-soft" data-ph-draft={n} role="status">{said || (n ? `${n} marked, not sent yet. A 10 is your pick.` : "Nothing goes until you press Send.")}</div>
        </div>
      </div>
    </Page>
  );
}

function Ask({ a }: { a: HomeAsk }) {
  const [picks, setPicks] = React.useState<string[]>([]), [text, setText] = React.useState(""), [said, setSaid] = React.useState(""), [busy, setBusy] = React.useState(false);
  const answer = [picks.join(", "), text.trim()].filter(Boolean).join(": ");
  const tick = (key: string) => setPicks((p) => (p.includes(key) ? p.filter((x) => x !== key) : a.several ? [...p, key] : [key]));
  const send = async () => {
    setBusy(true);
    const why = await press("/lanes/answer", { id: a.id, answer });
    setBusy(false);
    if (why) { setSaid(why); return; }
    markAnswered(a.id);
    back();
  };
  return (
    <Page name="ask" title={a.by || "Question"} foot={
      <>
        <div className="ph-said" role="status">{said}</div>
        <div className="ph-foot">
          <textarea rows={Math.min(4, Math.max(1, Math.ceil(text.length / 34)))} value={text} onChange={(e) => setText(e.target.value)} aria-label="Your own words" placeholder="Your own words" />
          <button type="button" className="go" data-ph-answer="" disabled={busy || !answer} onClick={() => void send()}>Send</button>
        </div>
      </>
    }>
      <div className="ph-body">
        <p style={{ fontSize: 20, fontWeight: 700, margin: "4px 0 8px" }}>{a.title}</p>
        <p className="ph-soft">{a.why}</p>
        {a.options.map((o) => (
          <button key={o.key} type="button" data-ph-choice={o.key} aria-pressed={picks.includes(o.key)} onClick={() => tick(o.key)} style={{ width: "100%", justifyContent: "flex-start", textAlign: "left", marginBottom: 8, padding: 12 }}>
            <span><b>{o.label}</b>{o.why ? <span style={{ display: "block", fontWeight: 400, fontSize: 14 }}>{o.why}</span> : null}</span>
          </button>
        ))}
      </div>
    </Page>
  );
}

export function QuestionsPage({ id }: { id: string }) {
  const { home, off } = usePhone(), answered = useAnswered((s) => s.sent), all = useDrafts((s) => s.all), gone = useSentRounds((s) => s.list), [said, setSaid] = React.useState("");
  /* The open round stays as it was opened: a read while he scores never moves it under his thumb. */
  const found = home?.rounds.find((r) => r.id === id), ask = home?.asks.find((a) => a.id === id), held = React.useRef<HomeRound | null>(null);
  if (!id) held.current = null; else if (found && held.current?.id !== id) held.current = found;
  if (id && held.current?.id === id) return <Round key={id} r={held.current} />;
  if (id && ask) return <Ask key={id} a={ask} />;
  const rounds = home?.rounds.filter((r) => !gone.some((x) => x.id === r.id)) ?? [], asks = home?.asks.filter((a) => !answered.includes(a.id)) ?? [];
  const undo = async (id: string) => { setSaid((await takeBack(id)) || "Taken back: your scores are marks again, not sent."); void readPhone(); };
  const row = (key: string, title: string, words: string) => (
    <button key={key} type="button" data-ph-round={key} onClick={() => go(`questions/${key}`)} style={{ width: "100%", justifyContent: "flex-start", textAlign: "left", marginBottom: 8, padding: 12 }}>
      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{title}<span className="ph-soft" style={{ display: "block", fontWeight: 500 }}>{words}</span></span>
    </button>
  );
  const about = (r: HomeRound) => { const n = Object.keys(all[r.id] ?? {}).length; return [`${r.options.length} to score`, r.options.some((o) => o.path) ? "3D" : "pictures", n ? `${n} marked, not sent` : ""].filter(Boolean).join(" · "); };
  return (
    <Page name="questions" title="Questions">
      <div className="ph-body">
        {off ? <div data-ph-off=""><PcOffline onRetry={() => void readPhone(true)} /></div> : !home ? <p>Reading your PC…</p> : id ? <p>That one is closed.</p> : !rounds.length && !asks.length ? <p>Nothing waits on you.</p> : null}
        {asks.map((a) => row(a.id, a.title, a.by))}
        {rounds.map((r) => row(r.id, r.title, about(r)))}
        <div className="ph-said" role="status" data-ph-tookback="">{said}</div>
        {gone.length ? <p className="ph-soft" style={{ margin: "14px 2px 8px" }}>Sent</p> : null}
        {[...gone].reverse().slice(0, 5).map((x) => <article key={x.id} className="ph-card" data-ph-sent={x.id}><p style={{ margin: "0 0 8px" }}>{x.title}<span className="ph-soft" style={{ display: "block" }}>{x.said}</span></p><button type="button" data-ph-takeback={x.id} onClick={() => void undo(x.id)}>Take it back</button></article>)}
      </div>
    </Page>
  );
}
