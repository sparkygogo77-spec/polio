"use client";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { docAt, KIND_WORDS, type ResearchDoc, type Source, type Thought, type ThoughtKind } from "./format";

/** Each kind of thought has its own colour, so he reads what the chat is doing at a glance. */
export const KIND_HUE: Record<ThoughtKind, number> = { plan: 280, search: 220, read: 190, found: 150, doubt: 40, wrote: 330, check: 100 };
export const kindColour = (k: ThoughtKind, a = 1) => `oklch(0.78 0.15 ${KIND_HUE[k]} / ${a})`;
/** One hue per era or band, in order. */
export const bandColour = (i: number, a = 1) => `oklch(0.78 0.14 ${(200 + i * 67) % 360} / ${a})`;

export const CSS = `
.rs-page{min-height:100%;color:var(--fg);font-size:calc(14px*var(--font-scale));}
.rs-page *{box-sizing:border-box}
.rs-desk{height:100%;display:flex;justify-content:center;padding:14px 18px;min-height:0}
.rs-sheet{width:100%;max-width:1180px;max-height:100%;overflow:auto;align-self:flex-start;container-type:inline-size;border:1px solid var(--border);border-radius:14px;background:oklch(0.14 0.02 var(--void-h) / .78);box-shadow:0 18px 60px rgba(0,0,0,.55),0 0 24px oklch(0.7 0.12 var(--accent-h) / .08)}
.rs-fit{display:flex;flex-direction:column;align-self:stretch;overflow:hidden}
.rs-body{flex:1;min-height:340px;display:grid;grid-template-rows:minmax(0,1fr);gap:14px;padding:0 10px}
.rs-col{display:flex;flex-direction:column;min-height:0;height:100%;overflow:hidden}
.rs-scroll{flex:1;min-height:0;overflow:auto}
.rs-tabs{display:flex;gap:4px;flex:none;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid var(--border)}
.rs-drawer{position:absolute;top:0;bottom:34px;right:0;width:min(380px,92%);background:oklch(0.12 0.02 var(--void-h) / .98);box-shadow:-12px 0 40px rgba(0,0,0,.6);border-radius:10px;z-index:2}
.rs-float .rs-fit{height:100%;overflow:auto}
@container (max-width: 760px){.rs-body[data-columns]{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:minmax(300px,1fr) minmax(220px,1fr)}.rs-fit{overflow:auto}}
.rs-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start}
@container (max-width: 760px){.rs-two{grid-template-columns:minmax(0,1fr)}}
.rs-float{display:flex;flex-direction:column;overflow:hidden;min-width:340px;min-height:240px;border:1px solid var(--border);border-radius:14px;background:oklch(0.13 0.02 var(--void-h) / .94);box-shadow:0 18px 60px rgba(0,0,0,.6)}
.rs-float .rs-desk{display:block;padding:0;height:100%}
.rs-float .rs-sheet{max-height:none;overflow:visible;border:0;box-shadow:none;background:none;border-radius:0}
.rs-page ::-webkit-scrollbar{width:6px;height:0}
.rs-page ::-webkit-scrollbar-thumb{background:var(--border);border-radius:3px}
.rs-pane{border:1px solid var(--border);border-radius:10px;background:oklch(0.15 0.02 var(--void-h) / .72);box-shadow:0 0 24px oklch(0.7 0.12 var(--accent-h) / .06)}
.rs-h{font-weight:700;letter-spacing:-.01em}
.rs-chip{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--border);border-radius:999px;padding:1px 8px;font-size:11px;color:var(--fg-muted);text-decoration:none;position:relative;white-space:nowrap}
.rs-chip:hover{color:var(--fg);border-color:var(--accent)}
.rs-chip .rs-card{display:none;position:absolute;left:0;top:calc(100% + 6px);z-index:30;width:260px;white-space:normal;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--elevated);color:var(--fg);font-size:12px;line-height:1.4;box-shadow:var(--shadow-panel)}
.rs-chip:hover .rs-card{display:block}
.rs-btn{border:1px solid var(--border);border-radius:7px;padding:3px 10px;background:transparent;color:var(--fg-muted);font-size:12px;cursor:pointer;transition:transform var(--motion-fast)}
.rs-btn:hover{color:var(--fg);border-color:var(--accent)}
.rs-btn:active{transform:scale(var(--press-scale))}
.rs-btn[aria-pressed=true]{color:var(--accent-fg);background:var(--accent);border-color:var(--accent)}
.rs-writing{position:relative}
.rs-writing::after{content:"";display:inline-block;width:7px;height:1.05em;margin-left:3px;vertical-align:-2px;background:var(--accent);animation:rs-blink 1s steps(2) infinite}
@keyframes rs-blink{50%{opacity:0}}
@keyframes rs-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.rs-in{animation:rs-in var(--motion-slow) ease-out}
.rs-glow{box-shadow:0 0 0 1px var(--accent),0 0 18px var(--accent-soft)}
.rs-ring{transition:stroke-dasharray .9s cubic-bezier(.2,.8,.2,1)}
@keyframes rs-pop{0%{opacity:0;transform:scale(.7)}60%{transform:scale(1.06)}100%{opacity:1;transform:none}}
.rs-chip{animation:rs-pop .35s ease-out both}
@keyframes rs-slide{from{opacity:0;transform:translateX(-10px)}to{opacity:1;transform:none}}
[data-thought]{animation:rs-slide .4s ease-out both}
@keyframes rs-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.rs-rise{animation:rs-rise .6s cubic-bezier(.2,.8,.2,1) both}
@keyframes rs-page{from{opacity:0;transform:translateX(22px) rotateY(-6deg)}to{opacity:1;transform:none}}
.rs-pageflip{animation:rs-page .45s cubic-bezier(.2,.8,.2,1) both;transform-origin:left center}
@keyframes rs-sweep{from{background-position:-200% 0}to{background-position:200% 0}}
.rs-glow{background-image:linear-gradient(100deg,transparent 30%,oklch(0.8 0.12 var(--accent-h) / .10) 50%,transparent 70%);background-size:200% 100%;animation:rs-in var(--motion-slow) ease-out,rs-sweep 2.4s linear infinite}
.rs-btn{transition:transform var(--motion-fast),background .2s,border-color .2s,color .2s}
.rs-btn:hover{transform:translateY(-1px)}
@media (prefers-reduced-motion:reduce){.rs-ring,.rs-chip,[data-thought],.rs-rise,.rs-pageflip,.rs-in,.rs-glow,.rs-writing::after{animation:none!important;transition:none!important}}
.rs-noscroll{scrollbar-width:none}
.rs-noscroll::-webkit-scrollbar{display:none}
`;

export function Styles() { return <style>{CSS}</style>; }

export function SourceChip({ s, n }: { s?: Source; n?: number }) {
  if (!s) return null;
  const host = s.url ? (() => { try { return new URL(s.url).hostname.replace(/^www\./, ""); } catch { return ""; } })() : "";
  return (
    <a className="rs-chip" href={s.url || undefined} target="_blank" rel="noreferrer noopener" data-source={s.id}>
      {n != null && <b style={{ color: "var(--accent)" }}>{n}</b>}{s.title}
      <span className="rs-card"><b>{s.title}</b><br />{s.publisher ?? host}{s.date ? ` · ${s.date}` : ""}<br /><span style={{ color: "var(--fg-faint)" }}>{host}</span></span>
    </a>
  );
}

export function Kind({ k }: { k: ThoughtKind }) {
  return <span style={{ color: kindColour(k), fontWeight: 700, fontSize: 11, textTransform: "uppercase", letterSpacing: ".06em" }}>{KIND_WORDS[k]}</span>;
}

/** One thought: what it did, what it learnt (the educational line), the sources it touched. */
export function ThoughtLine({ t, doc, big, onHover, lit }: { t: Thought; doc: ResearchDoc; big?: boolean; onHover?: (fills?: string) => void; lit?: boolean }) {
  const src = (t.sources ?? []).map((id) => doc.sources.find((s) => s.id === id)).filter(Boolean) as Source[];
  return (
    <div className="rs-in" data-thought={t.kind} onMouseEnter={() => onHover?.(t.fills)} onMouseLeave={() => onHover?.(undefined)}
      style={{ borderLeft: `2px solid ${kindColour(t.kind, lit ? 1 : 0.5)}`, padding: big ? "6px 0 8px 10px" : "3px 0 5px 8px", background: lit ? kindColour(t.kind, 0.08) : undefined }}>
      <Kind k={t.kind} />
      <div style={{ fontSize: big ? 13.5 : 12.5, lineHeight: 1.45, marginTop: 1 }}>{t.text}</div>
      {t.learn && <div style={{ marginTop: 4, fontSize: big ? 12.5 : 11.5, color: kindColour("found"), lineHeight: 1.4 }}>Lesson: {t.learn}</div>}
      {src.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 4 }}>{src.map((s) => <SourceChip key={s.id} s={s} />)}</div>}
    </div>
  );
}

export function Ring({ p, size = 34 }: { p: number; size?: number }) {
  const r = size / 2 - 3, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} aria-label={`${Math.round(p * 100)}% compiled`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={3} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={3} className="rs-ring" strokeDasharray={`${c * p} ${c}`} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" fontSize={size * 0.28} fill="var(--fg)">{Math.round(p * 100)}</text>
    </svg>
  );
}

export function Switch<T extends string | number>({ value, options, onPick, label }: { value: T; options: { id: T; name: string }[]; onPick: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
      <span style={{ fontSize: 11, color: "var(--fg-faint)", marginRight: 2 }}>{label}</span>
      {options.map((o) => <button key={String(o.id)} className="rs-btn" aria-pressed={o.id === value} onClick={() => onPick(o.id)}>{o.name}</button>)}
    </div>
  );
}

/** Which look, kept per page (`?look=` wins, for the iterations' pictures). */
export function useLook(key: string, fallback: number): [number, (n: number) => void] {
  const [look, setLook] = useState(fallback);
  useEffect(() => {
    const q = Number(new URLSearchParams(window.location.search).get("look"));
    if (q >= 1 && q <= 4) { setLook(q); return; }
    try { const s = Number(localStorage.getItem(key)); if (s >= 1 && s <= 4) setLook(s); } catch { /* no storage */ }
  }, [key]);
  return [look, (n) => { setLook(n); try { localStorage.setItem(key, String(n)); } catch { /* no storage */ } }];
}

/**
 * Watch it compile: a finished doc replays its thinking one thought every
 * `stepMs`, the document filling in beside it; a live doc is shown as written.
 * `?at=0.6` freezes the replay at 60% (the iterations' pictures).
 */
export function useReplay(doc: ResearchDoc | null, stepMs = 1400): { view: ResearchDoc | null; playing: boolean; play: () => void; stop: () => void } {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    if (!doc) return;
    const a = Number(new URLSearchParams(window.location.search).get("at"));
    if (a > 0 && a < 1) setN(Math.max(1, Math.round(doc.thinking.length * a)));
  }, [doc]);
  const frozen = useMemo(() => typeof window !== "undefined" && Number(new URLSearchParams(window.location.search).get("at")) > 0, []);
  useEffect(() => {
    if (n == null || !doc || frozen) return;
    if (n >= doc.thinking.length) { const t = setTimeout(() => setN(null), 1200); return () => clearTimeout(t); }
    const t = setTimeout(() => setN(n + 1), stepMs);
    return () => clearTimeout(t);
  }, [n, doc, stepMs, frozen]);
  const view = useMemo(() => (doc && n != null ? docAt(doc, n) : doc), [doc, n]);
  return { view, playing: n != null, play: () => setN(1), stop: () => setN(null) };
}

export function Header({ doc, p, right }: { doc: ResearchDoc; p: number; right?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", flexWrap: "wrap" }}>
      <Ring p={p} />
      <div style={{ minWidth: 0, flex: "1 1 260px" }}>
        <div className="rs-h" style={{ fontSize: 20 }}>{doc.title}</div>
        <div style={{ color: "var(--fg-muted)", fontSize: 12.5 }}>{doc.question}</div>
      </div>
      <span style={{ fontSize: 11.5, color: doc.status === "done" ? "var(--up)" : "var(--warn)" }}>{doc.by?.emoji} {doc.by?.code} · {doc.status === "done" ? "finished" : "compiling now"}</span>
      {right}
    </div>
  );
}

export function Closing({ doc, style }: { doc: ResearchDoc; style?: CSSProperties }) {
  const c = doc.closing;
  if (!c.summary && !c.consensus && !c.thesis) return null;
  const row = (name: string, text: string, hue: number) => text && (
    <div style={{ borderLeft: `3px solid oklch(0.78 0.15 ${hue})`, padding: "4px 0 4px 12px" }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: `oklch(0.8 0.15 ${hue})` }}>{name}</div>
      <div style={{ lineHeight: 1.55, marginTop: 2 }}>{text}</div>
    </div>
  );
  return (
    <div className="rs-pane rs-in" data-closing style={{ padding: 16, display: "grid", gap: 12, ...style }}>
      {[row("Summary", c.summary, 220), row("Consensus", c.consensus, 150), row("Thesis", c.thesis, 330)].map((r, i) => r && <div key={i} className="rs-rise" style={{ animationDelay: `${i * 160}ms` }}>{r}</div>)}
    </div>
  );
}
