"use client";
/**
 * ✒️ PENPHONE (J, 14 Dec 2026: "so i can draw and drag models in the builder with this and ky fingers … while also
 * watching on my pc"): the model in control on this PC takes the paired phone's pen and fingers, and shows the phone its
 * picture. Nothing is asked of the Helper until J has turned drawing on in this browser (`want.ts`).
 */
import * as React from "react";
import type { ModelStage } from "@/features/models/viewer";
import type { Mark3d } from "@/features/markup/model/session";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { nextIdOf, setEdits, setPics, useKept } from "@/features/markup/kept";
import { WHEEL, type Key, type Sample } from "./gestures";
import { Hands, type HandState } from "./hands";
import { DRAW_EVENT, drawWanted } from "./want";


type PhoneNote = { id: string; at: string; model: string; what: string; words: string; picture: string };
type Line = { phone?: boolean; lost?: boolean; s?: Sample[]; q?: number; press?: Key; words?: string; ack?: number; notes?: PhoneNote[] };

/** Marks made on the phone alone join the notes waiting in the C-Panel, each with its picture. */
export function takeNotes(list: readonly PhoneNote[]): string[] {
  for (const n of list) {
    const id = nextIdOf(useKept.getState().edits);
    const when = new Date(n.at).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    setEdits((all) => [...all, { id, kind: "area", note: n.words, after: [], said: `From your phone, ${when}, on ${n.model || "a model"}: ${n.what || "a mark"}`, board: "saved", box: { x: 0, y: 0, w: 1, h: 1 }, elements: [] }]);
    const p = /^data:(image\/\w+);base64,(.+)$/.exec(n.picture);
    if (p) setPics(id, { sig: `phone:${n.id}`, picture: { mime: p[1]!, data: p[2]! }, chip: n.picture, missing: [] });
  }
  return list.map((n) => n.id);
}

/** The ink under the pen and the open wheel, over a view `w` by `h`; used by the PC and by the phone's own sandbox. */
export function HandOver({ hands, state }: { hands: Hands; state: HandState }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const r = c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), W = Math.round(r.width * d), H = Math.round(r.height * d);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext("2d");
    if (!g) return;
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, r.width, r.height); g.lineCap = "round"; g.strokeStyle = state.note || "#ff3b6b";
    hands.ink.forEach((p, i) => { const a = hands.ink[i - 1]; if (!a) return; g.lineWidth = 1.5 + p.p * 9; g.beginPath(); g.moveTo(a.x - r.left, a.y - r.top); g.lineTo(p.x - r.left, p.y - r.top); g.stroke(); });
  });
  const w = state.wheel, R = 84;
  return (
    <>
      <canvas ref={ref} data-phone-ink="" aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />
      {w ? (
        <div data-pen-wheel={w.on ?? ""} style={{ position: "absolute", left: `${w.x * 100}%`, top: `${w.y * 100}%`, pointerEvents: "none" }}>
          {WHEEL.map((k, i) => { const a = (i / WHEEL.length) * 2 * Math.PI; return (
            <div key={k.id} data-wheel-key={k.id} style={{ position: "absolute", left: Math.sin(a) * R - 37, top: -Math.cos(a) * R - 28, width: 74, height: 56, borderRadius: 14, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", font: "600 11px/1.1 Inter, system-ui, sans-serif", textAlign: "center", color: "#eef1ff", background: w.on === k.id ? "#2f55e6" : "rgba(16,9,36,.94)", border: `1px solid ${w.on === k.id ? "#8fb0ff" : "rgba(150,170,255,.28)"}` }}><b style={{ fontSize: 18 }}>{k.icon}</b>{k.words}</div>
          ); })}
        </div>
      ) : null}
    </>
  );
}

const LONG = 1280, SMALL = 720, /** a send the Helper leaves hanging this long is given up, so the next can go */ POST_MS = 10_000;

/** One line of the stream, or null when it is not one. */
function lineOf(text: string): Line | null {
  try { const m: unknown = JSON.parse(text); return m && typeof m === "object" ? (m as Line) : null; } catch { return null; }
}

export function PhoneHand({ on, stage, mark, model }: { on: boolean; stage: () => ModelStage | null; mark: Mark3d | null; model: string }) {
  const [wanted, setWanted] = React.useState(false);
  const [view, setView] = React.useState<{ hands: Hands; state: HandState; phone: boolean } | null>(null);
  React.useEffect(() => { const f = () => setWanted(drawWanted()); f(); window.addEventListener(DRAW_EVENT, f); window.addEventListener("storage", f); return () => { window.removeEventListener(DRAW_EVENT, f); window.removeEventListener("storage", f); }; }, []);

  React.useEffect(() => {
    const st = stage();
    if (!on || !wanted || !mark || !st) return;
    const small = document.createElement("canvas"), g = small.getContext("2d", { alpha: false });
    if (!g) return;
    let over = false, phone = false, seen = 0, sentState = "", n = 0, out = 0, posting = false, stateBusy = false, retry = 0, raf = 0, drawn = -1, sentSeen = -1, lastFrame = 0, long = LONG, statePaint = 0;
    const went = new Map<number, number>();
    const stop = new AbortController();
    const post = async (path: string, body: BodyInit): Promise<boolean> => {
      const mine = new AbortController(), end = () => mine.abort(), t = setTimeout(end, POST_MS);
      if (stop.signal.aborted) end(); else stop.signal.addEventListener("abort", end);
      try { return (await fetch(`${HELPER_ORIGIN}/phone/pad/${path}`, { method: "POST", body, signal: mine.signal })).ok; } catch { return false; } finally { clearTimeout(t); stop.signal.removeEventListener("abort", end); }
    };
    const paint = () => { if (!statePaint) statePaint = requestAnimationFrame(() => { statePaint = 0; if (!over) setView({ hands, state: hands.state(), phone }); }); };
    const tell = () => {
      if (!phone || stateBusy) return;
      /* a hidden page draws nothing: the phone is told why its picture stands still */
      const v = JSON.stringify({ ...hands.state(), hidden: document.hidden });
      if (v === sentState) return;
      sentState = v; stateBusy = true;
      void post("state", v).then((ok) => { stateBusy = false; if (!ok) sentState = ""; if (ok) tell(); });
    };
    const hands = new Hands(st, mark, model, () => { paint(); tell(); });
    const off = mark.subscribe(() => { paint(); tell(); });
    const phoneIs = (is: boolean) => { phone = is; out = 0; went.clear(); drawn = -1; sentState = ""; if (!is) hands.letGo(); paint(); tell(); };

    const frame = () => {
      raf = requestAnimationFrame(frame);
      hands.tick(performance.now() + clock);
      const now = performance.now();
      /* a picture the phone never answered for (its page slept) does not stop the rest */
      for (const [k, t] of went) if (now - t > 2000) { went.delete(k); out = Math.max(0, out - 1); }
      if (!phone || posting || out >= 2 || now - lastFrame < 16) return;
      const src = st.renderer.domElement, d = st.counts.drawn;
      if ((d === drawn && seen === sentSeen && now - lastFrame < 1000) || !src.width) return;
      const k = Math.min(1, long / Math.max(src.width, src.height)), w = Math.round(src.width * k), h = Math.round(src.height * k);
      if (small.width !== w || small.height !== h) { small.width = w; small.height = h; }
      g.fillStyle = "#0b0718"; g.fillRect(0, 0, w, h); g.drawImage(src, 0, 0, w, h);
      const mine = ++n, has = seen;
      drawn = d; sentSeen = seen; lastFrame = now; posting = true; out++; went.set(mine, now);
      small.toBlob((b) => {
        if (!b || over) { posting = false; return; }
        const head = new DataView(new ArrayBuffer(8));
        head.setUint32(0, mine); head.setUint32(4, has);
        void post("frame", new Blob([head.buffer as ArrayBuffer, b])).then((ok) => { posting = false; if (!ok && went.delete(mine)) out = Math.max(0, out - 1); });
      }, "image/jpeg", 0.72);
    };
    /* the phone's clock against this one, from the moves themselves (only the held side button needs it) */
    let clock = 0;
    const hear = (m: Line) => {
      if (m.lost) { over = true; return; }
      if (typeof m.phone === "boolean") phoneIs(m.phone);
      if (m.s) { clock = m.s.at(-1)!.t - performance.now(); hands.feed(m.s); seen = m.q ?? seen; }
      if (m.press) hands.press(m.press);
      if (typeof m.words === "string") hands.setWords(m.words);
      if (typeof m.ack === "number") { const t = went.get(m.ack); if (t !== undefined) { went.delete(m.ack); out = Math.max(0, out - 1); const ms = performance.now() - t; long = Math.max(SMALL, Math.min(LONG, long + (ms > 120 ? -80 : ms < 60 ? 20 : 0))); } }
      if (m.notes?.length) void post("took", JSON.stringify({ ids: takeNotes(m.notes) }));
    };
    const join = async () => {
      let read: ReadableStreamDefaultReader<string> | null = null;
      try {
        const r = await fetch(`${HELPER_ORIGIN}/phone/pad/moves`, { cache: "no-store", signal: stop.signal });
        if (!r.ok || !r.body) throw new Error(String(r.status));
        read = r.body.pipeThrough(new TextDecoderStream()).getReader();
        let rest = "";
        for (;;) {
          const { done, value } = await read.read();
          if (done) break;
          const lines = (rest + value).split("\n");
          rest = lines.pop()!;
          for (const l of lines) { const m = l ? lineOf(l) : null; if (m) hear(m); }
        }
      } catch { /* off, or the Helper went: asked again below */ } finally { void read?.cancel().catch(() => {}); }
      if (phone) phoneIs(false);
      if (!over) retry = window.setTimeout(() => void join(), 4000);
    };
    document.addEventListener("visibilitychange", tell);
    void join();
    raf = requestAnimationFrame(frame);
    return () => { over = true; document.removeEventListener("visibilitychange", tell); stop.abort(); window.clearTimeout(retry); cancelAnimationFrame(raf); cancelAnimationFrame(statePaint); off(); hands.dispose(); setView(null); };
  }, [on, wanted, stage, mark, model]);

  if (!view?.phone) return null;
  return <div data-phone-hand="on" style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 5 }}><HandOver hands={view.hands} state={view.state} /></div>;
}
