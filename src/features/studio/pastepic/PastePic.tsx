"use client";
/**
 * 🖼 PASTEPIC (J, 11 Dec 2026: "im still waiting on the feature where i paste an image into theworkspace and it comes up
 * as an editable image over the existing workspace (darkened, not a whole new page) should be able to request gemini and
 * the prompting for the image should be done through here and when its open it should be added to the prompt and
 * removing it would remove it from my workspace and discard").
 *
 *   1. Ctrl+V in the workspace (not while typing in a box, not while Mark up is open) opens the picture over the
 *      workspace, which goes dark behind it. The C-Panel keeps its own pixels beside it: the message box stays free.
 *   2. Editable: ✏ draw on it, ✂ crop it by dragging, ↶ undo; every change is a step in the strip under it.
 *   3. Ask Gemini: the line under the picture (or, left empty, the words in the message box) goes to Gemini with the
 *      picture, on J's own plan (the Helper's Nano Banana door); the answer comes back as the next step.
 *   4. While it is open it is in the prompt: the message box carries the step in view and sends it with J's words
 *      (`MessageVoid.tsx` reads `usePastePic`). Sent, it has gone with the message.
 *   5. Remove takes it off the workspace, out of the prompt, and forgets it. "Place on screen" turns it into a paste-up
 *      layer instead (🧩 PASTEUP: move, stretch, send the look).
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { LAYERS } from "@/core/layers";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { addPicture } from "@/features/pasteup/store";
import { asked, currentStep, discardPastePic, openPastePic, redraw, restorePastePic, showStep, undoStep, usePastePic, wholeForGemini } from "./store";

const INK = "#f6f1ff", DIM = "#a9b6c8", LIT = "#7fd3ff", BAN = "#facc15", GOOD = "#3ddc84", BAD = "#ff8a9a";
const EDGE = "rgba(127,211,255,.55)";
const btn: React.CSSProperties = { height: 28, minWidth: 28, padding: "0 9px", borderRadius: 7, fontSize: 12, fontWeight: 800, color: INK, background: "rgba(255,255,255,.08)", border: `1px solid ${EDGE}`, cursor: "pointer", whiteSpace: "nowrap", flex: "none" };
const INKS = ["#ff3b5c", "#facc15", "#3ddc84", "#ffffff", "#000000"];

type Room = { left: number; top: number; width: number; height: number };
/** The workspace's own pixels: the window without the top bar and the C-Panel's column. */
function roomNow(): Room {
  const vw = window.innerWidth, vh = window.innerHeight;
  let left = 0, right = vw;
  const p = document.querySelector("[data-agents-left]")?.getBoundingClientRect();
  if (p && p.width > 0 && p.height > 0) {
    if (p.left <= 8 && vw - p.right >= 360) left = Math.round(p.right);
    else if (p.right >= vw - 8 && p.left >= 360) right = Math.round(p.left);
  }
  /* The top bar keeps its pixels too: its keys (the coordinator's, Mark up, Home) stay in reach. */
  const bar = document.querySelector("[data-app-topbar]")?.getBoundingClientRect();
  const top = bar && bar.height > 0 && bar.top <= 4 && bar.bottom < vh / 3 ? Math.round(bar.bottom) : 0;
  return { left, top, width: right - left, height: vh - top };
}

type NanoRun = { id: string; state: "waiting" | "working" | "done" | "failed"; step?: string; pictures: string[]; text?: string; error?: string };
async function nano(path: string, body?: unknown, waitMs = 20_000): Promise<Record<string, unknown> & { ok?: boolean; error?: string }> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), waitMs);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/ext/nano${path}`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal } : { cache: "no-store", signal: stop.signal });
    const j = await r.json().catch(() => null);
    if (!j) return { ok: false, error: r.status === 404 ? "the Helper on your PC is older than this Builder: press Update Polio Helper" : `the Helper answered ${r.status}` };
    return j;
  } catch { return { ok: false, error: stop.signal.aborted ? "the Helper took too long" : "the Polio Helper isn't answering on this PC" }; } finally { clearTimeout(t); }
}
const nanoPic = (p: string) => `${HELPER_ORIGIN}/ext/nano/pic?p=${encodeURIComponent(p)}`;
const typing = (t: EventTarget | null) => { const el = t as HTMLElement | null; return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)); };
/** The words waiting in the message box, if any. */
const boxWords = () => (document.querySelector<HTMLTextAreaElement>("[data-void-text-input]")?.value ?? "").replace(/\[pic \d+\]/g, "").trim();

type Tool = "draw" | "crop" | null;

export function PastePic() {
  const steps = usePastePic((s) => s.steps);
  const at = usePastePic((s) => s.at);
  const inPrompt = usePastePic((s) => !!s.pic);
  const step = steps[at];
  const [room, setRoom] = React.useState<Room | null>(null);
  const [tool, setTool] = React.useState<Tool>(null);
  const [ink, setInk] = React.useState(INKS[0]!);
  const [words, setWords] = React.useState("");
  const [said, setSaid] = React.useState<{ text: string; bad?: boolean } | null>(null);
  const [asking, setAsking] = React.useState<string | null>(null);
  const [needsWindow, setNeedsWindow] = React.useState(false);
  const stage = React.useRef<HTMLDivElement>(null);
  const [fit, setFit] = React.useState({ w: 0, h: 0 });
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const drag = React.useRef<{ kind: "draw" | "crop"; pts: { x: number; y: number }[] } | null>(null);
  const [cropBox, setCropBox] = React.useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const live = React.useRef(true);
  const open = !!step;

  React.useEffect(() => { live.current = true; void restorePastePic(); return () => { live.current = false; }; }, []);

  /* 1: the workspace's pixels, kept current (the C-Panel folds and stretches). */
  React.useEffect(() => {
    if (!open) return;
    const look = () => setRoom((was) => { const r = roomNow(); return was && was.left === r.left && was.top === r.top && was.width === r.width && was.height === r.height ? was : r; });
    look();
    const t = window.setInterval(look, 300);
    window.addEventListener("resize", look);
    return () => { window.clearInterval(t); window.removeEventListener("resize", look); };
  }, [open]);

  /* The picture as big as its room allows, never bigger than its own pixels. */
  React.useLayoutEffect(() => {
    const el = stage.current;
    if (!el || !step) return;
    const size = () => {
      const r = el.getBoundingClientRect();
      const k = Math.min(1, r.width / step.w, r.height / step.h);
      const w = Math.max(1, Math.floor(step.w * k)), h = Math.max(1, Math.floor(step.h * k));
      setFit((f) => (f.w === w && f.h === h ? f : { w, h }));
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    return () => ro.disconnect();
  }, [step, room, steps.length]);

  /* 5: Delete removes it (never while typing); a paste while it is open is its next step (`PasteLayer` sends it here). */
  React.useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      if (e.key === "Delete") { e.preventDefault(); e.stopPropagation(); discardPastePic(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.stopPropagation(); undoStep(); }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [open]);
  React.useEffect(() => { if (!open) { setTool(null); setSaid(null); setAsking(null); setWords(""); setNeedsWindow(false); } }, [open]);

  /* 2: draw and crop, in the picture's own pixels. */
  const spot = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); return { x: Math.max(0, Math.min(r.width, e.clientX - r.left)), y: Math.max(0, Math.min(r.height, e.clientY - r.top)) }; };
  const down = (e: React.PointerEvent) => {
    if (!tool || e.button !== 0 || !step) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { kind: tool, pts: [spot(e)] };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = spot(e);
    if (d.kind === "crop") { const a = d.pts[0]!; d.pts[1] = p; setCropBox({ x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), w: Math.abs(p.x - a.x), h: Math.abs(p.y - a.y) }); return; }
    const last = d.pts[d.pts.length - 1]!;
    d.pts.push(p);
    const ctx = canvas.current?.getContext("2d");
    if (ctx) { ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); }
  };
  const up = async () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !step || !fit.w) return;
    const k = step.w / fit.w;
    if (d.kind === "crop") {
      const c = cropBox;
      setCropBox(null);
      if (!c || c.w < 8 || c.h < 8) return;
      const blob = await redraw(step, () => undefined, { x: c.x * k, y: c.y * k, w: c.w * k, h: c.h * k });
      if (blob) { await openPastePic(blob, "cropped"); setTool(null); }
      return;
    }
    const pts = d.pts.length > 1 ? d.pts : [d.pts[0]!, { x: d.pts[0]!.x + 0.1, y: d.pts[0]!.y + 0.1 }];
    const blob = await redraw(step, (ctx) => {
      ctx.strokeStyle = ink; ctx.lineWidth = 4 * k; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(pts[0]!.x * k, pts[0]!.y * k);
      for (const p of pts.slice(1)) ctx.lineTo(p.x * k, p.y * k);
      ctx.stroke();
    });
    if (blob) await openPastePic(blob, "drawn on");
    const c = canvas.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  };

  /* 3: Gemini, with the picture in view; its answer is the next step. */
  const ask = async () => {
    const cur = currentStep();
    const prompt = words.trim() || boxWords();
    if (!cur || asking) return;
    if (!prompt) { setSaid({ text: "Type what Gemini should do with the picture (here, or in your message box).", bad: true }); return; }
    setAsking("sending the picture"); setSaid(null); setNeedsWindow(false);
    const pic = await wholeForGemini(cur);
    if (!pic) { setAsking(null); setSaid({ text: "This picture could not be read to send.", bad: true }); return; }
    const first = usePastePic.getState().asks === 0;
    const j = await nano("/make", { prompt, fresh: first, pictures: [pic] }, 120_000);
    if (!j.ok || typeof j.id !== "string") { setAsking(null); setSaid({ text: `Not sent to Gemini: ${j.error ?? "no answer"}.`, bad: true }); return; }
    asked();
    const id = j.id, end = Date.now() + 6 * 60_000;
    setAsking("Gemini is working");
    for (;;) {
      await new Promise((r) => window.setTimeout(r, 2000));
      if (!live.current || !usePastePic.getState().steps.length) return;
      const st = await nano("");
      const all = [st.now, ...(Array.isArray(st.waiting) ? st.waiting : []), ...(Array.isArray(st.runs) ? st.runs : [])] as (NanoRun | null)[];
      const run = all.find((r) => r?.id === id);
      if (st.ok && st.signedIn === false) setNeedsWindow(true);
      if (run?.state === "working" || run?.state === "waiting") setAsking(run.state === "waiting" ? "waiting its turn at Gemini" : `Gemini: ${run.step ?? "working"}`);
      if (run?.state === "failed") { setAsking(null); setNeedsWindow(true); setSaid({ text: `Gemini did not answer: ${run.error ?? "no reason given"}.`, bad: true }); return; }
      if (run?.state === "done") {
        if (!run.pictures.length) { setAsking(null); setSaid({ text: run.text ? `Gemini sent words, no picture: ${run.text.slice(0, 200)}` : "Gemini sent no picture back.", bad: true }); return; }
        const before = usePastePic.getState().steps.length;
        let got = 0;
        for (const p of run.pictures) {
          const blob = await fetch(nanoPic(p), { cache: "no-store" }).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
          if (blob && (await openPastePic(blob, `Gemini: ${prompt.slice(0, 80)}`))) got++;
        }
        setAsking(null);
        if (!got) { setSaid({ text: "Gemini's picture could not be fetched from the Helper.", bad: true }); return; }
        if (got > 1) showStep(before);
        setWords("");
        setSaid({ text: got > 1 ? `Gemini sent ${got} pictures: they are the last ${got} steps.` : "Gemini's picture is in view (and in your prompt). Undo goes back to yours." });
        return;
      }
      if (Date.now() > end) { setAsking(null); setSaid({ text: "Gemini took more than six minutes: its answer, if it comes, is in 🍌 Nano Banana.", bad: true }); return; }
    }
  };
  const showWindow = async () => { setSaid({ text: "Bringing Gemini's window forward…" }); const j = await nano("/open", { show: true }, 60_000); setSaid(j.ok ? { text: String(j.says ?? "Gemini's window is open: sign in there once.") } : { text: `Not opened: ${j.error}.`, bad: true }); };

  const place = async () => {
    const cur = currentStep();
    if (!cur) return;
    await addPicture(cur.blob, usePastePic.getState().origin ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 }).catch(() => null);
    discardPastePic();
  };

  if (!open || !room || typeof document === "undefined") return null;
  const lit = (on: boolean): React.CSSProperties => (on ? { background: LIT, color: "#04121c", borderColor: LIT } : {});
  return createPortal(
    <section data-pastepic="" data-pastepic-steps={steps.length} data-pastepic-at={at} role="dialog" aria-label="The picture you pasted, over your workspace"
      className="fixed flex flex-col" style={{ zIndex: LAYERS.pasteup - 1, left: room.left, top: room.top, width: room.width, height: room.height, boxSizing: "border-box", padding: 12, gap: 8, background: "rgba(4,2,10,.82)", backdropFilter: "blur(1.5px)", color: INK, fontSize: 12 }}>
      <header data-pastepic-head="" className="flex shrink-0 flex-wrap items-center" style={{ gap: 6 }}>
        <b style={{ fontSize: 13 }}>🖼 Pasted picture</b>
        <span data-pastepic-in-prompt={inPrompt ? "1" : "0"} title="While this picture is open it goes with what you send from the message box" className="rounded-full px-2"
          style={{ fontSize: 10.5, fontWeight: 800, color: "#04121c", background: inPrompt ? GOOD : DIM }}>{inPrompt ? "in your prompt" : "reading…"}</span>
        <span style={{ color: DIM, fontSize: 11 }}>{step.w} × {step.h}</span>
        <span className="ml-auto flex flex-wrap items-center" style={{ gap: 6 }}>
          <button type="button" data-pastepic-tool="draw" aria-pressed={tool === "draw"} title="Draw on the picture" style={{ ...btn, ...lit(tool === "draw") }} onClick={() => setTool(tool === "draw" ? null : "draw")}>✏ Draw</button>
          {tool === "draw" ? (
            <span data-pastepic-inks="" className="flex items-center" style={{ gap: 3 }}>
              {INKS.map((c) => <button key={c} type="button" data-pastepic-ink={c} aria-label={`Draw in ${c}`} aria-pressed={ink === c} onClick={() => setInk(c)} style={{ width: 18, height: 18, borderRadius: 99, background: c, border: ink === c ? `2px solid ${LIT}` : "1px solid rgba(255,255,255,.5)", cursor: "pointer", padding: 0, flex: "none" }} />)}
            </span>
          ) : null}
          <button type="button" data-pastepic-tool="crop" aria-pressed={tool === "crop"} title="Crop: drag over the part to keep" style={{ ...btn, ...lit(tool === "crop") }} onClick={() => setTool(tool === "crop" ? null : "crop")}>✂ Crop</button>
          <button type="button" data-pastepic-undo="" disabled={at === 0} title="Undo: the picture as it was one step back (Ctrl+Z)" style={{ ...btn, opacity: at === 0 ? 0.45 : 1 }} onClick={() => undoStep()}>↶ Undo</button>
          <button type="button" data-pastepic-place="" title="Place it on the screen instead: a paste-up picture you can move, stretch and send as a look" style={btn} onClick={() => void place()}>Place on screen</button>
          <button type="button" data-pastepic-remove="" title="Remove: off your workspace, out of your prompt, discarded (Delete)" style={{ ...btn, borderColor: "#ff5a6e", color: BAD }} onClick={() => discardPastePic()}>✕ Remove</button>
        </span>
      </header>

      <div ref={stage} data-pastepic-stage="" className="flex min-h-0 flex-1 items-center justify-center" style={{ minHeight: 60, overflow: "hidden" }}>
        <div data-pastepic-picture="" onPointerDown={down} onPointerMove={move} onPointerUp={() => void up()} onPointerCancel={() => void up()}
          style={{ position: "relative", width: fit.w, height: fit.h, flex: "none", cursor: tool ? "crosshair" : "default", touchAction: "none", boxShadow: `0 0 0 1px ${EDGE}, 0 8px 40px rgba(0,0,0,.6)`, background: "repeating-conic-gradient(#2a2733 0% 25%, #1c1a24 0% 50%) 0 0 / 16px 16px" }}>
          <img data-pastepic-img="" src={step.url} alt="The picture you pasted" draggable={false} style={{ display: "block", width: "100%", height: "100%", userSelect: "none", pointerEvents: "none" }} />
          <canvas ref={canvas} width={fit.w} height={fit.h} aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />
          {cropBox ? <div data-pastepic-crop-box="" aria-hidden style={{ position: "absolute", left: cropBox.x, top: cropBox.y, width: cropBox.w, height: cropBox.h, border: `1px dashed ${LIT}`, boxShadow: "0 0 0 9999px rgba(0,0,0,.55)", pointerEvents: "none" }} /> : null}
        </div>
      </div>

      {steps.length > 1 ? (
        <ol data-pastepic-strip="" aria-label="The picture's steps" className="m-0 flex shrink-0 list-none items-center p-0" style={{ gap: 6, overflowX: "auto", minHeight: 50 }}>
          {steps.map((s, i) => (
            <li key={s.url} style={{ flex: "none" }}>
              <button type="button" data-pastepic-step={i} aria-pressed={i === at} title={`Step ${i + 1}: ${s.what}. Press to put it in view (and in your prompt).`} onClick={() => showStep(i)}
                style={{ display: "block", width: 56, height: 44, padding: 0, borderRadius: 6, overflow: "hidden", cursor: "pointer", background: "#14121c", border: i === at ? `2px solid ${LIT}` : "1px solid rgba(255,255,255,.3)" }}>
                <img src={s.url} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </button>
            </li>
          ))}
        </ol>
      ) : null}

      <form data-pastepic-gemini="" className="flex shrink-0 flex-wrap items-center" style={{ gap: 6 }} onSubmit={(e) => { e.preventDefault(); void ask(); }}>
        <input data-pastepic-words="" value={words} onChange={(e) => setWords(e.target.value)} aria-label="What Gemini should do with this picture" disabled={!!asking}
          placeholder="Tell Gemini what to change or make from this picture (empty: your message box's words)…"
          style={{ flex: "1 1 240px", minWidth: 0, height: 30, boxSizing: "border-box", padding: "0 9px", borderRadius: 7, fontSize: 12.5, color: INK, background: "rgba(0,0,0,.55)", border: `1px solid ${BAN}88` }} />
        <button type="submit" data-pastepic-ask="" disabled={!!asking} title="Send the picture in view and these words to Gemini, on your own plan; its picture comes back here as the next step"
          style={{ ...btn, height: 30, color: "#04121c", background: BAN, borderColor: BAN, opacity: asking ? 0.6 : 1 }}>{asking ? "Asking…" : "🍌 Ask Gemini"}</button>
        {needsWindow ? <button type="button" data-pastepic-window="" style={{ ...btn, height: 30 }} title="Bring Gemini's own window forward (sign in to Google there once)" onClick={() => void showWindow()}>Show Gemini window</button> : null}
        {asking || said ? <span data-pastepic-said="" data-pastepic-said-bad={said?.bad && !asking ? "" : undefined} role="status" style={{ flex: "1 1 100%", fontSize: 11.5, color: asking ? BAN : said?.bad ? BAD : DIM }}>{asking ?? said?.text}</span> : null}
      </form>
    </section>,
    document.body,
  );
}
