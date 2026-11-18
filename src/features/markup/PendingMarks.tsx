"use client";
/**
 * 🌱 GROW: J's sent Mark up edits, on the board until they are built, and the coordinator's grouping of them as a
 * "Queued changes" list (J, 18 Nov 2026: "I need to see all my changes queued in progress after the coordinator
 * sensibly groups them").
 *
 * Each sent edit is a ghost where it was drawn: a move's see-through copy at its landing, a rename's new words, an
 * area's box, a line or circle with its words. Its tag says its state (Sent, Not started, Held, Building, Merging,
 * Live); while a chat builds it, the ghost slowly gains and loses opacity, so it seems to form. A ghost whose change is
 * live leaves a while later. J can hide them all, or clear one with its ×.
 *
 * The list sits beside the coordinator panel, never over it, so the chat panes under its terminal can be marked up.
 * Nothing here takes a press except the list and the tags' ×; the ghosts let every press through to the page, and
 * Mark up never registers any of it (`LAYER`).
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { HELPER_ORIGIN } from "@/features/agents/context";
import type { Box } from "./geometry";
import { copyOf, scaleOf } from "./moves";
import { clearGhost, editCount, forming, ghostKey, headWords, lightGhost, loadPending, pressOf, readStatus, showGhosts, stateOf, stateWords, usePending, type Ghost, type Group, type Pin } from "./pending";
import { boardFrame } from "./register";
import { useMarkup } from "./store";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const TONE: Record<string, string> = { sent: "#9ad0ff", "not-started": "#c9c6d6", held: "#ffc23a", building: "#7ee0ff", merging: "#7ee0ff", live: "#5be38a", dropped: "#8f899e" };
const tone = (s: string) => TONE[s] ?? "#c9c6d6";
const READ_EVERY = 8_000;

/** Where a pinned box is now: on the board's page when it was over the board (so it follows a scroll), else where drawn. */
function placed(p: Pin, f = boardFrame()): Box {
  if (!p.page || !f) return p.screen;
  return { x: f.rect.left + p.page.x * f.scale, y: f.rect.top + p.page.y * f.scale, w: p.page.w * f.scale, h: p.page.h * f.scale };
}

const pressTime = (at: string) => { const d = new Date(at); return Number.isNaN(+d) ? at : d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };

export function PendingMarks() {
  const [here, setHere] = React.useState(false);
  React.useEffect(() => { loadPending(); setHere(true); }, []);
  const ghosts = usePending((s) => s.ghosts);
  const status = usePending((s) => s.status);
  const marking = useMarkup((s) => s.on);
  const want = ghosts.length > 0 || marking || !!status?.groups.length;
  /* The coordinator's file, read now and every few seconds while there is anything to show. */
  React.useEffect(() => {
    if (!here || !want) return;
    void readStatus(HELPER_ORIGIN);
    const t = setInterval(() => void readStatus(HELPER_ORIGIN), READ_EVERY);
    return () => clearInterval(t);
  }, [here, want]);
  if (!here || !want) return null;
  return createPortal(<Ghosts />, document.body);
}

function Ghosts() {
  const ghosts = usePending((s) => s.ghosts);
  const shown = usePending((s) => s.shown);
  const status = usePending((s) => s.status);
  const lit = usePending((s) => s.lit);
  const groups = status?.groups ?? [];
  /* The board scrolls and the panel opens: places are read again a few times a second. */
  const [, tick] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => { const t = setInterval(tick, 250); window.addEventListener("resize", tick); return () => { clearInterval(t); window.removeEventListener("resize", tick); }; }, []);
  const f = boardFrame();
  const live = ghosts.filter((g) => !g.cleared);
  return (
    <div data-markup-ghosts="" aria-label="Sent edits waiting to be built" className="fixed inset-0" style={{ zIndex: 91, pointerEvents: "none", fontFamily: mono }}>
      <style>{`@keyframes polio-ghost-form{0%{opacity:.28}100%{opacity:.82}}[data-ghost-state=building],[data-ghost-state=merging]{animation:polio-ghost-form 2.6s ease-in-out infinite alternate}`}</style>
      {shown && live.map((g) => { const { state, group } = stateOf(g, groups); return <GhostMark key={ghostKey(g)} g={g} state={state} group={group} lit={lit === ghostKey(g)} f={f} />; })}
      <Queued ghosts={live} groups={groups} />
    </div>
  );
}

function GhostMark({ g, state, group, lit, f }: { g: Ghost; state: string; group: Group | null; lit: boolean; f: ReturnType<typeof boardFrame> }) {
  const box = placed(g.box, f);
  const c = tone(state);
  const opacity = lit ? 1 : state === "live" || state === "dropped" ? 0.22 : forming(state) ? undefined : 0.42;
  const outline = `${lit ? 3 : 1.5}px ${g.kind === "area" || state === "sent" ? "dashed" : "solid"} ${c}`;
  const key = ghostKey(g);
  return (
    <>
      <div data-ghost={key} data-ghost-kind={g.kind} data-ghost-state={lit ? undefined : state} style={{ position: "absolute", left: box.x, top: box.y, width: Math.max(box.w, 6), height: Math.max(box.h, 6), opacity, outline, borderRadius: 4, background: g.kind === "area" ? `${c}14` : undefined, boxShadow: lit ? `0 0 0 4px ${c}55` : undefined }}>
        {(g.kind === "move" || g.kind === "swap") && <PartCopy nodeId={g.nodeId} />}
        {g.kind === "rename" && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", padding: "0 4px", background: "rgba(8,14,10,.82)", color: "#5be38a", fontSize: Math.max(10, Math.min(18, box.h * 0.6)), overflow: "hidden", whiteSpace: "nowrap" }}>{g.to}</div>}
      </div>
      {g.kind === "stroke" && g.points && <StrokeGhost g={g} c={c} lit={lit} state={state} f={f} />}
      {g.kind === "move" && g.from && <FromMark from={placed(g.from, f)} to={box} c={c} />}
      <Tag g={g} state={state} group={group} at={box} lit={lit} />
    </>
  );
}

/** The part a move picked up, drawn see-through at its landing, when it is still on the page. */
function PartCopy({ nodeId }: { nodeId?: string }) {
  const host = React.useRef<HTMLDivElement | null>(null);
  React.useLayoutEffect(() => {
    const el = nodeId ? document.querySelector(`[data-node-id="${CSS.escape(nodeId)}"]`) : null;
    if (!host.current || !el) return;
    const c = copyOf(el);
    c.style.transform = `scale(${scaleOf(el)})`;
    host.current.replaceChildren(c);
  }, [nodeId]);
  return <div ref={host} style={{ position: "absolute", inset: 0, overflow: "hidden" }} />;
}

/** A faint line from where a moved part was to where it lands. */
function FromMark({ from, to, c }: { from: Box; to: Box; c: string }) {
  const a = { x: from.x + from.w / 2, y: from.y + from.h / 2 }, b = { x: to.x + to.w / 2, y: to.y + to.h / 2 };
  return <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", opacity: 0.35 }}><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c} strokeWidth={1.5} strokeDasharray="5 5" /></svg>;
}

function StrokeGhost({ g, c, lit, state, f }: { g: Ghost; c: string; lit: boolean; state: string; f: ReturnType<typeof boardFrame> }) {
  const pts = g.pagePoints && f ? g.pagePoints.map(([x, y]) => [f.rect.left + x * f.scale, f.rect.top + y * f.scale]) : g.points!;
  const d = `M${pts.map(([x, y]) => `${x!.toFixed(1)},${y!.toFixed(1)}`).join("L")}${g.shape === "circle" ? "Z" : ""}`;
  return <svg data-ghost-stroke={ghostKey(g)} data-ghost-state={lit ? undefined : state} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", opacity: lit ? 1 : forming(state) ? undefined : 0.45 }}><path d={d} fill="none" stroke={c} strokeWidth={lit ? 4 : 2.5} strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

/** A ghost's tag: its number, its state, its words on hover, and × to clear it by hand. */
function Tag({ g, state, group, at, lit }: { g: Ghost; state: string; group: Group | null; at: Box; lit: boolean }) {
  const c = tone(state);
  const top = Math.max(2, at.y - 18), left = Math.max(2, Math.min(window.innerWidth - 150, at.x));
  const say = `${g.words}${g.note ? `: ${g.note}` : ""}${group ? `\n${group.chat?.emoji ?? ""} ${group.chat?.code ?? ""} · ${group.title}` : "\nSent: the coordinator hasn't grouped it yet"}`;
  return (
    <div data-ghost-tag={ghostKey(g)} title={say} style={{ position: "absolute", left, top, display: "flex", alignItems: "center", gap: 4, height: 16, padding: "0 2px 0 6px", borderRadius: 8, fontSize: 10, fontWeight: 700, color: "#04121c", background: c, opacity: lit ? 1 : 0.85, pointerEvents: "auto", whiteSpace: "nowrap" }}>
      <span>{stateWords(state)}{g.note || g.to ? ` · ${(g.to ?? g.note).slice(0, 18)}` : ""}</span>
      <button type="button" data-ghost-clear={ghostKey(g)} aria-label="Clear this ghost" title="Clear this ghost from the board (the change itself still goes ahead)" onClick={() => clearGhost(ghostKey(g))} style={{ width: 14, height: 14, lineHeight: "12px", borderRadius: 7, border: "none", background: "rgba(4,18,28,.18)", color: "#04121c", fontSize: 11, cursor: "pointer" }}>×</button>
    </div>
  );
}

/* ---------------------------------------------------------------- the list */

/**
 * Where the list sits: in the widest free strip beside the coordinator panel, never over it, and at that strip's far
 * edge (away from the panel), below the board's own corner buttons, so the middle of the board stays free to mark.
 */
function listPlace(width: number): React.CSSProperties {
  const panel = document.querySelector("[data-agents-docked],[data-agents-manager]")?.getBoundingClientRect();
  const top = Math.max(48, (document.querySelector("[data-frame]")?.getBoundingClientRect().top ?? 56) + 44);
  if (!panel || panel.width < 1) return { right: 12, top };
  const leftRoom = panel.left, rightRoom = window.innerWidth - panel.right;
  if (leftRoom >= width + 16 && leftRoom >= rightRoom) return { left: 8, top };
  if (rightRoom >= width + 16) return { right: 12, top };
  /* The panel takes the whole width: the list folds to its head at the bottom left, above nothing J types in. */
  return { left: 8, bottom: 8 };
}

type Row = { key: string; group: Group | null; title: string; state: string; count: number; edits: { key: string; words: string; ghost: Ghost | null }[] };

function rowsOf(ghosts: readonly Ghost[], groups: readonly Group[]): Row[] {
  const rows: Row[] = groups.map((g) => ({
    key: g.id, group: g, title: g.title, state: g.state, count: editCount(g),
    edits: (g.edits ?? []).flatMap((e) => {
      const ns = Array.isArray(e.n) ? e.n : typeof e.n === "number" ? [e.n] : [];
      const mine = ghosts.filter((x) => pressOf(x, groups) === e.press && (!ns.length || ns.includes(x.n)));
      if (!ns.length) return mine.length ? mine.map((x) => ({ key: ghostKey(x), words: `#${x.n} ${x.words}${x.note ? `: ${x.note}` : ""}`, ghost: x })) : [{ key: `${e.press}#all`, words: e.summary ?? `The whole ${pressTime(e.press)} send`, ghost: null }];
      return ns.map((n) => { const x = mine.find((m) => m.n === n) ?? null; return { key: x ? ghostKey(x) : `${e.press}#${n}`, words: x ? `#${n} ${x.words}${x.note ? `: ${x.note}` : ""}` : e.summary ?? `Edit ${n} of the ${pressTime(e.press)} send`, ghost: x }; });
    }),
  }));
  const loose = ghosts.filter((x) => !stateOf(x, groups).group);
  if (loose.length) rows.push({ key: "loose", group: null, title: "Sent, not grouped yet", state: "sent", count: loose.length, edits: loose.map((x) => ({ key: ghostKey(x), words: `${pressTime(x.press)} #${x.n} ${x.words}${x.note ? `: ${x.note}` : ""}`, ghost: x })) });
  return rows;
}

function Queued({ ghosts, groups }: { ghosts: Ghost[]; groups: Group[] }) {
  const marking = useMarkup((s) => s.on);
  const shown = usePending((s) => s.shown);
  const said = usePending((s) => s.said);
  const lit = usePending((s) => s.lit);
  const [open, setOpen] = React.useState(marking);
  React.useEffect(() => { if (marking) setOpen(true); }, [marking]);
  const [opened, setOpened] = React.useState<string | null>(null);
  const rows = rowsOf(ghosts, groups);
  const loose = rows.find((r) => r.key === "loose")?.count ?? 0;
  const width = open ? 300 : 230;
  const place = listPlace(width);
  const folded = "bottom" in place;
  const btn: React.CSSProperties = { height: 20, padding: "0 6px", borderRadius: 6, fontSize: 10, fontWeight: 700, color: "#f6f1ff", background: "transparent", border: "1px solid rgba(255,255,255,.22)", cursor: "pointer", whiteSpace: "nowrap" };
  return (
    <section data-queued-changes={rows.length} data-queued-open={open && !folded ? "" : undefined} aria-label="Queued changes" style={{ position: "absolute", ...place, width, maxHeight: open && !folded ? "min(60vh, 520px)" : undefined, display: "flex", flexDirection: "column", pointerEvents: "auto", color: "#f6f1ff", background: "rgba(8,6,16,.9)", border: "1px solid rgba(255,255,255,.16)", borderRadius: 10, boxShadow: "0 6px 24px rgba(0,0,0,.45)", fontSize: 11, overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 8px" }}>
        <button type="button" data-queued-head="" aria-expanded={open} onClick={() => setOpen(!open)} title={open ? "Fold the list" : "Open the list of queued changes"} style={{ flex: 1, minWidth: 0, textAlign: "left", background: "none", border: "none", color: "inherit", cursor: "pointer", padding: 0, fontSize: 11, fontWeight: 700, fontFamily: mono }}>
          {open ? "▾" : "▸"} {groups.length || !loose ? headWords(groups, loose) : `${loose} sent, not grouped yet`}
        </button>
        <button type="button" data-ghosts-toggle={shown ? "on" : "off"} aria-pressed={shown} onClick={() => showGhosts(!shown)} title={shown ? "Hide every sent edit on the board" : "Show every sent edit on the board"} style={btn}>{shown ? "Hide" : "Show"}</button>
      </div>
      {open && !folded && (
        <div style={{ overflowY: "auto", padding: "0 6px 6px" }}>
          {said && <div data-queued-said="" style={{ padding: "2px 4px 6px", color: "#ffc23a", fontSize: 10.5 }}>{said}</div>}
          {!rows.length && <div style={{ padding: "2px 4px 6px", color: "#9aa6b8" }}>Nothing queued: what you send from Mark up shows here and stays on the board until it's built.</div>}
          {rows.map((r) => (
            <div key={r.key} data-queued-row={r.key} data-queued-state={r.state} style={{ borderTop: "1px solid rgba(255,255,255,.08)", padding: "5px 2px" }}>
              <button type="button" aria-expanded={opened === r.key} onClick={() => setOpened(opened === r.key ? null : r.key)} style={{ width: "100%", display: "grid", gridTemplateColumns: "1fr auto", gap: 4, textAlign: "left", background: "none", border: "none", color: "inherit", cursor: "pointer", padding: 0, fontFamily: mono, fontSize: 11 }}>
                <span style={{ fontWeight: 700, lineHeight: 1.3 }}>{r.title}</span>
                <span style={{ alignSelf: "start", padding: "0 6px", borderRadius: 8, color: "#04121c", background: tone(r.state), fontWeight: 700, fontSize: 10 }}>{stateWords(r.state)}</span>
                <span style={{ color: "#9aa6b8", fontSize: 10 }}>{r.group?.chat ? `${r.group.chat.emoji ?? ""} ${r.group.chat.code}` : "no chat yet"} · {r.count} {r.count === 1 ? "edit" : "edits"}{r.group?.merge ? ` · Merges ${r.group.merge}` : ""}</span>
              </button>
              {opened === r.key && (
                <div style={{ marginTop: 4 }}>
                  {r.group?.why && <div style={{ color: "#ffc23a", fontSize: 10.5, padding: "0 0 3px" }}>{r.group.why}</div>}
                  {r.edits.map((e) => (
                    <button key={e.key} type="button" data-queued-edit={e.key} aria-pressed={lit === e.key} disabled={!e.ghost} onClick={() => lightGhost(lit === e.key ? null : e.key)} title={e.ghost ? "Show this edit's ghost on the board" : "Sent from another browser, or before ghosts were kept: no ghost here"}
                      style={{ display: "block", width: "100%", textAlign: "left", margin: "2px 0", padding: "3px 6px", borderRadius: 6, fontSize: 10.5, fontFamily: mono, lineHeight: 1.35, color: e.ghost ? "#f6f1ff" : "#9aa6b8", background: lit === e.key ? "rgba(126,224,255,.18)" : "rgba(255,255,255,.04)", border: lit === e.key ? "1px solid #7ee0ff" : "1px solid transparent", cursor: e.ghost ? "pointer" : "default" }}>{e.words}</button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
