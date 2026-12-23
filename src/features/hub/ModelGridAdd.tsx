"use client";
/**
 * 🦖 MODELGRID job 1 (J, 8 Dec 2026 20:05: "i dont like having to open the menu to add a model every time instead when i
 * click add turn the existing right side model view grid into a grid of models that we dont have only … allow me to
 * single icon button clone existing models on each ones cards, lets remove the box they are in as well i want the models
 * free but act as one big clickable button with maybe a row of buttons aligned in a row underneath each for its close
 * clone and other button settings etc. no left pannel anymore"; 20:21: "make these icons instead different for every
 * model/ iteration on the board, single icon buttons").
 *
 * The sandbox's models as free tiles (no box): the picture and name are one big button, a row of single-icon buttons
 * under it (close, clone, settings), and each model wears its own glyph. Add turns the same grid into the models the
 * sandbox does not have yet, in place: no picker opens on the left.
 *
 * Job 2 ("allow me to resize EVERY box … confirm immediately uploads it"): `useBoxResize` gives a box an edge to drag;
 * the size is kept the moment the hand lets go, no Confirm.
 */
import * as React from "react";
import { Button } from "@/core/ui";
import { ChevronDown, ChevronRight, Copy, Settings2, X } from "lucide-react";
import { DOMINO, DOMINO_KEY, readDominoLook, type DominoLook, SORT_KEY, missingModels, modelDisplayName, modelSections, newestRounds, moveKind, plainName, readSorting, sorted, type Kind, type Sorting, memberGlyph, clampBox, readBox, saveBox, type BoxSize, type GridCreature } from "@/features/models/modelGrid";

import { FindBox } from "./FindBox";
import { findTakes } from "./find";
import { tellApart } from "./polish/shelf";

const INK = "#f6f1ff", DIM = "#a9b6c8";

/** A row of the add list: his three (their order and what he moved are kept), then the two that hold no one model. */
export type Row = Kind | "Places" | "Experiments";
const LAST_ROWS = ["Places", "Experiments"] as const;

type Member = { id: string; name: string; url: string };
type Props<C extends GridCreature & { choices: { path: string; name: string }[] }> = {
  members: Member[];
  all: readonly C[];
  adding: boolean;
  selected: string;
  swapOpen: string | null;
  pathOf: (url: string) => string;
  nameOf: (m: Member) => string;
  memberThumb: (m: Member, size: number) => React.ReactNode;
  pathThumb: (path: string, size: number) => React.ReactNode;
  onSelect: (id: string) => void;
  onSwap: (id: string) => void;
  onRemove: (id: string) => void;
  onClone: (m: Member) => void;
  onAdd: (c: C, take: C["choices"][number]) => void;
  onTakes: (c: C) => void;
  /** 🪟 SANDFACE: the game's own lanterns and guns, beside the files (they were only in the anvil's list). */
  extra?: { id: string; name: string; url: string }[];
  kindOf: (x: { name: string; path: string }) => Row;
  onExtra?: (x: { id: string; name: string; url: string }) => void;
  urlThumb?: (url: string, size: number) => React.ReactNode;
  /** Its other versions (the same model's files), and one of them in its place. */
  versionsOf?: (m: Member) => C["choices"][number][];
  onVersion?: (m: Member, take: C["choices"][number]) => void;
  /** The version number a file's time falls in. */
  versionAt?: (at: number) => string;
};

/**
 * 🪟 SANDFACE (J, 13 Dec 23:01: "i dont have to have awhole panel covering my thing and a list for every single icon to be
 * it be itself"): a model's versions as small models in a wrapping grid, newest first. Replaced rounds wait behind a key.
 */
function Versions({ takes, here, pic, onPick, versionAt }: { takes: { path: string; name: string; at?: number }[]; here?: string; pic: (path: string, size: number) => React.ReactNode; onPick: (path: string) => void; versionAt?: (at: number) => string }) {
  const [old, setOld] = React.useState(false);
  const r = newestRounds([...takes].sort((a, b) => (b.at ?? 0) - (a.at ?? 0))), list = old ? [...r.now, ...r.old] : r.now.length ? r.now : takes;
  return (
    <div data-model-versions={list.length} className="flex flex-wrap items-center gap-1" style={{ gridColumn: "1 / -1", padding: "2px 0 4px" }}>
      {list.map((t) => {
        const on = t.path === here, n = plainName(t.name);
        return <button type="button" key={t.path} data-model-version={t.path} data-sim-swap-to={t.path} aria-pressed={on} aria-label={n} title={`${n} · ${t.path}${versionAt && t.at ? ` · version ${versionAt(t.at)}` : ""}`} onClick={() => onPick(t.path)} className="tactile shrink-0"
          style={{ padding: 0, border: 0, borderBottom: `2px solid ${on ? "#7fd4ff" : "transparent"}`, background: "transparent", cursor: "pointer", filter: "drop-shadow(0 3px 4px rgba(0,0,0,.5))" }}>{pic(t.path, 46)}</button>;
      })}
      {r.old.length && r.now.length ? <button type="button" data-model-versions-old={r.old.length} aria-pressed={old} title="Versions a newer round replaced" onClick={() => setOld(!old)} className="tactile shrink-0" style={{ ...icon(old), width: "auto", padding: "0 6px", font: "600 11px Inter, system-ui, sans-serif" }}>{old ? "Hide older" : `${r.old.length} older`}</button> : null}
    </div>
  );
}

const icon = (on = false): React.CSSProperties => ({ display: "inline-grid", placeItems: "center", width: 22, height: 22, padding: 0, borderRadius: 7, color: on ? INK : DIM, background: on ? "rgba(127,212,255,.22)" : "rgba(255,255,255,.06)", border: 0, cursor: "pointer" });
const tile: React.CSSProperties = { display: "flex", flexDirection: "column", alignItems: "center", gap: 2, width: "100%", padding: 0, border: 0, background: "transparent", color: INK, font: "600 10.5px Inter, system-ui, sans-serif", cursor: "pointer" };
const glow = (on: boolean): React.CSSProperties => ({ borderRadius: 12, transition: "transform .12s, filter .12s", transform: on ? "scale(1.04)" : undefined, filter: on ? "drop-shadow(0 0 8px rgba(127,212,255,.75))" : "drop-shadow(0 3px 6px rgba(0,0,0,.55))", display: "grid", background: LIFT });
/* 🖼 SANDFRAME (🧫 SIMTEST bug 16: Batmancreature, Shark, Titanoboa, Spider crab "dark shapes on dark"): a soft pale light
   behind each picture (the pictures are see-through), so a black model stands out as its own shape on the dark pane. */
export const LIFT = "radial-gradient(circle at 50% 45%, rgba(214,226,246,.62), rgba(120,138,168,.34) 58%, rgba(40,48,66,.2) 100%)";
const label: React.CSSProperties = { width: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "center" };

export function ModelGrid<C extends GridCreature & { choices: { path: string; name: string }[] }>(p: Props<C>) {
  const paths = p.members.map((m) => p.pathOf(m.url));
  const missing = p.adding ? missingModels(p.all, paths) : [];
  if (p.adding) return <DominoList missing={missing} p={p} />;
  return (
    <div data-model-grid="members" className="grid gap-x-2 gap-y-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(76px, 1fr))", paddingTop: 4 }}>
      {p.members.map((m, i) => {
        const on = m.id === p.selected || (i === 0 && !p.members.some((x) => x.id === p.selected));
        const id = i === 0 ? "main" : m.id, open = p.swapOpen === id;
        const g = memberGlyph(i), name = p.nameOf(m);
        return (
          <React.Fragment key={m.id}>
          <div data-grid-member={m.id} className="flex min-w-0 flex-col items-center gap-1">
            <button type="button" data-sandbox-member={m.id} data-sandbox-swap={on && i > 0 ? m.id : undefined} data-sim-swap={on && i === 0 ? "" : undefined} aria-pressed={on} aria-expanded={on ? open : undefined}
              title={on ? `${name}: press to swap it for another take of the same animal (it keeps its place)` : `${name}: its pane (or click it in the sandbox)`} onClick={() => (on ? p.onSwap(id) : p.onSelect(m.id))} className="tactile relative" style={{ ...tile, color: on ? INK : DIM }}>
              <span style={glow(on)}>{p.memberThumb(m, 64)}</span>
              <span data-grid-glyph={g.glyph} aria-hidden style={{ position: "absolute", top: -2, left: 2, font: "700 13px system-ui", color: g.colour, textShadow: "0 1px 3px #000" }}>{g.glyph}</span>
              <span style={label}>{name}</span>
            </button>
            <span className="flex items-center gap-1">
              <button type="button" data-sandbox-delete={id} aria-label={`Take ${name} out of the sandbox`} title={i === 0 ? `Take ${name} out (the next model leads the sandbox; the last one closes it)` : `Take ${name} out of the sandbox`} onClick={() => p.onRemove(id)} className="tactile" style={icon()}><X className="size-3.5" /></button>
              <button type="button" data-grid-clone={m.id} aria-label={`Clone ${name}`} title={`Another ${name}, the same take, beside it`} onClick={() => p.onClone(m)} className="tactile" style={icon()}><Copy className="size-3.5" /></button>
              <button type="button" data-grid-settings={m.id} aria-label={`${name}: its settings`} aria-pressed={on} title={`${name}: its pane (size, pace, moods, clips)`} onClick={() => p.onSelect(m.id)} className="tactile" style={icon(on)}><Settings2 className="size-3.5" /></button>
            </span>
          </div>
          {open && p.versionsOf ? <Versions takes={p.versionsOf(m)} here={p.pathOf(m.url)} versionAt={p.versionAt} pic={(path, size) => p.pathThumb(path, size)} onPick={(path) => { const t = p.versionsOf!(m).find((x) => x.path === path); if (t) p.onVersion?.(m, t); }} /> : null}
          </React.Fragment>
        );
      })}
    </div>
  );
}

/**
 * 🪟 SANDFACE: every model he can bring in, as dominoes (tall, no box round them) in wrapping rows: mobs, guns,
 * items. Drag a row's name to move the row; drag a model onto another row and it stays there. A press brings it in; with
 * more than one version, its number opens them.
 *
 * SHELF: cities stand under Places and try-out folders under Experiments, last (dragged to another row they stay there;
 * dragged back they go home). The search finds a model by name, folder or row, and a take inside it by its own name.
 */
function DominoList<C extends GridCreature & { choices: { path: string; name: string }[] }>({ missing, p }: { missing: C[]; p: Props<C> }) {
  /* 🪟 SANDFACE2: the strip's look, round sandface2-domino-1 (DOMINO_LOOKS in modelGrid.ts); `__dominoLook(x)` switches it. */
  const [look, setLook] = React.useState<DominoLook>(() => { try { return readDominoLook(localStorage.getItem(DOMINO_KEY)); } catch { return readDominoLook(null); } });
  React.useEffect(() => { (window as unknown as { __dominoLook?: (l: string) => void }).__dominoLook = (l) => { const v = readDominoLook(l); try { localStorage.setItem(DOMINO_KEY, v); } catch { /* private */ } setLook(v); }; }, []);
  const d = DOMINO[look];
  const [s, setS] = React.useState<Sorting>(() => readSorting(null));
  React.useEffect(() => { try { setS(readSorting(localStorage.getItem(SORT_KEY))); } catch { /* the plain order */ } }, []);
  const keep = (n: Sorting) => { setS(n); try { localStorage.setItem(SORT_KEY, JSON.stringify(n)); } catch { /* this visit */ } };
  const [over, setOver] = React.useState<Row | null>(null);
  const drag = React.useRef<{ kind: Kind } | { id: string } | null>(null);
  const [expanded, setExpanded] = React.useState<Partial<Record<Row, boolean>>>({});
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState("");
  const asked = React.useDeferredValue(query.trim());
  type One = { id: string; name: string; /** the name on its tile, when it is not its folder's */ title?: string; path: string; at: number; n: number; add: () => void; c?: C; pic: (size: number) => React.ReactNode };

  const all: One[] = [
    ...missing.flatMap((c): One[] => {
      const t = newestRounds<{ name: string; path: string; at?: number }>(c.choices).now[0];
      return t ? [{ id: c.id, name: c.name, path: t.path, at: t.at ?? 0, n: c.choices.length,
        add: () => p.onAdd(c, t as C["choices"][number]), c, pic: (z) => p.pathThumb(t.path, z) }] : [];
    }),
    ...(p.extra ?? []).map((x): One => ({ id: x.id, name: x.name, path: x.url, at: 0, n: 1, add: () => p.onExtra?.(x), pic: (z) => p.urlThumb?.(x.url, z) })),
  ];
  const rowOf = (x: One): Row => s.moved[x.id] ?? p.kindOf(x);
  const names = tellApart(all, (x) => modelDisplayName(x.name, x.path), (x) => (x.c ? x.path.split("/")[1] ?? x.name : x.name));
  /* what the search leaves: whole models, then the takes inside the others that match by their own name */
  let hidden = 0;
  const found: One[] = !asked ? all : all.flatMap((x): One[] => {
    const hit = findTakes(asked, [names.get(x)!, x.name, x.c ? x.path.split("/")[1] ?? "" : "", rowOf(x)], x.c ? newestRounds([...x.c.choices].sort((a, b) => ((b as { at?: number }).at ?? 0) - ((a as { at?: number }).at ?? 0))).now : []);
    hidden += hit.more;
    return hit.whole ? [x] : hit.takes.map((t) => ({ ...x, id: `${x.id}#${t.path}`, title: plainName(t.name), path: t.path, n: 1, add: () => p.onAdd(x.c!, t as C["choices"][number]), pic: (z) => p.pathThumb(t.path, z) }));
  });
  const opened = all.find((x) => x.id === openId)?.c ?? null;
  const tiles = (items: One[]) => items.length ? (
    <>
      <div className="grid items-start gap-1.5 pb-1" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${d.w}px), 1fr))` }}>
        {items.map((x) => {
          const name = x.title ?? names.get(x) ?? modelDisplayName(x.name, x.path);
          return (
            <div key={x.id} data-grid-missing={x.id} draggable onDragStart={(e) => { e.stopPropagation(); drag.current = { id: x.id.split("#")[0]! }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", x.name); }} onDragEnd={() => { drag.current = null; setOver(null); }} className="relative min-w-0">
              <button type="button" data-grid-add={x.id} aria-label={`Add ${name}`} title={`${x.path} · Put ${name} in the sandbox${p.versionAt && x.at ? ` · version ${p.versionAt(x.at)}` : ""}`} onClick={x.add} className="tactile" style={{ ...tile, minHeight: d.h, flexDirection: d.row ? "row" : "column", justifyContent: "flex-start", gap: d.row ? 6 : 2, font: "600 11px/1.15 Inter, system-ui, sans-serif" }}>
                <span style={{ display: "grid", flex: "none", filter: "drop-shadow(0 4px 5px rgba(0,0,0,.5))" }}>{x.pic(d.pic)}</span>
                {d.named ? <span style={{ width: d.row ? "auto" : "100%", flex: d.row ? 1 : undefined, minWidth: 0, whiteSpace: "normal", textAlign: d.row ? "left" : "center", overflowWrap: "anywhere" }}>{name}</span> : null}
              </button>
              {x.c && x.n > 1 ? <button type="button" data-grid-takes={x.id} aria-label={`${name}: ${x.n} versions`} aria-pressed={openId === x.id} title={`${x.n} versions: pick one`} onClick={() => setOpenId(openId === x.id ? null : x.id)} className="tactile absolute" style={{ top: 0, right: d.row ? "auto" : 0, left: d.row ? 0 : undefined, border: 0, borderRadius: 999, padding: "1px 5px", color: DIM, background: "rgba(10,8,26,.78)", cursor: "pointer" }}><span className="text-small font-semibold">{x.n}v</span></button> : null}
            </div>
          );
        })}
      </div>
      {opened && items.some((x) => x.id === openId) ? <Versions takes={opened.choices as { path: string; name: string; at?: number }[]} versionAt={p.versionAt} pic={(path, size) => p.pathThumb(path, size)} onPick={(path) => { const t = (opened.choices as C["choices"]).find((x) => x.path === path); if (t) { p.onAdd(opened, t as C["choices"][number]); setOpenId(null); } }} /> : null}
    </>
  ) : null;
  const isLast = (k: Row): k is (typeof LAST_ROWS)[number] => (LAST_ROWS as readonly Row[]).includes(k);
  const drop = (k: Row) => {
    const d = drag.current; drag.current = null; setOver(null);
    if (!d) return;
    if (!isLast(k)) { keep("id" in d ? { ...s, moved: { ...s.moved, [d.id]: k } } : moveKind(s, d.kind, k)); return; }
    /* back to Places or Experiments: only what belongs there, by no longer being moved */
    const x = "id" in d ? all.find((y) => y.id === d.id) : null;
    if (x && p.kindOf(x) === k) { const moved = { ...s.moved }; delete moved[x.id]; keep({ ...s, moved }); }
  };
  const home = found.filter((x) => !isLast(rowOf(x)));
  const rows: { kind: Row; items: One[] }[] = [
    ...sorted(home, s, (x) => rowOf(x) as Kind),
    ...LAST_ROWS.map((kind) => ({ kind, items: found.filter((x) => rowOf(x) === kind) })).filter((r) => r.items.length),
  ].filter((r) => !asked || r.items.length);
  return (
    <div data-model-grid="add" data-grid-count={all.length} data-domino-look={look} data-grid-found={asked ? found.length : undefined} className="flex flex-col gap-2" style={{ paddingTop: 4 }}>
      <FindBox id="add-model" value={query} onChange={setQuery} label="Find a model to add" placeholder="Find a model…" count={found.length}
        onEnter={() => rows.flatMap((r) => { const m = modelSections(r.items); return [...m.current, ...m.legacy]; })[0]?.add()} style={{ position: "sticky", top: 0, zIndex: 3 }} />
      {asked && !found.length ? <span data-grid-none="" className="text-plain" style={{ color: DIM }}>No model matches “{asked}”</span> : null}
      {rows.map(({ kind, items }) => {
        const { current, legacy } = modelSections(items);
        return (
          <section key={kind} data-model-kind={kind} data-count={items.length} className="flex min-w-0 flex-col gap-1 rounded-lg" style={{ background: over === kind ? "rgba(127,212,255,.14)" : undefined }}
            onDragOver={(e) => { if (!drag.current) return; e.preventDefault(); e.stopPropagation(); if (over !== kind) setOver(kind); }} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); drop(kind); }}>
            <b data-model-kind-head={kind} draggable={!isLast(kind)} title={kind === "Places" ? "Cities and scenery" : kind === "Experiments" ? "Try-out folders: many different models of one test, open its versions to pick one" : "Drag to move this row"} onDragStart={(e) => { if (isLast(kind)) return; drag.current = { kind }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", kind); }} onDragEnd={() => { drag.current = null; setOver(null); }}
              style={{ cursor: isLast(kind) ? undefined : "grab", font: "700 12px Inter, system-ui, sans-serif", color: INK }}>{kind} <span style={{ color: DIM, fontWeight: 500 }}>{current.length}</span></b>
            {!items.length && <span className="text-plain" style={{ color: DIM }}>Drop a model here</span>}
            {tiles(current)}
            {legacy.length > 0 && (
              <>
                {asked ? null : <Button variant="ghost" size="xs" className="self-start" style={{ color: DIM }}
                  aria-expanded={!!expanded[kind]} onClick={() => setExpanded((prev) => ({ ...prev, [kind]: !prev[kind] }))}>
                  {expanded[kind] ? <ChevronDown /> : <ChevronRight />} Legacy / Older ({legacy.length})
                </Button>}
                {asked ? tiles(legacy) : expanded[kind] && tiles(legacy)}
              </>
            )}
          </section>
        );
      })}
      {hidden ? <span data-grid-more={hidden} className="text-plain" style={{ color: DIM }}>{hidden} more match: type more of the name</span> : null}
    </div>
  );
}

/** Job 2: a box J can drag wider (its left edge, for a box pinned right) and taller (its bottom edge); kept on let go. */
export function useBoxResize(id: string, fallback: BoxSize) {
  const [box, setBox] = React.useState<BoxSize>(fallback);
  React.useEffect(() => setBox(readBox(id, fallback)), [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = (edge: "left" | "bottom" | "corner") => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const el = (e.currentTarget as HTMLElement).parentElement;
    const r = el?.getBoundingClientRect();
    const x0 = e.clientX, y0 = e.clientY, w0 = r?.width ?? box.w, h0 = r?.height ?? box.h ?? 400;
    let now = box;
    const move = (ev: PointerEvent) => {
      now = clampBox({ w: edge === "bottom" ? w0 : w0 - (ev.clientX - x0), h: edge === "left" ? box.h : h0 + (ev.clientY - y0) }, window.innerHeight);
      setBox(now);
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); saveBox(id, now); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const reset = () => { setBox(fallback); saveBox(id, fallback); };
  const handles = (
    <>
      <span data-box-resize="left" title="Drag to resize; double-click puts it back" onPointerDown={start("left")} onDoubleClick={reset} style={{ position: "absolute", left: 0, top: 10, bottom: 10, width: 6, cursor: "ew-resize", zIndex: 5 }} />
      <span data-box-resize="bottom" title="Drag to resize; double-click puts it back" onPointerDown={start("bottom")} onDoubleClick={reset} style={{ position: "absolute", left: 10, right: 10, bottom: 0, height: 6, cursor: "ns-resize", zIndex: 5 }} />
      <span data-box-resize="corner" title="Drag to resize; double-click puts it back" onPointerDown={start("corner")} onDoubleClick={reset} style={{ position: "absolute", left: 0, bottom: 0, width: 12, height: 12, cursor: "nesw-resize", zIndex: 6, borderLeft: "2px solid rgba(127,212,255,.5)", borderBottom: "2px solid rgba(127,212,255,.5)", borderBottomLeftRadius: 8 }} />
    </>
  );
  return { box, handles };
}
