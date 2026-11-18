"use client";
/**
 * 🔀 SWAP (J, 18 Nov 2026, ~7:28 pm: "I should be able to swap between the 4 images in full screen … as i swap i notice
 * the differences better"; brief Pleo/handovers/open/swap-rounds-brief.md).
 *
 * A picture round (or a picture question) full screen: one option's picture fills the screen over the nebula and the
 * panel, at its true aspect, with only a slim strip at the foot. Every option's picture is laid in the same box at once
 * and only the one in view is shown, so a swap is instant (no slide, no fade) and the picture never moves.
 *
 *   ← / →        the option before / after (round and round)
 *   1–4 (…9)     that option
 *   Space held   the option seen before this one, while held (an A/B blink); let go to come back
 *   Esc          leave
 *
 * The strip: the option letters (press one to swap), the letter and label in view, Choose (the same answer the round's
 * card sends), Tweak (a picture question: "new options, because…", as its card asks; a round: a note on the round for
 * the coordinator, naming the option), and ✕.
 *
 * `SwapButton` is what the round view mounts: a "⛶ Full screen" press, and, when J ticks "Open rounds full screen" in
 * the strip, every round opened from anywhere (the three big boxes, the board view, Expand) comes straight here.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { HELPER_ORIGIN } from "./context";
import { ASK_URL } from "./Decisions";
import { pictureKind, pictureUrl } from "./lanes";
import type { Slide } from "./manager";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const INK = "#f6f1ff", SOFT = "#d9d0ee";
/** J's switch: rounds open straight in the full-screen view. */
export const SWAP_FIRST_KEY = "polio.manager.swapFirst";
export const STRIP_H = 44;

type Option = { key: string; label: string; picture: string };
const optionsOf = (s: Slide): Option[] => (s.kind === "question" ? s.d.options : s.r.options).map((o) => ({ key: o.key, label: o.label, picture: o.picture ?? "" }));

const readFirst = () => { try { return localStorage.getItem(SWAP_FIRST_KEY) === "1"; } catch { return false; } };
const keepFirst = (on: boolean) => { try { localStorage.setItem(SWAP_FIRST_KEY, on ? "1" : "0"); } catch { /* live only */ } };

/** One press to the helper; a refusal comes back in plain words ("" when saved). */
async function send(url: string, body: Record<string, unknown>): Promise<string> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 4000);
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    return r.ok && j?.ok ? "" : `Not sent: ${j?.error ?? `the helper answered ${r.status}`}.`;
  } catch {
    return "Not sent: the helper isn't running. Start it from the panel's Start the helper, then press again.";
  } finally { clearTimeout(timer); }
}

/** The next option round and round: `by` ±1 from `at` among `n`. */
export const swapStep = (at: number, by: number, n: number) => (n ? (((at + by) % n) + n) % n : 0);

/** What the round view mounts: a press that opens the full-screen view (and opens it at once when J asked for that). */
export function SwapButton({ slide, base, onChoose, style }: { slide: Slide; base: string; onChoose: (s: Slide, key: string) => Promise<string>; style?: React.CSSProperties }) {
  const [open, setOpen] = React.useState(readFirst);
  /* A new round in the view: straight here again if J asked for that, else the view as it was. */
  React.useEffect(() => { setOpen((was) => was || readFirst()); }, [slide.id]);
  if (!optionsOf(slide).some((o) => pictureKind(o.picture))) return null;
  return (
    <>
      <button type="button" data-swap-open={slide.id} title="Full screen: swap the options with ← →, hold Space to flick back" style={style} onClick={() => setOpen(true)}>⛶ Full screen</button>
      {open ? <RoundSwap key={slide.id} slide={slide} base={base} onChoose={onChoose} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export function RoundSwap({ slide, base, onChoose, onClose }: { slide: Slide; base: string; onChoose: (s: Slide, key: string) => Promise<string>; onClose: () => void }) {
  const options = React.useMemo(() => optionsOf(slide), [slide]);
  const [at, setAt] = React.useState(0);
  /* The option seen before this one (Space flicks to it), and whether Space is held now. */
  const [prev, setPrev] = React.useState<number | null>(null);
  const [held, setHeld] = React.useState(false);
  const [first, setFirst] = React.useState(readFirst);
  const [tweaking, setTweaking] = React.useState(false);
  const [words, setWords] = React.useState("");
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const n = options.length;
  const go = React.useCallback((to: number) => {
    setAt((a) => { if (to === a || to < 0 || to >= n) return a; setPrev(a); return to; });
    setSaid("");
  }, [n]);
  const shown = held && prev !== null ? prev : at;
  const o = options[shown];

  /* Keys are heard first and not passed on: the round view and the Builder underneath have their own use for them. */
  const live = React.useRef({ at, go, onClose, n, tweaking });
  live.current = { at, go, onClose, n, tweaking };
  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA");
      const L = live.current;
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); if (L.tweaking) setTweaking(false); else L.onClose(); return; }
      if (typing) return;
      let used = true;
      if (e.key === "ArrowRight") L.go(swapStep(L.at, 1, L.n));
      else if (e.key === "ArrowLeft") L.go(swapStep(L.at, -1, L.n));
      else if (/^[1-9]$/.test(e.key) && Number(e.key) <= L.n) L.go(Number(e.key) - 1);
      else if (e.key === " " || e.code === "Space") setHeld(true);
      else if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "PageUp" || e.key === "PageDown") { /* swallowed: no stepping rounds behind the view */ }
      else used = false;
      if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === " " || e.code === "Space") {
        const t = e.target as HTMLElement | null;
        if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
        e.preventDefault(); e.stopImmediatePropagation(); setHeld(false);
      }
    };
    const lost = () => setHeld(false);
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", lost);
    return () => { window.removeEventListener("keydown", down, true); window.removeEventListener("keyup", up, true); window.removeEventListener("blur", lost); };
  }, []);

  const choose = async () => {
    if (busy || !o) return;
    setBusy(true);
    const r = await onChoose(slide, o.key);
    setBusy(false);
    setSaid(r || `Chose ${o.key.toUpperCase()}.`);
  };
  const tweak = async () => {
    const w = words.trim();
    if (busy || !w || !o) return;
    setBusy(true);
    const r = slide.kind === "question"
      ? await send(ASK_URL, { id: slide.id, ask: `${o.key.toUpperCase()} (${o.label}): ${w}` })
      : await send(`${HELPER_ORIGIN}/lanes/press`, { kind: "note", target: slide.id, text: `Tweak ${o.key.toUpperCase()} (${o.label}): ${w}` });
    setBusy(false);
    if (r) { setSaid(r); return; }
    setWords(""); setTweaking(false); setSaid(`Tweak for ${o.key.toUpperCase()} sent.`);
  };

  const btn: React.CSSProperties = { height: 28, padding: "0 12px", borderRadius: 7, fontSize: 12, fontWeight: 700, color: INK, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.28)", fontFamily: mono, cursor: "pointer" };
  return createPortal(
    <div data-swap={slide.id} data-swap-at={options[at]?.key ?? ""} data-swap-shown={o?.key ?? ""} data-swap-held={held ? "1" : "0"} role="dialog" aria-modal="true" aria-label={`${slide.title}, full screen`}
      className="fixed inset-0" style={{ zIndex: 2147483646, background: "#000", color: INK, fontFamily: mono }} onWheel={(e) => e.stopPropagation()}>
      {/* Every picture in the one box, only the one in view shown: the swap is instant and nothing moves. */}
      <div data-swap-stage="" className="absolute" style={{ left: 0, top: 0, right: 0, bottom: STRIP_H }}>
        {options.map((x, i) => {
          const kind = pictureKind(x.picture), src = kind ? pictureUrl(base, x.picture) : "", on = i === shown;
          const look: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", visibility: on ? "visible" : "hidden", border: 0, background: "#000" };
          return kind === "image" ? <img key={x.key} data-swap-picture={x.key} data-on={on ? "1" : "0"} src={src} alt={`${x.key.toUpperCase()} ${x.label}`} draggable={false} style={{ ...look, objectFit: "contain" }} />
            : kind === "page" ? <iframe key={x.key} data-swap-picture={x.key} data-on={on ? "1" : "0"} src={src} title={`${x.key.toUpperCase()} ${x.label}`} sandbox="allow-scripts allow-same-origin" style={look} />
            : <div key={x.key} data-swap-picture={x.key} data-on={on ? "1" : "0"} className="grid place-items-center" style={{ ...look, color: SOFT, fontSize: 14 }}>{x.key.toUpperCase()} has no picture</div>;
        })}
      </div>
      <div data-swap-strip="" className="absolute flex items-center gap-2" style={{ left: 0, right: 0, bottom: 0, height: STRIP_H, padding: "0 10px", background: "rgba(10,6,18,.96)", borderTop: "1px solid rgba(255,255,255,.14)", fontSize: 12.5 }}>
        <div className="flex gap-1">
          {options.map((x, i) => (
            <button key={x.key} type="button" data-swap-letter={x.key} aria-pressed={i === shown} title={x.label} onClick={() => go(i)}
              style={{ ...btn, width: 32, padding: 0, fontWeight: 900, ...(i === shown ? { color: "#04121c", background: "#fff", borderColor: "#fff" } : null) }}>{x.key.toUpperCase()}</button>
          ))}
        </div>
        <span data-swap-label="" className="min-w-0 truncate" style={{ flex: tweaking ? "0 1 auto" : 1 }}><b>{o?.key.toUpperCase()}</b> {o?.label}{held ? <span style={{ color: SOFT }}> · held</span> : null}</span>
        {tweaking ? (
          <form className="flex min-w-0 flex-1 gap-1" onSubmit={(e) => { e.preventDefault(); void tweak(); }}>
            <input data-swap-tweak-words="" autoFocus aria-label={`Tweak ${o?.key.toUpperCase()}`} placeholder={`Tweak ${o?.key.toUpperCase()}: what to change…`} value={words} onChange={(e) => setWords(e.target.value)}
              style={{ flex: 1, minWidth: 0, height: 28, padding: "0 10px", borderRadius: 7, border: "1px solid rgba(255,255,255,.3)", background: "rgba(0,0,0,.6)", color: "#fff", font: `12px ${mono}` }} />
            <button type="submit" data-swap-tweak-send="" disabled={busy || !words.trim()} style={{ ...btn, opacity: busy || !words.trim() ? 0.5 : 1 }}>Send</button>
          </form>
        ) : null}
        {said ? <span data-swap-said="" role="status" className="truncate" style={{ maxWidth: 320, color: /^Not/.test(said) ? "#ffc9c9" : "#b8f5c8" }}>{said}</span> : null}
        <button type="button" data-swap-choose={o?.key ?? ""} disabled={busy} onClick={() => void choose()} style={{ ...btn, color: "#04121c", background: "#fff", borderColor: "#fff", fontWeight: 900 }}>Choose {o?.key.toUpperCase()}</button>
        <button type="button" data-swap-tweak={o?.key ?? ""} aria-pressed={tweaking} onClick={() => setTweaking((t) => !t)} style={btn}>Tweak</button>
        <label data-swap-first={first ? "on" : "off"} className="flex items-center gap-1" title="Every round you open comes straight to this view" style={{ fontSize: 11, color: SOFT, cursor: "pointer" }}>
          <input type="checkbox" checked={first} onChange={(e) => { setFirst(e.target.checked); keepFirst(e.target.checked); }} /> Open rounds full screen
        </label>
        <button type="button" data-swap-close="" aria-label="Leave full screen (Esc)" title="Leave (Esc)" onClick={onClose} style={{ ...btn, width: 30, padding: 0 }}>✕</button>
      </div>
    </div>,
    document.body,
  );
}
