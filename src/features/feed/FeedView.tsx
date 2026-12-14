"use client";
/**
 * 📡 FEEDIN (J, 1 Dec 2026: "could not load, i expected this inside my builder"): the Feed, a section of the hub's mod
 * page on Home. A project filter, the creatures (each opens in the model view with its moves), and what waits on J:
 * open rounds and questions first, pictures, a 1 to 10 each (a 10 is the pick), a note and one Send. On the PC it reads and writes
 * through Polio Helper; on the laptop through the snapshot the PC's Helper sends (source.ts). The line at the top always
 * says which, and when the snapshot was taken.
 */
import * as React from "react";
import { useTextZoom } from "@/features/agents/inbox/BoardLookBar";
import { PlainOption, sameSizeGrid } from "@/features/verdict/OptionCard";
import { VerdictButtons } from "@/features/verdict/VerdictButtons";
import { SendRound } from "@/features/verdict/SendRound";
import { KEYS_HINT, rateByKey, useRateKeys } from "@/features/rounds/rateKeys";
import { Box, Check, Play, RefreshCw } from "lucide-react";
import { Inspiration, readRefs, useRefs } from "./Inspiration";
import { creatureWord, FEED_PROJECTS, refCreature, statusLine, type FeedItem, type FeedOption, type FeedState } from "./feedData";
import { usePreview } from "@/features/agents/coordpanel/files/data";
import { FirstPersonCard } from "@/features/hub/FirstPerson";
import { useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import { answerWithPictures } from "@/features/agents/panel/inlineTokens";
import { postPress } from "@/features/markup/MarkupLayer";
import { useFloatNote } from "@/features/agents/park/floatNotes";
import { openModel, pcModel, pcPicture, refreshFeed, saveAnswer, snapFile, useFeed, useSnap } from "./source";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)", WARN = "#ffb547", GOOD = "#3dffae";
const SANS = "Inter, system-ui, sans-serif";
const btn: React.CSSProperties = { cursor: "pointer", height: 28, padding: "0 10px", borderRadius: 7, border: `1px solid ${EDGE}`, background: "transparent", color: INK, font: `700 12px ${SANS}`, display: "inline-flex", alignItems: "center", gap: 5 };

/** A creature tile from the PC's files (the mod page fills these). */
export type PcCreature = { id: string; name: string; note: string; url: string | null; picture: string | null };

/** A picture: the Helper's address on the PC, or a file on the snapshot branch read with the key. */
function Pic({ src, snap, alt }: { src: string; snap: boolean; alt: string }) {
  const [url, setUrl] = React.useState(snap ? "" : src);
  React.useEffect(() => { if (!snap) { setUrl(src); return; } let live = true; void snapFile(src, "image/png").then((u) => { if (live) setUrl(u); }); return () => { live = false; }; }, [src, snap]);
  const [zoom, setZoom] = React.useState(false);
  if (!url) return <span data-feed-pic="0" style={{ display: "grid", placeItems: "center", aspectRatio: "16 / 10", background: "rgba(0,0,0,.35)", color: DIM, font: `500 11px ${SANS}` }}>{snap ? "Picture loading…" : "No picture"}</span>;
  return (
    <>
      <img data-feed-pic="1" src={url} alt={alt} onClick={() => setZoom(true)} style={{ display: "block", width: "100%", aspectRatio: "16 / 10", objectFit: "contain", background: "rgba(0,0,0,.35)", cursor: "zoom-in" }} />
      {zoom ? <div data-feed-zoom="" onClick={() => setZoom(false)} style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(0,0,0,.86)", display: "grid", placeItems: "center", padding: 16, cursor: "zoom-out" }}><img src={url} alt={alt} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} /></div> : null}
    </>
  );
}

/**
 * 📡 FEEDIN 2 (J, 1 Dec: "images arent working in the first row there"): a creature's picture on the PC is the Helper's
 * preview, which answers 202 while Blender draws it: read it the way the Models tiles do, not as a plain <img>.
 */
function PreviewPic({ url, alt, tint }: { url: string; alt: string; tint: string }) {
  const { box, src } = usePreview(url);
  return (
    <span ref={box as unknown as React.RefObject<HTMLSpanElement>} data-feed-pic={src ? "1" : "0"} style={{ display: "grid", placeItems: "center", aspectRatio: "16 / 10", background: "rgba(0,0,0,.35)" }}>
      {src ? <img src={src} alt={alt} draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <Box size={28} style={{ color: tint, opacity: 0.6 }} />}
    </span>
  );
}

async function open3d(name: string, glb: string, snap: boolean, tint: string): Promise<string> {
  if (snap) { const u = await snapFile(glb, "model/gltf-binary"); if (!u) return "This model did not come with the snapshot."; openModel(name, u, tint); return ""; }
  const t = pcModel(glb);
  if (!t) return "This take's model is not in your Lanterns folder.";
  openModel(t.name, t.url, tint); return "";
}

/** 📡 FEEDIN 4: the reference this take recreates, small, with the chat's line on it; a press shows it whole. */
function Recreates({ o, snap, base }: { o: FeedOption; snap: boolean; base: string }) {
  return (
    <span data-feed-recreates={o.ref} style={{ display: "flex", gap: 7, alignItems: "flex-start" }}>
      <span style={{ width: 46, flex: "none", borderRadius: 5, overflow: "hidden" }}><Pic src={snap ? o.ref! : pcPicture(base, o.ref!)} snap={snap} alt={`Reference for ${o.label}`} /></span>
      <span style={{ color: DIM, font: `500 11.5px ${SANS}` }}><b style={{ color: INK }}>Recreates</b> {o.inspired || o.ref!.split("/").pop()}</span>
    </span>
  );
}

/** A round (or a question of pictures or models) is rated; a plain word question has answer keys. */
const feedRated = (item: FeedItem) => item.kind === "round" || item.options.some((o) => !!(o.picture || o.glb));

function OptionBox({ o, on, item, snap, base, tint, onPick, cur, onCur, say }: { o: FeedOption; on: boolean; item: FeedItem; snap: boolean; base: string; tint: string; onPick: () => void; /** 🎚 RATESEND: the one the number keys rate. */ cur: boolean; onCur: () => void; say: (s: string) => void }) {
  const pic = o.picture ? (snap ? o.picture : pcPicture(base, o.picture)) : "";
  return (
    <div data-feed-option={o.key} data-on={on ? "" : undefined} data-in-view={cur ? "" : undefined} onPointerMove={(e) => { if (!cur && (e.movementX || e.movementY)) onCur(); }} style={{ display: "flex", flexDirection: "column", minWidth: 0, borderRadius: 10, border: `1px solid ${on ? GOOD : EDGE}`, boxShadow: on ? `0 0 0 1px ${GOOD}` : cur ? `0 0 0 1px ${INK}` : undefined, background: "rgba(10,8,26,0.55)" }}>
      <div style={{ overflow: "hidden", borderRadius: "9px 9px 0 0" }}>{pic ? <Pic src={pic} snap={snap} alt={o.label} /> : <PlainOption optionKey={o.key} label={o.label} desc={o.why} />}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "8px 10px", flex: 1 }}>
        <span style={{ color: INK, font: `700 13px ${SANS}` }}>{o.label}</span>
        {o.why && o.why !== o.inspired ? <span style={{ color: DIM, font: `500 12px ${SANS}` }}>{o.why}</span> : null}
        {o.ref ? <Recreates o={o} snap={snap} base={base} /> : item.options.some((x) => x.ref) ? <span data-feed-free="" style={{ color: DIM, font: `600 11px ${SANS}` }}>own idea{o.inspired ? `: ${o.inspired.replace(/^(own idea|free variation)\s*[:,-]?\s*/i, "")}` : ""}</span> : o.inspired ? <span style={{ color: DIM, font: `500 12px ${SANS}` }}>{o.inspired}</span> : null}
        {/* 🎚 RATESEND (J, 13 Dec: "hovering over the open in 3d button makes the pane glitch and flicker"): Open in 3D has its own line, above the rating; nothing that comes on hover can push it. */}
        <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 6, marginTop: "auto" }}>
          {o.glb ? <button type="button" data-feed-3d={o.key} onClick={() => void open3d(o.label, o.glb!, snap, tint).then((w) => w && say(w))} style={btn}><Box size={12} />Open in 3D</button> : null}
          {/* On the PC each option has its 1 to 10 (a plain word question its answer key); the card's one Send sends them. The phone
              copy, with no Helper, only marks the winner for its Save answer. */}
          {item.open && !snap ? <VerdictButtons question={item.id} option={o.key} words={!feedRated(item)} size="tiny" subject={`${item.title} ${o.label}`} /> : null}
          {item.open && snap ? <button type="button" data-feed-answer={o.key} aria-pressed={on} onClick={onPick} style={{ ...btn, borderColor: on ? GOOD : EDGE, background: on ? `${GOOD}22` : "transparent" }}>{on ? <><Check size={12} />10 · winner</> : feedRated(item) ? "Give it a 10" : `Answer ${o.key.toUpperCase()}`}</button> : null}
        </span>
      </div>
    </div>
  );
}

function Card({ item, from, base, tint }: { item: FeedItem; from: FeedState["from"]; base: string; tint: string }) {
  const sent = useSnap((s) => s.sent[item.id]);
  const [picks, setPicks] = React.useState<string[]>([]);
  const [note, setNote] = useDraft(`feed:${item.id}`);
  useFloatNote(`feed:${item.id}`, `on ${item.id}`, note, setNote);
  const [line, setLine] = useDraft(`feed:${item.id}:line`);
  const [busy, setBusy] = React.useState(false);
  const snap = from === "snapshot";
  const waiting = item.open && !sent;
  const pick = (k: string) => setPicks((p) => (p.includes(k) ? p.filter((x) => x !== k) : item.multi ? [...p, k] : [k]));
  const pp = usePromptPictures(note, setNote, `feed:${item.id}`);
  const save = async () => {
    setBusy(true); setLine("Saving…");
    /* 🖼 PROMPTPICS: pictures on the note go ahead as a note on the question (the terminal line's way), then the answer names them. */
    if (pp.count) {
      const bad = await postPress(pp.press({ kind: "note", target: "coordinator", text: `Pictures for my answer to ${item.id}: ${note}` }) as never);
      if (bad) { setBusy(false); setLine(`Not saved: the pictures did not go (${bad}).`); return; }
    }
    const why = await saveAnswer(item, picks, pp.count ? answerWithPictures(note) : note, from);
    if (!why) pp.clear();
    setBusy(false);
    setLine(why || (snap ? "Saved. It reaches your PC when its Helper next looks (about a minute)." : "Saved. It shows answered everywhere in the Builder."));
  };
  /* 🎚 RATESEND (J, 14 Dec): while the pointer is on the card, the numbers rate the option in view and ← → step along. */
  const [hot, setHot] = React.useState(false), [cur, setCur] = React.useState("");
  const card = React.useRef<HTMLElement>(null), keyed = waiting && !snap && item.options.length > 0;
  useRateKeys(hot && keyed, {
    rate: feedRated(item) ? (n) => { const k = item.options.some((o) => o.key === cur) ? cur : item.options[0]!.key; setCur(k); rateByKey(item.id, k, n); } : null,
    step: (by) => { const i = item.options.findIndex((o) => o.key === cur), to = item.options[i < 0 ? 0 : (i + by + item.options.length) % item.options.length]!.key; setCur(to); card.current?.querySelector(`[data-feed-option="${CSS.escape(to)}"]`)?.scrollIntoView({ block: "nearest" }); },
  });
  const zoom = useTextZoom();
  const tag = !item.open ? (item.closedWhy ? "Closed" : "Answered") : sent ? "Sent" : item.kind === "question" ? "Question" : "Rate";
  return (
    <article ref={card} onPointerEnter={() => setHot(true)} onPointerLeave={() => { setHot(false); setCur(""); }} data-feed-item={item.id} data-kind={item.kind} data-open={waiting ? "" : undefined} data-text-zoom={zoom} style={{ zoom, display: "flex", flexDirection: "column", gap: 10, padding: 14, borderRadius: 14, border: `1px solid ${waiting ? `${tint}88` : EDGE}`, background: "rgba(10,8,26,0.5)", minWidth: 0 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap" }}>
        <span style={{ color: INK, font: `800 15px ${SANS}`, minWidth: 0 }}>{item.title}</span>
        <span data-feed-tag={tag} style={{ padding: "2px 8px", borderRadius: 5, font: `800 10.5px ${SANS}`, letterSpacing: ".06em", textTransform: "uppercase", background: waiting ? tint : !item.open || sent ? `${GOOD}33` : EDGE, color: waiting ? "#0b0820" : INK }}>{tag}</span>
      </div>
      <span style={{ color: DIM, font: `500 12px ${SANS}` }}>{item.kind === "round" ? "Round" : "Question"} {item.id}{item.open && item.multi && item.options.length > 1 ? " · rate each; every 10 is a pick" : ""}{keyed && feedRated(item) ? ` · ${KEYS_HINT}` : ""}{!item.open && item.closedWhy ? ` · closed: ${item.closedWhy}` : !item.open && item.answer ? ` · you said: ${item.answer}` : ""}</span>
      {item.what ? <span style={{ color: DIM, font: `500 13px ${SANS}` }}>{item.what}</span> : null}
      {item.options.length ? (
        <div data-feed-options="" style={sameSizeGrid(210)}>
          {item.options.map((o) => <OptionBox key={o.key} o={o} on={picks.includes(o.key)} item={item} snap={snap} base={base} tint={tint} cur={hot && keyed && cur === o.key} onCur={() => setCur(o.key)} onPick={() => pick(o.key)} say={setLine} />)}
        </div>
      ) : null}
      {item.open ? (
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start", flexWrap: "wrap" }} {...pp.field}>
          <textarea data-feed-note="" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything to add (optional)"
            style={{ flex: 1, minWidth: 200, minHeight: 40, padding: 8, borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(0,0,0,.3)", color: INK, font: `500 13px ${SANS}`, resize: "vertical" }} />
          {snap || pp.count ? <button type="button" data-feed-save="" disabled={busy} onClick={() => void save()} style={{ ...btn, height: 32, borderColor: tint, background: `${tint}33` }}>Save answer</button> : <SendRound id={item.id} title={item.title} several={item.multi} note={note} onPicks={(p, n) => saveAnswer(item, Object.values(p).flat(), n, from).then((w) => (w && !/^Not/.test(w) ? `Not sent: ${w}` : w))} onSent={() => setNote("")} />}
        </div>
      ) : null}
      {item.open ? pp.row : null}
      {line ? <span data-feed-line="" style={{ color: DIM, font: `600 12px ${SANS}` }}>{line}</span> : null}
    </article>
  );
}

export function FeedView({ tint, pcCreatures, onCreature }: { tint: string; pcCreatures: PcCreature[]; /** 🦕 MODELFLOOR: opens this PC's creature where the page shows its models (the floor); false = not there. */ onCreature?: (id: string) => boolean }) {
  const { items, state, creatures, base } = useFeed();
  const [filter, setFilter] = React.useState<string>("all");
  const [say, setSay] = React.useState("");
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { void refreshFeed(); void readRefs(); const t = setInterval(() => { setNow(Date.now()); void refreshFeed(); void readRefs(); }, 60_000); return () => clearInterval(t); }, []);
  /* 📡 FEEDIN 3: the reference pictures chats use, on the creature they are about. */
  const pcRefs = useRefs((s) => s.refs);
  const snapRefs = useSnap((s) => s.snap?.refs);
  const status = statusLine(state, now);
  const snap = state.from === "snapshot";
  const tiles = snap
    ? creatures.map((c) => ({ id: c.id, name: c.name, note: c.note, model: c.model ?? null, picture: c.picture ?? null }))
    : pcCreatures.map((c) => ({ id: c.id, name: c.name, note: c.note, model: c.url, picture: c.picture }));
  const list = items.filter((x) => filter === "all" || x.project === filter);
  const openTile = async (t: (typeof tiles)[number]) => {
    if (!t.model) return setSay(`${t.name}: no model yet.`);
    if (!snap && onCreature?.(t.id)) return;
    if (!snap) return openModel(t.name, t.model, tint);
    const u = await snapFile(t.model, "model/gltf-binary");
    if (u) openModel(t.name, u, tint); else setSay(`${t.name}: its model did not come with the snapshot.`);
  };
  return (
    <div data-feed="" data-from={state.from} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <span data-feed-status="" data-warn={status.warn ? "" : undefined} style={{ color: status.warn ? WARN : DIM, font: `600 13px ${SANS}`, flex: 1, minWidth: 240 }}>{status.text}</span>
        <button type="button" data-feed-refresh="" onClick={() => { setNow(Date.now()); void refreshFeed(); }} style={btn}><RefreshCw size={12} />Read again</button>
      </div>
      <div data-feed-chips="" role="toolbar" aria-label="Filter by project" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {FEED_PROJECTS.map((p) => {
          const n = p.id === "all" ? items.filter((x) => x.open).length : items.filter((x) => x.open && x.project === p.id).length;
          return <button key={p.id} type="button" data-feed-chip={p.id} aria-pressed={filter === p.id} onClick={() => setFilter(p.id)}
            style={{ ...btn, borderRadius: 999, borderColor: filter === p.id ? tint : EDGE, background: filter === p.id ? `${tint}22` : "transparent", color: filter === p.id ? INK : DIM }}>{p.label}{n ? ` · ${n}` : ""}</button>;
        })}
      </div>
      {/* 🗃 ANIMGROUP (J, 2 Dec: "i would expect my first person stuff in the feed"): the lab's clips come first, Helper or not. */}
      {(
        <div data-feed-creatures="" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: 10 }}>
          <FirstPersonCard tint={tint} where="feed" />
          {tiles.map((t) => (
            <div key={t.id} style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
            <button type="button" data-feed-creature={t.id} disabled={!t.model} onClick={() => void openTile(t)}
              style={{ cursor: t.model ? "pointer" : "default", padding: 0, borderRadius: 12, overflow: "hidden", border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.5)", color: INK, textAlign: "left", display: "flex", flexDirection: "column" }}>
              {t.picture ? (snap ? <Pic src={t.picture} snap alt={t.name} /> : <PreviewPic url={t.picture} alt={t.name} tint={tint} />) : <span style={{ display: "grid", placeItems: "center", aspectRatio: "16 / 10", color: tint }}><Box size={28} /></span>}
              <span style={{ padding: "8px 10px 2px", font: `800 14px ${SANS}`, display: "flex", alignItems: "center", gap: 6 }}>{t.model ? <Play size={12} style={{ color: tint }} /> : null}{t.name}</span>
              <span style={{ padding: "0 10px 9px", color: DIM, font: `500 11px ${SANS}` }}>{t.note}</span>
            </button>
            <Inspiration snap={snap} refs={(snap ? snapRefs ?? [] : pcRefs).filter((r) => refCreature(r.lane, r.files) === creatureWord(t.id))} />
            </div>
          ))}
        </div>
      )}
      {say ? <span data-feed-say="" style={{ color: WARN, font: `600 12px ${SANS}` }}>{say}</span> : null}
      <div data-feed-list="" data-count={list.length} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {list.length ? list.map((x) => <Card key={`${x.kind}:${x.id}`} item={x} from={state.from} base={base} tint={tint} />)
          : <div style={{ padding: 20, borderRadius: 14, border: `1px dashed ${tint}66`, color: DIM, font: `600 14px ${SANS}` }}>{state.from === "none" ? "Nothing to show yet: the line above says why." : "Nothing waiting on you here."}</div>}
      </div>
    </div>
  );
}
