"use client";
/**
 * WHAT IT MADE (J, 2026-11-15, reading 10 of Pleo/handovers/open/dockleft/j-words.md: "the age portion at the bottom
 * should be a whole new page per coordinator that shows its final products per chat so i know what it worked on,
 * images per line"). One line per finished chat, newest first: its emoji and code word, what J got in plain words,
 * the day, and its pictures on the line (every round that names it; a press opens one big). Archived chats fold
 * under a strip.
 *
 * Props `{ coord, feed, colour, priv }`; `base` is where pictures are read (the live feed's door when left out).
 */
import * as React from "react";
import { moltenClass, moltenSeed } from "@/core/ui/molten";
import { useLive } from "../feed";
import { pictureKind, pictureUrl, type LaneChat, type LanesFeed } from "../lanes";
import type { Colours } from "../manager";
import { scrub } from "../privacy";
import { KindsShelf } from "../kinds";
import { dayOf, productsOf, type ProductLine, type ProductPicture } from "./voidFeed";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const INK = "#f6f1ff", SOFT = "#d9d0ee", DIM = "#9aa6b8";
const EDGE = "0 1px 2px #000, 0 0 4px #000";

export interface ProductsPageProps {
  coord: LaneChat | null;
  feed: LanesFeed | null;
  colour: Colours;
  priv: boolean;
  base?: string;
  onBack?: () => void;
  className?: string;
  style?: React.CSSProperties;
}

type Big = { line: ProductLine; at: number } | null;

function Thumb({ p, base, colour, onOpen }: { p: ProductPicture; base: string; colour: Colours; onOpen: () => void }) {
  const kind = pictureKind(p.picture);
  return (
    <button type="button" data-products-thumb={`${p.round}:${p.key}`} title={`${p.title} · ${p.label}${p.chosen ? " · your pick" : ""}`} aria-label={`Open ${p.title}, ${p.label}, big`} onClick={onOpen}
      style={{ flex: "0 0 auto", width: 54, height: 36, padding: 0, borderRadius: 5, overflow: "hidden", background: "#000", border: p.chosen ? `2px solid ${colour.inner}` : "1px solid rgba(255,255,255,.28)", boxShadow: p.chosen ? `0 0 7px ${colour.outer}` : "none" }}>
      {kind === "image"
        ? <img src={pictureUrl(base, p.picture)} alt="" loading="lazy" draggable={false} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
        : <span style={{ fontSize: 9.5, color: SOFT }}>page</span>}
    </button>
  );
}

function Line({ line, base, colour, priv, onOpen }: { line: ProductLine; base: string; colour: Colours; priv: boolean; onOpen: (at: number) => void }) {
  const x = line.chat;
  const code = (x.code || "").toUpperCase() || (priv ? "a chat" : x.name);
  return (
    <li data-products-line={x.id} style={{ display: "grid", gridTemplateColumns: "22px minmax(0, 1fr) auto", columnGap: 8, rowGap: 4, alignItems: "baseline", padding: "8px 10px", borderBottom: "1px solid rgba(255,255,255,.08)" }}>
      <span aria-hidden style={{ fontSize: 15, lineHeight: 1 }}>{x.emoji || "•"}</span>
      <span style={{ minWidth: 0 }}>
        <b data-products-code="" style={{ color: colour.inner, fontSize: 12, letterSpacing: ".04em", textShadow: EDGE }}>{code}</b>
        <span data-products-got="" style={{ display: "block", fontSize: 12, color: INK, overflowWrap: "anywhere", textShadow: EDGE }}>{scrub(priv, line.got) || <i style={{ color: DIM }}>No report written.</i>}</span>
      </span>
      <span data-products-day="" style={{ fontSize: 11, color: SOFT, whiteSpace: "nowrap" }}>{dayOf(line.at)}</span>
      {line.pictures.length ? (
        <span data-products-pictures={line.pictures.length} style={{ gridColumn: "2 / 4", display: "flex", gap: 5, overflowX: "auto", paddingBottom: 2, scrollbarWidth: "thin" }}>
          {line.pictures.map((p, i) => <Thumb key={`${p.round}:${p.key}`} p={p} base={base} colour={colour} onOpen={() => onOpen(i)} />)}
        </span>
      ) : null}
    </li>
  );
}

/** One picture big, over the page; arrows step through the line's pictures, Escape or a press outside closes it. */
function BigPicture({ big, base, colour, onStep, onClose }: { big: NonNullable<Big>; base: string; colour: Colours; onStep: (by: number) => void; onClose: () => void }) {
  const p = big.line.pictures[big.at]!;
  const n = big.line.pictures.length;
  React.useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); else if (e.key === "ArrowRight") onStep(1); else if (e.key === "ArrowLeft") onStep(-1); else return; e.stopPropagation(); };
    window.addEventListener("keydown", on, true);
    return () => window.removeEventListener("keydown", on, true);
  }, [onClose, onStep]);
  const src = pictureUrl(base, p.picture);
  return (
    <div role="dialog" aria-label={`${p.title}, ${p.label}`} data-products-big={`${p.round}:${p.key}`} onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 90, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, padding: 24, background: "rgba(0,0,0,.9)" }}>
      {pictureKind(p.picture) === "image"
        ? <img src={src} alt={p.label} onClick={(e) => e.stopPropagation()} style={{ maxWidth: "min(1100px, 92vw)", maxHeight: "78vh", objectFit: "contain", borderRadius: 8, border: `2px solid ${colour.outer}`, background: "#000" }} />
        : <iframe title={p.label} src={src} onClick={(e) => e.stopPropagation()} style={{ width: "min(1100px, 92vw)", height: "78vh", border: `2px solid ${colour.outer}`, borderRadius: 8, background: "#fff" }} />}
      <span onClick={(e) => e.stopPropagation()} style={{ display: "flex", alignItems: "center", gap: 12, fontFamily: mono, fontSize: 12.5, color: INK }}>
        {n > 1 ? <button type="button" data-products-step="-1" onClick={() => onStep(-1)} style={{ padding: "2px 10px", borderRadius: 6, border: "1px solid rgba(255,255,255,.3)" }}>◂</button> : null}
        <span>{p.title} · {p.label}{p.chosen ? " · your pick" : ""} · {big.at + 1} of {n}</span>
        {n > 1 ? <button type="button" data-products-step="1" onClick={() => onStep(1)} style={{ padding: "2px 10px", borderRadius: 6, border: "1px solid rgba(255,255,255,.3)" }}>▸</button> : null}
        <button type="button" data-products-close="" onClick={onClose} style={{ padding: "2px 10px", borderRadius: 6, border: "1px solid rgba(255,255,255,.3)" }}>Close</button>
      </span>
    </div>
  );
}

export function ProductsPage({ coord, feed, colour, priv, base: given, onBack, className, style }: ProductsPageProps) {
  const liveBase = useLive((s) => s.lanes.base);
  const base = given ?? liveBase;
  const { done, archived } = React.useMemo(() => productsOf(feed, coord), [feed, coord]);
  const [big, setBig] = React.useState<Big>(null);
  const step = React.useCallback((by: number) => setBig((b) => (b ? { ...b, at: (b.at + by + b.line.pictures.length) % b.line.pictures.length } : b)), []);
  const close = React.useCallback(() => setBig(null), []);
  const who = coord ? (coord.code || coord.name) : "the coordinator";
  return (
    <section data-products-page={coord?.id ?? ""} aria-label={`What ${who} made`} className={className}
      style={{ display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden", background: "#000", color: INK, fontFamily: mono, ...style }}>
      <header className={moltenClass(colour.block)} style={{ ...(moltenSeed(`${coord?.id ?? "products"}:head`) as React.CSSProperties), flex: "0 0 auto", display: "flex", alignItems: "baseline", gap: 10, padding: "10px 12px", borderRadius: 0, borderBottom: `3px solid ${colour.inner}`, filter: colour.turn ? `hue-rotate(${colour.turn}deg)` : undefined, textShadow: EDGE }}>
        <span data-molten="" />
        {onBack ? <button type="button" data-products-back="" onClick={onBack} style={{ fontSize: 12, color: INK }}>◂ Back</button> : null}
        <b style={{ fontSize: 14, color: "#fff" }}>What {who} made</b>
        <span style={{ fontSize: 11.5, color: SOFT }}>{done.length} finished{archived.length ? ` · ${archived.length} archived` : ""}</span>
      </header>
      <div style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", scrollbarWidth: "thin", scrollbarColor: `${colour.outer} transparent` }}>
        <KindsShelf feed={feed} coord={coord} accent={colour.inner} />
        {done.length
          ? <ol data-products-list={done.length} style={{ margin: 0, padding: 0, listStyle: "none" }}>{done.map((l) => <Line key={l.chat.id} line={l} base={base} colour={colour} priv={priv} onOpen={(at) => setBig({ line: l, at })} />)}</ol>
          : <p data-products-empty="" style={{ margin: 0, padding: "12px", fontSize: 12, color: DIM }}>Nothing finished under {who} yet.</p>}
        {archived.length ? (
          <details data-products-archived={archived.length} style={{ borderTop: `1px solid ${colour.outer}66` }}>
            <summary style={{ cursor: "pointer", padding: "7px 12px", fontSize: 12, fontWeight: 800, color: colour.inner, background: "rgba(255,255,255,.04)" }}>Archived · {archived.length}</summary>
            <ol style={{ margin: 0, padding: 0, listStyle: "none", opacity: 0.8 }}>{archived.map((l) => <Line key={l.chat.id} line={l} base={base} colour={colour} priv={priv} onOpen={(at) => setBig({ line: l, at })} />)}</ol>
          </details>
        ) : null}
      </div>
      {big ? <BigPicture big={big} base={base} colour={colour} onStep={step} onClose={close} /> : null}
    </section>
  );
}
