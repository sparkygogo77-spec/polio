"use client";
/**
 * 💠 POLISH2 (J's 15-mark Mark up of the coordinator panel, 18 Nov 2026, 07:21 UTC). The small pieces the panel's
 * head and chat panes are made of after it:
 *
 *   · `tightAge`, `AgeMark`: an age reads "5h" / "5m", small and thick, in the bottom right of its box (marks 3, 9, 14);
 *   · `PcBar`: the long bar on a pane: what the chat uses on J's PC, with the usage dot inside it (marks 1, 6, 12).
 *     Three things it can hold (`PcBarLook`): a, RAM as words and a bar, then CPU; b, RAM, the context ring, the last
 *     step; c, RAM over the turn as a small line, then RAM now. The dot is lit and pulsing while the chat's turn runs
 *     and dark while it is idle;
 *   · `SolidCube`: the cube for things to look at, solid, its three faces red, green and light blue (mark 5);
 *   · `PicturePeek`: a question's pictures to the right of the column while its chat's info row is under the pointer
 *     (mark 13). Never takes the pointer, so it cannot flicker.
 *
 * Shown only: nothing here is written into the site, an export or a request.
 */
import * as React from "react";
import { bareLabel } from "@/features/rounds/rateRules";
import { createPortal } from "react-dom";
import type { LaneChat } from "../lanes";
import { SafePicture } from "../RoundSwap";
import { areaColour, cpuWords, memWords, pillShare, type OwnerCost } from "../manager";
import { KitText } from "../skilltree/KitText";

/** "5 min" → "5m", "5 h" → "5h", "12 s" → "12s", "3 d" → "3d". */
export function tightAge(age: string): string {
  return age.replace(/\s*min$/, "m").replace(/\s+([a-z])$/i, "$1");
}

const SANS = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";
/** An age, small and thick, sitting at the foot of the row it is in. */
export function AgeMark({ age, style }: { age: string; style?: React.CSSProperties }) {
  if (!age) return null;
  return (
    <span data-manager-age="" className="shrink-0" style={{ alignSelf: "flex-end", font: `800 10.5px/1 ${SANS}`, letterSpacing: ".01em", fontVariantNumeric: "tabular-nums", color: "#fff", opacity: 0.92, ...style }}>
      {tightAge(age)}
    </span>
  );
}

/** Whether a chat is using usage now (its turn runs), and what it has used, in words. */
export function usageOf(chat: LaneChat): { on: boolean; words: string } {
  const on = chat.state === "work";
  const k = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(Math.round(n)));
  const parts = [
    typeof chat.contextTokens === "number" ? `${k(chat.contextTokens)} tokens` : "",
    typeof chat.contextPct === "number" ? `${Math.round(chat.contextPct)}% of its context` : "",
    typeof chat.steps === "number" ? `${chat.steps}${typeof chat.budget === "number" && chat.budget > 0 ? `/${chat.budget}` : ""} steps` : "",
  ].filter(Boolean);
  return { on, words: `${on ? "Using usage now: its turn is running" : "Not using usage: no turn is running"}${parts.length ? ` · ${parts.join(" · ")}` : " · its tokens show once the Helper on your PC passes them"}` };
}

export type PcBarLook = "a" | "b" | "c";
export const PCBAR_KEY = "polio.manager.pcbar";
/** The look in use: "b", J's pick of the round polish2-pcbar-1 (26 Nov: memory, the context ring, then the chat's last step), unless this browser was told another. */
export function readPcBarLook(): PcBarLook {
  try { const v = localStorage.getItem(PCBAR_KEY); return v === "a" || v === "c" ? v : "b"; } catch { return "b"; }
}

/** RAM over the turn, per chat: what this page has read since it opened (never kept). */
const TRAIL = new Map<string, number[]>();
function useTrail(id: string, mem: number | null): number[] {
  const [, bump] = React.useState(0);
  React.useEffect(() => {
    if (mem === null) return;
    const t = TRAIL.get(id) ?? [];
    t.push(mem);
    if (t.length > 40) t.shift();
    TRAIL.set(id, t);
    bump((n) => n + 1);
  }, [id, mem]);
  return TRAIL.get(id) ?? [];
}

export const PANE_POLISH_CSS = `@keyframes pane-usage-pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.72);opacity:.55}}
@media (prefers-reduced-motion: reduce){[data-manager-usage]{animation:none!important}}
[data-manager-column-body]{scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.28) transparent}
/* 🖥 CPANEL5 (J, 6 Dec 09:44: "the default chat pane a fifth of the coordinator panel, so the 5 that can be running fill it"): docked, a shut pane is at least a fifth of the body (the gaps between five taken off). */
[data-manager-column-body][data-fifth]{container-type:size}
[data-manager-column-body][data-fifth] [data-manager-pane]:not([data-open="1"]){min-height:calc(20cqh - 7px)}
[data-agents-left] *{scrollbar-width:none!important}
[data-agents-left] *::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}
@keyframes pane-caret{0%,49%{opacity:1}50%,100%{opacity:0}}
[data-terminal-caret]{animation:pane-caret 1.06s steps(1) infinite}
@media (prefers-reduced-motion: reduce){[data-terminal-caret]{animation:none!important}}
[data-manager-bar]:focus-within{box-shadow:inset 0 0 0 1px rgba(159,227,255,.55)}
[data-manager-bar] input:focus{outline:none}
[data-manager-icon-key]:not(:disabled):hover{filter:brightness(1.25)}
[data-press-key]{transition:transform .12s cubic-bezier(.3,1.5,.55,1),box-shadow .12s ease,filter .12s ease}
[data-press-key][data-down]{transform:scale(.94);box-shadow:inset 0 2px 5px rgba(0,0,0,.75),inset 0 0 0 1px rgba(0,0,0,.4)!important;filter:brightness(.88);transition-duration:.04s}
@media (prefers-reduced-motion: reduce){[data-press-key],[data-press-key][data-down]{transform:none;transition:filter .12s ease}[data-press-key][data-down]{box-shadow:none!important;filter:brightness(1.45)}}`;

/**
 * 🪟 BEZEL (J, 23 Nov: "a tactile press in and out on let go"): a key sinks while it is held (pointer or Enter/Space)
 * and springs back out on release. Spread on a button that carries `data-press-key`; the look is in PANE_POLISH_CSS.
 */
export function pressKeyProps<T extends HTMLElement>(): Pick<React.HTMLAttributes<T>, "onPointerDown" | "onPointerUp" | "onPointerLeave" | "onPointerCancel" | "onKeyDown" | "onKeyUp" | "onBlur"> {
  const down = (e: React.SyntheticEvent<T>) => { e.currentTarget.dataset.down = ""; };
  const up = (e: React.SyntheticEvent<T>) => { delete e.currentTarget.dataset.down; };
  const key = (e: React.KeyboardEvent<T>) => e.key === "Enter" || e.key === " ";
  return { onPointerDown: down, onPointerUp: up, onPointerLeave: up, onPointerCancel: up, onBlur: up, onKeyDown: (e) => { if (key(e)) down(e); }, onKeyUp: (e) => { if (key(e)) up(e); } };
}

/** A colour turned round the colour wheel by `deg` (the shape pencil is the line pencil's sibling, not its twin). */
export function turnHue(hex: string, deg: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1]!, 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (((h * 60 + deg) % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * sat, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), o = l - c / 2;
  const [a, bb, cc] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = (v: number) => Math.round((v + o) * 255).toString(16).padStart(2, "0");
  return `#${to(a)}${to(bb)}${to(cc)}`;
}

/**
 * 🪪 CARD mark 3 (J circled "memory ?" and the usage dot with no words, 24 Nov: read as clutter): while the Helper has
 * not said what a chat uses on the PC, its card shows no bar at all. Set false to bring the "memory ?" bar back.
 */
export const FOLD_UNKNOWN_PC = true;

/**
 * The PC-use bar of a chat pane. `cost` null: nothing of the chat runs on the PC (`pcKnown`), or the Helper has not
 * said yet. Hovering it tells each kind's share and the chat's usage (the pane shows them under the row).
 */
export function PcBar({ chat, cost, heaviest, pcKnown, priv, look, last, onOver }: { chat: LaneChat; cost: OwnerCost | null; heaviest: number; pcKnown: boolean; priv: boolean; look: PcBarLook; last: string; onOver: (on: boolean) => void }) {
  const use = usageOf(chat);
  const trail = useTrail(chat.id, cost ? cost.memBytes : null);
  if (FOLD_UNKNOWN_PC && !cost && !pcKnown) return null;
  const mem = cost ? (priv ? "memory" : memWords(cost.memBytes)) : pcKnown ? "0 MB" : "memory ?";
  const share = cost ? pillShare(cost.memBytes, heaviest) : 0;
  const cpu = cost ? cpuWords(cost.cpu).replace(/^CPU\s*/, "") : "";
  const ctx = typeof chat.contextPct === "number" ? Math.max(0, Math.min(100, Math.round(chat.contextPct))) : null;
  const title = cost ? "What this chat uses on your PC: hover for each kind's share and its usage" : pcKnown ? "Nothing of this chat runs on your PC now" : "PC cost shows once the Helper on your PC is on and updated";
  const dim = "rgba(255,255,255,.62)";
  let inside: React.ReactNode;
  if (look === "b") {
    const r = 4.5, c = 2 * Math.PI * r;
    inside = (
      <>
        <span data-manager-mem="" className="shrink-0">{mem}</span>
        {ctx !== null ? (
          <span data-manager-pcbar-context={ctx} className="inline-flex shrink-0 items-center gap-0.5" style={{ color: "#b9f2c8" }}>
            <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden><circle cx={6} cy={6} r={r} fill="none" stroke="rgba(255,255,255,.25)" strokeWidth={2} /><circle cx={6} cy={6} r={r} fill="none" stroke="#b9f2c8" strokeWidth={2} strokeDasharray={`${((c * ctx) / 100).toFixed(2)} ${c.toFixed(2)}`} transform="rotate(-90 6 6)" /></svg>
            {ctx}%
          </span>
        ) : null}
        <span data-manager-pcbar-last="" className="min-w-0 flex-1 truncate" style={{ color: dim, fontWeight: 600 }}><KitText text={last} /></span>
      </>
    );
  } else if (look === "c") {
    /* drawn between its own low and high, so a small change over the turn still shows */
    const n = trail.length, low = Math.min(...(n ? trail : [0])), span = Math.max(1, Math.max(...(n ? trail : [1])) - low);
    const pts = n > 1 ? trail.map((v, i) => `${((i / (n - 1)) * 100).toFixed(1)},${(10.5 - ((v - low) / span) * 9).toFixed(1)}`).join(" ") : "0,6 100,6";
    inside = (
      <>
        <svg data-manager-pcbar-trail={n} className="min-w-0 flex-1" height={12} viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden>
          <polyline points={pts} fill="none" stroke={cost ? "#3dffae" : "rgba(255,255,255,.3)"} strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        <span data-manager-mem="" className="shrink-0">{mem}</span>
      </>
    );
  } else {
    inside = (
      <>
        <span data-manager-mem="" className="shrink-0">{mem}</span>
        <span aria-hidden className="block min-w-0 flex-1" style={{ height: 4, borderRadius: 2, background: "rgba(255,255,255,.22)" }}>
          <span data-manager-pill-bar="" className="block h-full" style={{ width: `${Math.round(share * 100)}%`, borderRadius: 2, background: "#3dffae" }} />
        </span>
        {cpu ? <span data-manager-cpu="" className="shrink-0" style={{ color: dim }}>{cpu} CPU</span> : null}
      </>
    );
  }
  return (
    <span data-manager-pill="" data-manager-pcbar={look} data-empty={cost ? undefined : "1"} tabIndex={0} title={title}
      onMouseEnter={() => onOver(true)} onMouseLeave={() => onOver(false)} onFocus={() => onOver(true)} onBlur={() => onOver(false)}
      className="inline-flex min-w-0 items-center"
      style={{ flex: "0 1 132px", maxWidth: 132, height: 18, boxSizing: "border-box", gap: 6, padding: "0 8px 0 4px", borderRadius: 999, background: "rgba(4,6,12,.74)", border: "1px solid rgba(255,255,255,.34)", color: "#fff", textShadow: "none", font: `800 10px/1 ${SANS}`, fontVariantNumeric: "tabular-nums", cursor: "help" }}>
      <span data-manager-usage={use.on ? "on" : "off"} role="img" aria-label={use.words} className="inline-block shrink-0 rounded-full"
        style={{ width: 10, height: 10, boxSizing: "border-box", background: use.on ? "#3dffae" : "#141922", border: `1px solid ${use.on ? "#dcfff1" : "#56607a"}`, boxShadow: use.on ? "0 0 7px #3dffae" : "none", animation: use.on ? "pane-usage-pulse 1.2s ease-in-out infinite" : "none" }} />
      {inside}
    </span>
  );
}

/** The cube, solid: top light blue, left red, right green, dark lines between, so it reads on any pane. */
export function SolidCube({ size = 18 }: { size?: number }) {
  return (
    <svg data-manager-cube-solid="" width={size} height={size} viewBox="0 0 20 20" aria-hidden style={{ display: "block", filter: "drop-shadow(0 1px 1px rgba(0,0,0,.7))" }}>
      <g stroke="#0b0d12" strokeWidth={0.9} strokeLinejoin="round">
        <polygon data-face="top" points="10,1 18.5,5.5 10,10 1.5,5.5" fill="#7fd4ff" />
        <polygon data-face="left" points="1.5,5.5 10,10 10,19 1.5,14.5" fill="#ff4d4d" />
        <polygon data-face="right" points="18.5,5.5 18.5,14.5 10,19 10,10" fill="#3ddc6a" />
      </g>
    </svg>
  );
}

export type PeekPictures = { id: string; chat: string; title: string; pictures: { key: string; label: string; src: string }[]; right: number; top: number; /** 💬 CHATBOX: from the "Asking you" line: which of the chat's open questions this is (0 = newest) and how many. */ at?: number; of?: number };
/** A question's (or a picture round's) pictures, right of the column, while its chat's info row is under the pointer. */
export function PicturePeek({ peek }: { peek: PeekPictures | null }) {
  /* 💬 CHATBOX: from the ask line a question with no pictures still shows its words and place. */
  if (!peek || (!peek.pictures.length && peek.of == null) || typeof document === "undefined") return null;
  const left = Math.round(peek.right + 10);
  const width = Math.max(220, Math.min(460, window.innerWidth - left - 12));
  const across = peek.pictures.length > 1 ? 2 : 1;
  const rows = Math.ceil(peek.pictures.length / across);
  const tall = 46 + rows * ((width / across) * (2 / 3) + 22);
  const top = Math.round(Math.max(8, Math.min(peek.top, window.innerHeight - tall - 8)));
  return createPortal(
    <div data-manager-peek-pictures={peek.id} data-for={peek.chat} data-peek-at={peek.at} data-peek-of={peek.of} role="tooltip" className="fixed z-[70] flex flex-col gap-1.5 rounded-xl"
      style={{ left, top, width, boxSizing: "border-box", padding: 8, pointerEvents: "none", background: "rgba(8,4,16,.94)", border: "1px solid rgba(255,255,255,.3)", boxShadow: "0 8px 30px rgba(0,0,0,.7)", color: "#f6f1ff", font: `600 11px/1.3 ${SANS}` }}>
      <b style={{ color: "#fff", overflowWrap: "anywhere" }}>{peek.title}</b>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))` }}>
        {peek.pictures.map((p) => (
          <figure key={p.key} data-manager-peek-picture={p.key} className="m-0 flex flex-col gap-0.5">
            {p.src ? <SafePicture src={p.src} alt={p.label} style={{ display: "block", width: "100%", aspectRatio: "3 / 2", objectFit: "contain", borderRadius: 4, background: "#000" }} /> : null}
            <figcaption className="truncate" style={{ fontSize: 10, color: "#d9d0ee" }}>{p.key.toUpperCase()} · {bareLabel(p)}</figcaption>
          </figure>
        ))}
      </div>
      {peek.of != null ? (
        <span data-peek-foot="" style={{ color: "#a59fb8", fontSize: 10 }}>
          {peek.of > 1 ? `Question ${(peek.at ?? 0) + 1} of ${peek.of} · wheel for the next · ` : ""}press to open it whole
        </span>
      ) : null}
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------ J's second Mark up (18 Nov 2026, 16:42 UTC) */

/** The head's C-number: a clean DIN-style face that is on J's PC already (nothing is downloaded), then near kin. */
export const HEAD_FONT = "'Bahnschrift', 'DIN Alternate', 'Avenir Next', 'Segoe UI Variable Display', 'Segoe UI', system-ui, sans-serif";

/** Mark 7: "Opus 5.5" + "medium" reads "O5.5M"; Fable "F5.2", Sonnet "S5.5", Haiku "H5.5"; high "H", low "L", xhigh "XH", max "MAX". */
export function shortModel(model: string, effort = ""): string {
  const m = model.trim();
  if (!m) return "";
  const word = (m.match(/[A-Za-z]+/) ?? [""])[0], n = (m.match(/\d+(?:\.\d+)?/) ?? [""])[0];
  const e = effort.trim().toLowerCase();
  const tail = e === "xhigh" ? "XH" : e === "max" ? "MAX" : e ? e[0]!.toUpperCase() : "";
  return `${word ? word[0]!.toUpperCase() : ""}${n}${tail}` || m;
}
/** The model button's words: "O5.5M", and "O5.5M → F5.2H" while another was asked for and not yet set. */
export function shortChip(now: { model: string; effort: string } | null, asked: { model: string; effort: string } | null): string {
  const was = now ? shortModel(now.model, now.effort) : "?";
  return asked && !(now && now.model === asked.model && now.effort === asked.effort) ? `${was} → ${shortModel(asked.model, asked.effort)}` : was;
}
/** The same in whole words, for the hover. */
export function longChip(now: { model: string; effort: string } | null, asked: { model: string; effort: string } | null): string {
  const say = (m: { model: string; effort: string }) => (m.effort ? `${m.model}, ${m.effort} effort` : m.model);
  return `${now ? `Runs on ${say(now)}` : "Its model is not said"}${asked && !(now && now.model === asked.model && now.effort === asked.effort) ? `; ${say(asked)} asked for` : ""}. Press to ask for another.`;
}

const GLYPH: Record<string, React.ReactNode> = {
  /* a page with its top bar: the site Builder */
  builder: <><rect x="7" y="8.5" width="10" height="7" rx="1" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M7 11h10" stroke="currentColor" strokeWidth="1.4" /></>,
  /* a cube: 3D work */
  blender: <path d="M12 7.6l4.4 2.3v4.4L12 16.6l-4.4-2.3V9.9zM7.6 9.9L12 12.2l4.4-2.3M12 12.2v4.4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />,
  /* a prompt: the console */
  console: <path d="M7.5 9.5l3 2.5-3 2.5M12.5 15h4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />,
  /* a tick: tests */
  tests: <path d="M7.8 12.2l2.8 2.8 5.6-5.8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />,
};
/**
 * Mark 3: after the C-number, one folder for each build its chats work on (the Builder, Blender, the console …), in
 * that build's colour with its sign on the front. Hover says the build and how many chats are on it.
 */
export function BuildIcons({ areas }: { areas: { area: string; count: number }[] }) {
  if (!areas.length) return null;
  return (
    <span data-manager-builds={areas.length} className="inline-flex shrink-0 items-center" style={{ gap: 5 }}>
      {areas.slice(0, 6).map((a) => {
        const key = a.area.trim().toLowerCase(), tint = areaColour({ area: a.area }) || "#b9b3c9";
        const words = `${a.area}: ${a.count} ${a.count === 1 ? "chat" : "chats"} working on it`;
        return (
          <span key={a.area} data-manager-build={a.area} role="img" aria-label={words} title={words} tabIndex={0} className="inline-flex" style={{ color: "#06101a", cursor: "help" }}>
            <svg width="26" height="22" viewBox="0 0 24 20" aria-hidden>
              <path d="M2 4.2C2 3 3 2 4.2 2h4.3c.7 0 1.3.3 1.7.9l.9 1.3h8.7C21 4.2 22 5.2 22 6.4v9.4c0 1.2-1 2.2-2.2 2.2H4.2C3 18 2 17 2 15.8z" fill={tint} stroke="rgba(0,0,0,.55)" strokeWidth="1" />
              <path d="M2 7h20" stroke="rgba(255,255,255,.55)" strokeWidth="1" />
              {GLYPH[key] ?? <text x="12" y="15.6" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="currentColor" fontFamily={SANS}>{(a.area.trim()[0] ?? "?").toUpperCase()}</text>}
            </svg>
          </span>
        );
      })}
    </span>
  );
}

/** Marks 9 and 11: one small picture button on a chat's message line; its hover label says what it does. */
export function IconKey({ label, on = true, tint = "#9fe3ff", look, children, ...rest }: { label: string; on?: boolean; tint?: string; /** 🎨 HUEFONT: J's own colours for one key (any CSS colour): its icon, its edge, its fill. */ look?: { ink?: string; edge?: string; fill?: string }; children: React.ReactNode } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "title" | "aria-label">) {
  return (
    <button type="button" data-manager-icon-key="" data-press-key="" title={label} aria-label={label} {...pressKeyProps<HTMLButtonElement>()} {...rest}
      className="inline-flex shrink-0 items-center justify-center" style={{ width: 22, height: 22, borderRadius: 6, border: `1px solid ${on ? tint : "#5b6472"}88`, background: on ? `${tint}26` : "transparent", color: on ? tint : "#5b6472", boxShadow: on ? `0 1px 0 ${tint}40, inset 0 1px 0 rgba(255,255,255,.12)` : "none", ...(look?.edge ? { borderColor: look.edge } : {}), ...(look?.fill ? { background: `color-mix(in oklch, ${look.fill} ${on ? 30 : 14}%, transparent)` } : {}), ...(look?.ink ? { color: look.ink, opacity: on ? 1 : 0.55 } : {}) }}>
      {children}
    </button>
  );
}
