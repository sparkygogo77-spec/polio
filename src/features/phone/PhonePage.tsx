"use client";
/**
 * 📱 PHONE: one page sized for J's phone (`/phone`), showing only what waits on him: open picture rounds (pictures big,
 * swipe between them, press one for full screen), checks to look at, the live chats' lines, and his newest models,
 * which play in the same viewer the workspace uses (slim). Every part folds; one press per action.
 *
 * A pick goes through the same Helper door as a Builder pick (`phone.ts` `voteOf`), so the coordinator reads it on J's
 * next message. Reads and presses go to this PC's Helper only (127.0.0.1); how the phone reaches it is J's choice
 * (the `phone-link` question), nothing here opens a port.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../agents/context";
import { pollHelper } from "../agents/since";
import { holdReads, readLanes, useLive } from "../agents/feed";
import { pictureKind, pictureUrl, type Check, type PictureRound } from "../agents/lanes";
import { readModelList, modelUrl, useModelList } from "../agents/coordpanel/files/data";
import type { ModelStage } from "../models/viewer";
import { PlayBar } from "../models/PlayBar";
import { DROP_ALL, voteOf, waitingOf, type ChatLine } from "./phone";
import { wantDraw } from "./pen/want";
import { squareOf } from "./pen/square";
import { PcOffline } from "./PcOffline";
import { SLOW_MS } from "./offline";

const INK = "#eef1ff", SOFT = "rgba(220,226,255,0.62)", EDGE = "rgba(150,170,255,0.22)";
const STATE_COLOUR: Record<ChatLine["state"], string> = { need: "#ff5a6e", work: "#3fb6ff", rest: "#ffcf3a", park: "#b483ff", done: "#4ff08f" };
const READ_MS = 5000;

type Said = { ok: boolean; words: string };
async function send(path: string, body: Record<string, unknown>): Promise<Said> {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 5000);
  try {
    const r = await fetch(`${HELPER_ORIGIN}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    return r.ok && j?.ok ? { ok: true, words: "Sent: the coordinator reads it on your next message." } : { ok: false, words: `Not sent: ${j?.error ?? `the Helper answered ${r.status}`}.` };
  } catch { return { ok: false, words: "Not sent: this PC's Helper did not answer." }; } finally { clearTimeout(t); }
}

/** One fold: a head line with its count; open shows the inside. */
function Fold({ id, title, count, open, onToggle, children }: { id: string; title: string; count?: number; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <section data-phone-fold={id} data-open={open ? "1" : "0"} style={{ borderTop: `1px solid ${EDGE}` }}>
      <button type="button" onClick={onToggle} aria-expanded={open}
        style={{ display: "flex", width: "100%", alignItems: "center", gap: 8, padding: "14px 4px", background: "none", border: 0, color: INK, font: "700 16px/1.2 inherit", textAlign: "left" }}>
        <span style={{ flex: 1 }}>{title}</span>
        {count !== undefined ? <span data-phone-count={id} style={{ minWidth: 26, padding: "2px 8px", borderRadius: 999, background: count ? "#3f6bff" : "rgba(255,255,255,0.08)", textAlign: "center", fontSize: 13 }}>{count}</span> : null}
        <span aria-hidden style={{ color: SOFT, transform: open ? "rotate(90deg)" : "none", transition: "transform .15s" }}>›</span>
      </button>
      {open ? <div style={{ paddingBottom: 14 }}>{children}</div> : null}
    </section>
  );
}

const pressStyle = (lit = true): React.CSSProperties => ({ padding: "12px 16px", minHeight: 44, borderRadius: 12, border: `1px solid ${EDGE}`, background: lit ? "linear-gradient(180deg,#4d7bff,#2f55e6)" : "rgba(255,255,255,0.06)", color: "#fff", font: "700 15px/1 inherit", boxShadow: lit ? "0 0 14px rgba(70,110,255,0.35)" : "none" });

/**
 * A round: its pictures side by side, swiped; a press opens one full screen. 🎚 RATESEND2 (J, 13 Dec: "it never should
 * have gone in the first place without me sending it"): a press under a picture marks it as a 10 (the pick), None of
 * these marks the drop; nothing goes until Send at the foot.
 */
function Round({ r, base, onFull }: { r: PictureRound; base: string; onFull: (r: PictureRound, at: number) => void }) {
  const [said, setSaid] = React.useState<Said | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [marked, setMarked] = React.useState<string[]>([]);
  const mark = (option: string) => setMarked((m) => (option === DROP_ALL ? (m.includes(DROP_ALL) ? [] : [DROP_ALL]) : m.includes(option) ? m.filter((x) => x !== option) : [...m.filter((x) => x !== DROP_ALL), option]));
  const sendMarked = async () => {
    if (!marked.length) return;
    setBusy(true);
    let s: Said = { ok: true, words: "" };
    for (const option of marked) { const v = voteOf(r, option); s = await send(v.path, v.body); if (!s.ok) break; }
    setSaid(s.ok ? { ok: true, words: marked.includes(DROP_ALL) ? "Sent: drop all." : `Sent: ${marked.map((x) => `${x.toUpperCase()} 10`).join(", ")}. The coordinator reads it on your next message.` } : s);
    setBusy(false);
    if (s.ok) setTimeout(() => void readLanes(), 400);
  };
  return (
    <article data-phone-round={r.id} style={{ margin: "0 0 18px" }}>
      <div style={{ color: INK, fontWeight: 700, fontSize: 14.5, lineHeight: 1.35, marginBottom: 8 }}>{r.title}</div>
      <div data-phone-strip style={{ display: "flex", gap: 10, overflowX: "auto", scrollSnapType: "x mandatory", WebkitOverflowScrolling: "touch", paddingBottom: 4 }}>
        {r.options.map((o, i) => (
          <figure key={o.key} data-phone-option={o.key} style={{ flex: "0 0 86%", scrollSnapAlign: "center", margin: 0 }}>
            <button type="button" onClick={() => onFull(r, i)} aria-label={`Full screen ${o.key}`} style={{ display: "block", width: "100%", padding: 0, border: `1px solid ${EDGE}`, borderRadius: 12, background: "#000", overflow: "hidden" }}>
              {pictureKind(o.picture) === "image"
                ? <img src={pictureUrl(base, o.picture)} alt={o.label} style={{ display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "contain" }} />
                : <div style={{ aspectRatio: "4 / 3", display: "grid", placeItems: "center", color: SOFT, fontSize: 13 }}>Opens on the PC</div>}
            </button>
            <figcaption style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8 }}>
              <span style={{ flex: 1, color: SOFT, fontSize: 13, lineHeight: 1.3 }}>{o.label}</span>
              <button type="button" data-phone-mark={o.key} aria-pressed={marked.includes(o.key)} disabled={busy || !!said?.ok} onClick={() => mark(o.key)} style={pressStyle(marked.includes(o.key))}>{marked.includes(o.key) ? `${o.key.toUpperCase()} 10 ✓` : `10 for ${o.key.toUpperCase()}`}</button>
            </figcaption>
          </figure>
        ))}
      </div>
      {said?.ok ? null : <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 8 }}>
        <button type="button" data-phone-drop={r.id} aria-pressed={marked.includes(DROP_ALL)} disabled={busy} onClick={() => mark(DROP_ALL)} style={{ ...pressStyle(marked.includes(DROP_ALL)), padding: "8px 12px", minHeight: 36, fontSize: 13 }}>None of these</button>
        <button type="button" data-phone-send={r.id} disabled={busy || !marked.length} onClick={() => void sendMarked()} style={{ ...pressStyle(!!marked.length), padding: "8px 16px", minHeight: 36, fontSize: 13 }}>Send</button>
        {marked.length ? <span data-phone-draft="" style={{ color: SOFT, fontSize: 12 }}>Not sent yet</span> : null}
      </div>}
      {said ? <div data-phone-said={said.ok ? "ok" : "no"} style={{ marginTop: 8, fontSize: 13, color: said.ok ? "#7dffb0" : "#ff8a96" }}>{said.words}</div> : null}
    </article>
  );
}

/** Full screen: the round's pictures one at a time, swiped (or the arrows); a press on the dark closes it. */
function Full({ r, at, base, onClose }: { r: PictureRound; at: number; base: string; onClose: () => void }) {
  const strip = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => { const s = strip.current; if (s) s.scrollLeft = at * s.clientWidth; }, [at]);
  React.useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  return (
    <div data-phone-full={r.id} role="dialog" style={{ position: "fixed", inset: 0, zIndex: 50, background: "radial-gradient(120% 70% at 70% 0%, #2a1650 0%, #120a2a 45%, #05040d 100%)", display: "flex", flexDirection: "column" }}>
      <button type="button" onClick={onClose} aria-label="Close" style={{ alignSelf: "flex-end", margin: 10, width: 44, height: 44, borderRadius: 999, border: `1px solid ${EDGE}`, background: "rgba(255,255,255,0.08)", color: "#fff", fontSize: 20 }}>×</button>
      <div ref={strip} style={{ flex: 1, display: "flex", overflowX: "auto", scrollSnapType: "x mandatory" }}>
        {r.options.map((o) => (
          <div key={o.key} style={{ flex: "0 0 100%", scrollSnapAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
            {pictureKind(o.picture) === "image" ? <img src={pictureUrl(base, o.picture)} alt={o.label} style={{ maxWidth: "100%", maxHeight: "80vh", objectFit: "contain" }} /> : null}
            <div style={{ color: INK, fontWeight: 700, fontSize: 14 }}>{o.key.toUpperCase()} · {o.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CheckRow({ c, base }: { c: Check; base: string }) {
  const [said, setSaid] = React.useState<Said | null>(null);
  return (
    <div data-phone-check={c.id} style={{ marginBottom: 14 }}>
      {c.picture && pictureKind(c.picture) === "image" ? <img src={pictureUrl(base, c.picture)} alt="" style={{ display: "block", width: "100%", borderRadius: 12, border: `1px solid ${EDGE}`, background: "#000", marginBottom: 8 }} /> : null}
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <span style={{ flex: 1, color: INK, fontSize: 13.5, lineHeight: 1.35 }}>{c.what}</span>
        <button type="button" data-phone-tick={c.id} disabled={!!said?.ok} onClick={async () => setSaid(await send("/lanes/press", { kind: "check", target: c.id }))} style={pressStyle(!said?.ok)}>{said?.ok ? "Ticked" : "Looks right"}</button>
      </div>
      {said && !said.ok ? <div style={{ marginTop: 6, fontSize: 13, color: "#ff8a96" }}>{said.words}</div> : null}
    </div>
  );
}

/** A model in the workspace's viewer, slim: the stage and its play bar, nothing else. */
function ModelView({ url, name }: { url: string; name: string }) {
  const host = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<ModelStage | null>(null);
  const [words, setWords] = React.useState("Loading…");
  React.useEffect(() => {
    let gone = false;
    void import("../models/viewer").then(async ({ ModelStage }) => {
      if (gone || !host.current) return;
      const s = new ModelStage(host.current, {});
      stage.current = s;
      try { await s.load(url, name); if (!gone) setWords(""); } catch { if (!gone) setWords("Could not open it: is the Helper on?"); }
    });
    return () => { gone = true; stage.current?.dispose(); stage.current = null; };
  }, [url, name]);
  return (
    <div data-phone-model-view style={{ marginTop: 8 }}>
      <div ref={host} style={{ position: "relative", width: "100%", aspectRatio: "1 / 1", borderRadius: 12, overflow: "hidden", border: `1px solid ${EDGE}`, touchAction: "none" }} />
      {words ? <div style={{ fontSize: 13, color: SOFT, marginTop: 6 }}>{words}</div> : <PlayBar stage={() => stage.current} slim />}
    </div>
  );
}

function Models({ on }: { on: boolean }) {
  const m = useModelList();
  const [open, setOpen] = React.useState<string | null>(null);
  React.useEffect(() => { if (on) void readModelList(); }, [on]);
  const newest = (m.list?.projects ?? []).flatMap((p) => p.groups.flatMap((g) => g.models.filter((x) => x.ext === "glb").map((x) => ({ ...x, project: p.id }))))
    .sort((a, b) => b.at - a.at).slice(0, 8);
  if (m.state === "off") return <div style={{ color: SOFT, fontSize: 13 }}>This PC&apos;s Helper is off.</div>;
  if (!newest.length) return <div style={{ color: SOFT, fontSize: 13 }}>{m.state === "reading" || m.state === "idle" ? "Reading…" : "No models yet."}</div>;
  return (
    <div>
      {newest.map((x) => {
        const id = `${x.project}:${x.path}`;
        return (
          <div key={id} data-phone-model={x.name} style={{ marginBottom: 10 }}>
            <button type="button" onClick={() => setOpen(open === id ? null : id)} style={{ ...pressStyle(open === id), width: "100%", textAlign: "left" }}>{x.name.replace(/\.glb$/i, "")}</button>
            {open === id ? <ModelView url={modelUrl(x.project, x.path)} name={x.name} /> : null}
          </div>
        );
      })}
    </div>
  );
}

type Link = { ok: boolean; on: boolean; tailscale: string | null; url: string | null; code: string | null; paired: boolean; devices?: number; draw?: boolean; builder?: boolean; localBuilder?: boolean; phone?: boolean; error?: string };
/**
 * 📱 PHONE 2: J's own switch for the phone link (off until he presses it), the address to open on his phone and the
 * 6-digit code to type there. Read from this PC's Helper; a Helper from before this shows nothing.
 */
function Square({ text }: { text: string }) {
  const g = squareOf(text);
  if (!g) return null;
  const d = g.flatMap((r, y) => r.flatMap((on, x) => (on ? [`M${x + 4} ${y + 4}h1v1h-1z`] : []))).join("");
  return <svg data-phone-square="" viewBox={`0 0 ${g.length + 8} ${g.length + 8}`} role="img" aria-label="Square code for your phone" shapeRendering="crispEdges" style={{ display: "block", width: 220, height: 220, margin: "0 0 10px", borderRadius: 12, background: "#fff" }}><path d={d} fill="#000" /></svg>;
}

function YourPhone() {
  const [l, setL] = React.useState<Link | null>(null);
  const [busy, setBusy] = React.useState(false);
  /** Why the last press did not work: kept apart from the link, which is read again every few seconds without it. */
  const [why, setWhy] = React.useState("");
  const aliveRef = React.useRef(true);
  React.useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; }; }, []);
  const read = React.useCallback(async (page: AbortSignal = AbortSignal.timeout(10_000)) => {
    let l: Link | null = null;
    try { const r = await fetch(`${HELPER_ORIGIN}/phone/link`, { cache: "no-store", signal: page }); if (r.ok) l = (await r.json()) as Link; } catch { /* not on the PC, or the Helper is off */ }
    setL(l);
    return !!l;
  }, []);
  React.useEffect(() => pollHelper(read, { every: 5000, wait: 10_000 }), [read]);
  const press = async (path: string, body: Record<string, unknown>): Promise<boolean> => {
    let done = false;
    setBusy(true); setWhy("");
    try {
      const r = await fetch(`${HELPER_ORIGIN}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
      const next = (await r.json().catch(() => null)) as Link | null;
      done = r.ok && next?.ok !== false;
      /* A refusal (409) carries the link as it is too, with its reason. */
      if (aliveRef.current && next && typeof next === "object") {
        if (typeof next.on === "boolean") setL(next);
        if (!done && next.error) setWhy(next.error);
      }
    } catch { /* read again below */ }
    if (aliveRef.current) { setBusy(false); void read(); }
    return done;
  };
  /** The link, then drawing and the Builder with it; it stops at the first that fails, so that one's reason stays. */
  const turn = async (on: boolean) => {
    const ok = await press("/phone/switch", { on });
    if (!on) { wantDraw(false); return; }
    if (!ok || (l?.draw !== undefined && !(await press("/phone/draw", { on })))) return;
    wantDraw(true);
    if (l?.builder !== undefined) await press("/phone/builder", { on });
  };
  if (!l) return <div style={{ color: SOFT, fontSize: 13 }}>Only on the PC, with the Helper updated.</div>;
  return (
    <div data-phone-link={l.on ? "on" : "off"}>
      {!l.on ? <ol data-phone-steps="" style={{ margin: "0 0 12px", paddingLeft: 20, fontSize: 13.5, lineHeight: 1.6 }}><li>Put Tailscale on this PC and your phone, same sign-in on both.</li><li>Press Turn on: your phone may then look, pick and draw here.</li><li>Point your phone&rsquo;s camera at the square that shows here.</li></ol> : null}
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ flex: 1, fontSize: 13.5 }}>{l.on ? <>On, at <b data-phone-url>{l.url}</b></> : l.tailscale ? "Off. Tailscale is on this PC." : "Off. Tailscale isn't on this PC yet."}</span>
        <button type="button" data-phone-switch disabled={busy} onClick={() => void turn(!l.on)} style={pressStyle(!l.on)}>{l.on ? "Turn off" : "Turn on"}</button>
      </div>
      {why ? <div data-phone-why="" role="alert" style={{ marginTop: 6, fontSize: 13, color: "#ff8a96" }}>{why}</div> : null}
      {l.on ? (
        <div style={{ marginTop: 12 }}>
          {l.code
            ? <div style={{ fontSize: 13, color: SOFT }}><Square text={`${l.url}#code=${l.code}`} />Point your phone&rsquo;s camera at the square. Or open the address above and type <b data-phone-code style={{ display: "block", margin: "6px 0", color: INK, font: "800 30px/1 ui-monospace, monospace", letterSpacing: "0.25em" }}>{l.code.slice(0, 3)} {l.code.slice(3)}</b>It lasts 5 minutes.</div>
            : <div style={{ fontSize: 13, color: SOFT }}>{l.paired ? (l.devices && l.devices > 1 ? `${l.devices} devices paired (laptop & phone).` : "Your device is paired.") : "No code waiting."}</div>}
          {l.builder !== undefined ? (
            <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "12px 0" }}>
              <span style={{ flex: 1, fontSize: 13.5 }}><b style={{ display: "block" }}>The Builder on your phone or laptop</b><span style={{ color: SOFT }}>{l.builder ? "On: panel, notes, questions, models, sandbox and starting chats, at the same address." : "Off. Remote devices show pictures, notes and chats only."}</span></span>
              <button type="button" data-phone-builder={l.builder ? "on" : "off"} disabled={busy} onClick={() => void press("/phone/builder", { on: !l.builder })} style={pressStyle(!l.builder)}>{l.builder ? "Turn off" : "Turn on"}</button>
            </div>
          ) : null}
          {l.builder && l.localBuilder !== undefined ? (
            <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "12px 0" }}>
              <span style={{ flex: 1, fontSize: 13.5 }}><b style={{ display: "block" }}>Use this PC&rsquo;s local Builder</b><span style={{ color: SOFT }}>{l.localBuilder ? "On: opens this PC's live local Builder (:3000) directly — no files copied." : "Off: opens the published online Builder."}</span></span>
              <button type="button" data-phone-local-builder={l.localBuilder ? "on" : "off"} disabled={busy} onClick={() => void press("/phone/switch", { localBuilder: !l.localBuilder })} style={pressStyle(!l.localBuilder)}>{l.localBuilder ? "Turn off" : "Turn on"}</button>
            </div>
          ) : null}
          {l.draw !== undefined ? (
            <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "12px 0" }}>
              <span style={{ flex: 1, fontSize: 13.5 }}><b style={{ display: "block" }}>Draw from your phone</b><span style={{ color: SOFT }}>{l.draw ? (l.phone ? "Your phone is drawing here now." : "On. Open a model in the Builder, then Draw on your PC on the phone.") : "Off. Your phone can only look and pick."}</span></span>
              <button type="button" data-phone-draw={l.draw ? "on" : "off"} disabled={busy} onClick={() => { const on = !l.draw; void press("/phone/draw", { on }).then(() => wantDraw(on)); }} style={pressStyle(!l.draw)}>{l.draw ? "Turn off" : "Turn on"}</button>
            </div>
          ) : null}
          <button type="button" data-phone-newcode disabled={busy} onClick={() => void press("/phone/code", {})} style={{ ...pressStyle(false), marginTop: 8, padding: "8px 12px", minHeight: 36, fontSize: 13 }}>{l.paired ? "Pair another code" : "New code"}</button>
        </div>
      ) : null}
    </div>
  );
}

export function PhonePage() {
  const lanes = useLive((s) => s.lanes);
  const [open, setOpen] = React.useState<string>("rounds");
  const [full, setFull] = React.useState<{ r: PictureRound; at: number } | null>(null);
  React.useEffect(() => { const leave = holdReads(), stop = pollHelper(() => readLanes(), { every: READ_MS, max: 30_000 }); return () => { stop(); leave(); }; }, []);
  /* C123: a PC that is off or out of reach may never refuse, only stay silent: after a few seconds the page says so. */
  const [tries, setTries] = React.useState(0);
  const [slow, setSlow] = React.useState(false);
  const here = !!lanes.feed;
  React.useEffect(() => {
    if (here) return;
    setSlow(false);
    let gone = false;
    const say = () => { if (!gone) setSlow(true); };
    const t = setTimeout(say, SLOW_MS);
    /* it answered no at once: no need to wait */
    void readLanes().then(say);
    return () => { gone = true; clearTimeout(t); };
  }, [here, tries]);
  const off = !here && slow;
  const w = waitingOf(lanes.feed);
  const toggle = (id: string) => setOpen((o) => (o === id ? "" : id));
  return (
    <main data-phone style={{ minHeight: "100dvh", color: INK, background: "radial-gradient(120% 70% at 70% 0%, #2a1650 0%, #120a2a 45%, #05040d 100%)", fontFamily: "inherit" }}>
      <div style={{ maxWidth: 520, margin: "0 auto", padding: "16px 16px 40px" }}>
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 8, marginBottom: 8 }}>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Waiting on you</h1>
          <span data-phone-reach={lanes.feed ? "ok" : "off"} style={{ marginLeft: "auto", fontSize: 12, color: lanes.feed ? "#7dffb0" : "#ff8a96" }}>{here ? "PC on" : off ? "PC offline" : "Reaching the PC…"}</span>
          <a href="/phone/pen" data-phone-pentest="" style={{ flex: "0 0 auto", display: "inline-flex", alignItems: "center", minHeight: 44, boxSizing: "border-box", padding: "0 14px", borderRadius: 12, border: `1px solid ${EDGE}`, color: INK, textDecoration: "none", font: "700 13px/1 inherit" }}>✒️ Try your pen</a>
          <a href="/phone/draw" data-phone-alone="" style={{ flex: "0 0 auto", display: "inline-flex", alignItems: "center", minHeight: 44, boxSizing: "border-box", padding: "0 14px", borderRadius: 12, border: `1px solid ${EDGE}`, color: INK, textDecoration: "none", font: "700 13px/1 inherit" }}>Draw</a>
        </header>
        {off ? <PcOffline onRetry={() => setTries((n) => n + 1)} /> : null}
        <Fold id="rounds" title="Pictures to pick" count={w.rounds.length} open={open === "rounds"} onToggle={() => toggle("rounds")}>
          {w.rounds.length ? w.rounds.map((r) => <Round key={r.id} r={r} base={lanes.base} onFull={(r, at) => setFull({ r, at })} />) : <div style={{ color: SOFT, fontSize: 13 }}>Nothing to pick.</div>}
        </Fold>
        <Fold id="checks" title="To look at" count={w.checks.length} open={open === "checks"} onToggle={() => toggle("checks")}>
          {w.checks.length ? w.checks.map((c) => <CheckRow key={c.id} c={c} base={lanes.base} />) : <div style={{ color: SOFT, fontSize: 13 }}>Nothing to look at.</div>}
        </Fold>
        <Fold id="chats" title="Chats" count={w.chats.length} open={open === "chats"} onToggle={() => toggle("chats")}>
          {w.chats.map((c) => (
            <div key={c.id} data-phone-chat={c.id} style={{ display: "flex", gap: 10, padding: "8px 0" }}>
              <span aria-hidden style={{ width: 10, height: 10, marginTop: 5, borderRadius: 999, flex: "0 0 auto", background: STATE_COLOUR[c.state], boxShadow: `0 0 8px ${STATE_COLOUR[c.state]}` }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{c.badge}</div>
                {c.lines.map((l, i) => <div key={i} style={{ color: SOFT, fontSize: 13, lineHeight: 1.35, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{l}</div>)}
              </div>
            </div>
          ))}
        </Fold>
        <Fold id="link" title="Your phone" open={open === "link"} onToggle={() => toggle("link")}>
          <YourPhone />
        </Fold>
        <Fold id="models" title="Models" open={open === "models"} onToggle={() => toggle("models")}>
          <Models on={open === "models"} />
        </Fold>
      </div>
      {full ? <Full r={full.r} at={full.at} base={lanes.base} onClose={() => setFull(null)} /> : null}
    </main>
  );
}
