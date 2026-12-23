"use client";
/**
 * 📑 PROPERPAGES (J, 11 Dec 2026: "we need proper pages"): the keys of the panel's five pages, each a live thumbnail of
 * its page, and the frame that gives them their own pixels beside the page (never over it). Point at a key and × hides
 * that page; ⋯ brings hidden ones back and swaps the look. Four looks: a row on top, pictures down the left side, one
 * thin line, or a front page of big pictures.
 * 🎛 KNOBS (J, 23 Dec): Customise, beside ⋯, is J's own text size, spacing, colours and page order (`look/`). The page area
 * under the keys scales with his text size; the keys and Customise never do.
 */
import * as React from "react";
import { Ellipsis, LayoutGrid } from "lucide-react";
import { InfoTip } from "../queue/InfoTip";
import { useAnswered } from "../coordpanel/answered";
import { LOOKS, LOOK_NAME, PAGE, PAGE_IDS, TALL_LOOKS, isFlat, shownPages, type LookId, type PageId, type PagesState } from "./pages";
import { goHome, hideCPage, openCPage, setCLook, showCPage } from "./store";
import { Thumb, type ThumbFacts } from "./Thumb";
import { usePageFacts, type FactsFrom } from "./usePageFacts";
import { Customise, CustomiseKey } from "./look/Customise";
import { LOOK_CSS, foldPress } from "./look/css";
import { bodyVars, ordered, rootVars } from "./look/rules";
import { useLookStore, usePanelLook } from "./look/store";

const INK = "#f6f1ff", SOFT = "#b9b2cf", GROUND = "rgb(12, 10, 24)";
const SANS = "Inter, system-ui, sans-serif";

/** 🎡 WHEELBACK (J, 12 Dec: "move the indicator below it to the question thing you just made"): how many of J's sent prompts their chats have answered; it stood on the panel's line before. */
function AnsweredRing({ size = 13 }: { size?: number }) {
  const { done, of } = useAnswered();
  if (!of) return null;
  const c = 2 * Math.PI * 6, k = done / of, full = k >= 1;
  return (
    <span data-void-answered={`${done}/${of}`} title={`Answered: ${done} of the ${of} prompts you sent`} style={{ display: "inline-flex", alignItems: "center", gap: 2, flex: "none", color: full ? "#3dffae" : "#c9d2e3", fontSize: 11, lineHeight: "12px", fontWeight: 800, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
      <svg aria-hidden width={size} height={size} viewBox="0 0 16 16"><circle cx={8} cy={8} r={6} fill="none" stroke="#ffffff2e" strokeWidth={2.6} /><circle cx={8} cy={8} r={6} fill="none" stroke="#3dffae" strokeWidth={2.6} strokeLinecap="round" strokeDasharray={`${c * k} ${c}`} transform="rotate(-90 8 8)" /></svg>
      {done}/{of}
    </span>
  );
}

/** A page's key. `shape`: tile (picture over its name), side (narrow tile), chip (the thin line), big (front page). */
type Shape = "tile" | "side" | "chip" | "big" | "slim";
/** `look` adds round properpages-look-2's touches: rowline names only the open tile, slim names every chip, flat drops the boxes. */
function Key({ page, on, shape, facts, count, last, onPick, look }: { page: PageId; on: boolean; shape: Shape; facts: ThumbFacts; count: string; last: boolean; onPick: () => void; look?: LookId }) {
  const p = PAGE[page];
  const thumb = { tile: { height: 24 }, side: { height: 26 }, chip: { width: 30, height: 18, flex: "none" }, big: { height: 64 }, slim: { width: 22, height: 14, flex: "none" } }[shape] as React.CSSProperties;
  const row = shape === "chip" || shape === "slim";
  /* 🏷 ICONS3, round properpages-look-3: four of D (flat). flatname names only the open key, as rowline does. */
  const fewNames = look === "rowline" || look === "flatname";
  const named = shape === "slim" || (fewNames ? on : !row || on);
  const flat = isFlat(look);
  const line = look === "flat" ? 2 : 3;
  /* A narrow key has no room for its name and its count side by side: the count sits in the picture's corner. */
  const inPicture = shape === "tile" || shape === "side";
  const number = count ? <b data-cpage-count={page} style={{ color: p.colour, fontWeight: 800, whiteSpace: "nowrap", ...(inPicture ? { position: "absolute", right: -1, bottom: -1, padding: "0 3px", borderRadius: "5px 0 2px 0", fontSize: 11, lineHeight: "12px", background: GROUND } : {}) }}>{count}</b> : null;
  return (
    <span data-cpage-key-box={page} className="group relative flex min-w-0" style={{ flex: shape === "slim" ? "1 0 auto" : row ? (on ? "1 1 auto" : "0 0 auto") : shape === "tile" ? (fewNames && !on ? "0.6 1 0" : "1 1 0") : "none" }}>
      <InfoTip words={p.about}>
        <button type="button" data-cpage-key={page} aria-pressed={on} aria-label={`${p.name}${count ? `, ${count}` : ""}`} onClick={onPick}
          className="flex w-full min-w-0 transition-transform active:scale-[.97]"
          style={{ flexDirection: row ? "row" : "column", alignItems: row ? "center" : "stretch", gap: row ? 6 : 3, padding: row ? "3px 5px" : shape === "big" ? 8 : "4px 4px 3px", borderRadius: flat ? 0 : shape === "big" ? 10 : 7, cursor: "pointer", fontFamily: SANS, color: INK,
            ...(flat
              ? { background: look === "flattint" && on ? `linear-gradient(to top, ${p.colour}40, ${p.colour}0a 80%)` : "transparent", border: "1px solid transparent",
                  borderTop: look === "flatbar" ? `2px solid ${p.colour}${on ? "" : "80"}` : "1px solid transparent", borderBottom: `${line}px solid ${on ? p.colour : "transparent"}`,
                  boxShadow: look === "flatglow" && on ? `0 8px 10px -8px ${p.colour}, inset 0 -10px 12px -10px ${p.colour}` : "none" }
              : { background: on ? `linear-gradient(${p.colour}2e, ${p.colour}14), ${GROUND}` : GROUND, border: `1px solid ${on ? p.colour : "rgba(255,255,255,.16)"}`, boxShadow: on ? `0 0 7px ${p.colour}55` : "none" }) }}>
          <span style={{ display: "block", position: "relative", minWidth: 0, opacity: on || shape === "big" ? 1 : look === "flatglow" ? 0.55 : 0.85, ...thumb }}><Thumb page={page} facts={facts} />{inPicture ? number : null}{page === "questions" && inPicture ? <span style={{ position: "absolute", left: -1, top: -1, padding: "0 3px", borderRadius: "2px 0 5px 0", background: GROUND }}><AnsweredRing size={10} /></span> : null}</span>
          {named ? (
            <span data-cpage-name={inPicture ? "under" : "beside"} className="flex min-w-0 items-baseline" style={{ flex: row ? "1 1 auto" : undefined, margin: inPicture && shape !== "big" ? "0 -4px" : undefined, gap: 4, fontSize: shape === "big" ? 13 : shape === "side" ? 10 : inPicture ? "clamp(9.5px, 2.8cqw, 11px)" : 11, lineHeight: "13px", fontWeight: 700, justifyContent: row ? "flex-start" : inPicture ? "center" : "space-between" }}>
              <span className={inPicture ? "whitespace-nowrap" : "min-w-0 truncate"} style={{ color: on ? "#fff" : SOFT, letterSpacing: inPicture && shape !== "big" ? "-.035em" : undefined }}>{p.name}</span>
              {inPicture ? null : number}
            </span>
          ) : null}
          {page === "questions" && !inPicture ? <AnsweredRing /> : null}
        </button>
      </InfoTip>
      {last ? null : (
        <button type="button" data-cpage-hide={page} aria-label={`Hide ${p.name}`} title={`Hide ${p.name}: ⋯ brings it back`} onClick={() => hideCPage(page)}
          className="absolute opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
          style={{ top: 2, right: 2, width: 15, height: 15, borderRadius: 5, fontSize: 11, lineHeight: "13px", fontWeight: 900, color: INK, background: "#05030a", border: "1px solid rgba(255,255,255,.35)", cursor: "pointer" }}>×</button>
      )}
    </span>
  );
}

/** A look in miniature: where the keys stand (light) and where the page does (dim). */
function LookGlyph({ look }: { look: LookId }) {
  const k = "currentColor";
  return (
    <svg aria-hidden viewBox="0 0 16 16" width={14} height={14}>
      <rect x={0.5} y={0.5} width={15} height={15} rx={2.5} fill="none" stroke={k} opacity={0.5} />
      {look === "row" ? [2, 6.3, 10.6].map((x) => <rect key={x} x={x} y={2} width={3.4} height={4.4} rx={0.8} fill={k} />)
        : look === "side" ? [2, 6.3, 10.6].map((y) => <rect key={y} x={2} y={y} width={3.6} height={3.4} rx={0.8} fill={k} />)
          : look === "line" ? <rect x={2} y={2.2} width={12} height={2} rx={1} fill={k} />
            : look === "rowline" ? <>{[2, 7.2, 10.6].map((x, i) => <rect key={x} x={x} y={2} width={i ? 2.6 : 4.4} height={4.4} rx={0.8} fill={k} />)}<rect x={2} y={7.4} width={4.4} height={1.2} rx={0.6} fill={k} /></>
            : look === "slim" ? [2, 7.4].map((x) => <rect key={x} x={x} y={2.4} width={4.6} height={2.2} rx={0.6} fill={k} />)
            : look === "grow" ? <><rect x={2} y={2} width={6} height={4.4} rx={0.8} fill={k} /><rect x={9} y={3.2} width={2} height={2} rx={0.5} fill={k} /><rect x={12} y={3.2} width={2} height={2} rx={0.5} fill={k} /></>
            : isFlat(look) ? <>{[2, 6.3, 10.6].map((x) => <rect key={x} x={x} y={2} width={3.4} height={4.4} rx={0.4} fill={k} opacity={0.7} />)}<rect x={2} y={7.4} width={3.4} height={1} fill={k} /></>
            : [[2.2, 2.2], [8.6, 2.2], [2.2, 8.6], [8.6, 8.6]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width={5.2} height={5.2} rx={1} fill={k} />)}
    </svg>
  );
}

const small: React.CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4, height: 22, padding: "0 6px", borderRadius: 6, fontFamily: SANS, fontSize: 11.5, fontWeight: 700, color: INK, background: GROUND, border: "1px solid rgba(255,255,255,.2)", cursor: "pointer" };

/** What ⋯ opens, on its own line: the hidden pages (a press brings one back) and the four looks. */
function Tray({ s }: { s: PagesState }) {
  return (
    <div data-cpage-tray="" className="flex shrink-0 flex-wrap items-center" style={{ gap: 4, padding: "0 6px 5px" }}>
      {PAGE_IDS.filter((p) => s.hidden.includes(p)).map((p) => (
        <button key={p} type="button" data-cpage-show={p} title={`Bring ${PAGE[p].name} back`} onClick={() => showCPage(p)} style={{ ...small, borderStyle: "dashed", borderColor: PAGE[p].colour, color: PAGE[p].colour }}>+ {PAGE[p].name}</button>
      ))}
      <span style={{ flex: 1 }} />
      {LOOKS.map((l) => (
        <button key={l} type="button" data-cpage-look={l} aria-pressed={s.look === l} aria-label={LOOK_NAME[l]} title={LOOK_NAME[l]} onClick={() => setCLook(l)}
          style={{ ...small, width: 24, padding: 0, color: s.look === l ? "#06080f" : INK, background: s.look === l ? "#f6f1ff" : GROUND }}><LookGlyph look={l} /></button>
      ))}
    </div>
  );
}

/** The panel's page area: the keys in the chosen look, and the page (`children`) beside them. `away`: another view stands in the panel. `covered`: the messages are open over it. */
export function PagesFrame({ on, ...rest }: FrameProps & { on: boolean }) {
  return on ? <Frame {...rest} /> : <>{rest.children}</>;
}
interface FrameProps { s: PagesState; from: FactsFrom; away: boolean; covered: boolean; children: React.ReactNode }

function Frame({ s, from, away, covered, children }: FrameProps) {
  const [tray, setTray] = React.useState(false);
  const { facts, counts } = usePageFacts(from);
  const mine = usePanelLook(), customise = useLookStore((x) => x.open) && !covered;
  const shown = ordered(shownPages(s.hidden), mine.order);
  const keys = (shape: Shape) => shown.map((p) => { const on = !s.home && s.open === p; return <Key key={p} page={p} shape={s.look === "grow" && shape === "tile" ? (on ? "tile" : "chip") : shape} look={s.look} on={on} facts={facts} count={counts[p]} last={shown.length < 2} onPick={() => openCPage(p)} />; });
  const more = (
    <button type="button" data-cpage-more="" aria-expanded={tray} aria-label="Hidden pages and looks" title={s.hidden.length ? `${s.hidden.length} hidden. Bring pages back, or change how the keys look` : "Change how the page keys look"} onClick={() => setTray((t) => !t)}
      style={{ ...small, width: 20, height: TALL_LOOKS.includes(s.look) ? 47 : s.look === "side" ? 20 : 24, padding: 0, flex: "none", flexDirection: "column", color: tray ? "#06080f" : s.hidden.length ? "#fff" : SOFT, background: tray ? "#f6f1ff" : GROUND }}>
      <Ellipsis style={{ width: 13, height: 13 }} />{s.hidden.length ? <span data-cpage-hidden-count="" style={{ fontSize: 11, lineHeight: "11px" }}>{TALL_LOOKS.includes(s.look) ? s.hidden.length : null}</span> : null}
    </button>
  );
  const side = s.look === "side", front = s.look === "home" && s.home;
  const gone = { hidden: covered || undefined };
  const p = PAGE[s.open], tall = TALL_LOOKS.includes(s.look), scaled = bodyVars(mine) as React.CSSProperties;
  const custom = customise ? <Customise hidden={s.hidden} /> : null;
  return (
    <div data-cpages={s.look} data-cpage-open={s.home ? "home" : s.open} data-cp-tools={mine.tools} data-cp-prompts={mine.prompts} style={rootVars(mine) as React.CSSProperties} onClick={foldPress} hidden={away} className={`${away ? "" : "flex"} min-h-0 min-w-0 flex-1 ${side ? "flex-row" : "flex-col"}`}>
      <style>{LOOK_CSS}</style>
      {/* 📏 C120: under 360px of panel this rail lies along the top as icons (`panel/compact.ts`). */}
      {side ? (
        <nav data-cpage-keys="" aria-label="Pages" {...gone} className={`${covered ? "" : "flex"} no-bars shrink-0 flex-col overflow-y-auto`} style={{ width: 66, gap: 4, padding: "6px 0 6px 6px", marginBottom: "var(--void-h, 40px)" }}>{keys("side")}<CustomiseKey shape="side" /><span className="self-center">{more}</span></nav>
      ) : s.look === "home" ? (
        <nav data-cpage-keys="" aria-label="Pages" {...gone} className={`${covered ? "" : "flex"} shrink-0 items-center`} style={{ gap: 6, padding: "5px 6px" }}>
          <button type="button" data-cpage-home="" aria-pressed={s.home} onClick={goHome} title="Every page as a picture" style={{ ...small, height: 24, flex: "none" }}><LayoutGrid style={{ width: 13, height: 13 }} />Pages</button>
          {front ? <span style={{ flex: 1 }} /> : <b className="min-w-0 flex-1 truncate" style={{ fontFamily: SANS, fontSize: 13, color: p.colour }}>{p.name} <span style={{ color: SOFT, fontWeight: 600 }}>{counts[s.open]}</span></b>}
          <CustomiseKey shape="line" />
          {more}
        </nav>
      ) : (
        <nav data-cpage-keys="" data-tall={tall ? "" : undefined} aria-label="Pages" {...gone} className={`${covered ? "" : "flex"} shrink-0 items-stretch${s.look === "slim" ? " flex-wrap" : ""}`} style={{ gap: isFlat(s.look) ? 2 : 4, padding: TALL_LOOKS.includes(s.look) ? "6px 6px 5px" : "4px 6px" }}>{keys(TALL_LOOKS.includes(s.look) ? "tile" : s.look === "slim" ? "slim" : "chip")}{more}<CustomiseKey shape={tall ? "tall" : "line"} /></nav>
      )}
      {side ? (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{tray && !covered ? <div style={{ paddingTop: 6 }}><Tray s={s} /></div> : null}{custom ? <div data-cplook-host="" className="flex min-h-0 flex-col" style={{ flex: "0 1 auto", maxHeight: "62%", paddingTop: 6 }}>{custom}</div> : null}<div data-cpage-body="" className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden" style={scaled}>{children}</div></div>
      ) : (
        <>
          {tray && !covered ? <Tray s={s} /> : null}
          {custom}
          {front ? <div data-cpage-front="" className="grid min-h-0 flex-1 content-start overflow-y-auto" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8, padding: "2px 6px calc(var(--void-h, 40px) + 6px)", ...scaled }}>{keys("big")}</div> : null}
          <div data-cpage-body="" hidden={front} className={`${front ? "" : "flex"} min-h-0 min-w-0 flex-1 flex-col overflow-hidden`} style={scaled}>{children}</div>
        </>
      )}
    </div>
  );
}
