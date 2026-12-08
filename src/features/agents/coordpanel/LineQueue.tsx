"use client";
/**
 * J'S CHANGES, QUEUED AS SMALL CHIPS AT THE RIGHT OF THE PANEL'S BOTTOM LINE (J, 22 Nov: "these changes should be
 * sitting maybe toward the right side of the terminal line and queue up there to not interfere with prompt text";
 * "whenever I make a mark when i click on it it opens th unscrollably small pane … I would rather the pane open the
 * individual image or crop of whatever I made a change of or the details of the blue move icon (just make it a
 * crosshair with arrows)").
 *
 *   · one chip per change, oldest at the left, newest at the right: a pencil for something drawn, the four-way
 *     crosshair for a part moved, swapped or renamed, a small picture for a part picked on the board;
 *   · past six, a count ("+3") opens the rest;
 *   · a press on a chip opens THAT ONE change in a card over the line: its own picture or crop at a size that can be
 *     read, or for a move its details (what, from where, to where). Never the terminal, never a list to scroll;
 *   · a picked part's card carries its tick (goes with the next message); a mark's card "Remove";
 *   · 🖍️ PICKMARK (J, 26 Nov): only the latest click is a pick (a new click takes its place), so there is no
 *     "Let it go"; a change made on the board itself is a line like a mark, and Save changes folds them into one;
 *   · the chips never sit over the prompt or the messages, and a press into the line to type opens an empty box.
 *
 * It takes the place of the pencils at the left of the line (`MarkQueue`) and of the thumbnails laid over the
 * messages (`ClipStrip`); the stores are the same (`markup/kept`, `clip/clip`).
 */
import * as React from "react";
import { create } from "zustand";
import { Move, Pencil, X } from "lucide-react";
import { pressKeyProps, turnHue } from "../panel/PanePolish";
import { CHIP, ChipMark, chipKind, MoveChip } from "@/features/markup/Chip";
import { rowWords, type Edit } from "@/features/markup/edits";
import { loadKept, removeKept, shownN, useKept, type Pic } from "@/features/markup/kept";
import { dropClip, tickClip, titleOf, useClip, watchClip, type ClipPick } from "../clip/clip";
import { watchBoardEdits } from "@/features/markup/boardEdits";
import { picSrc } from "../park/park";
import { scrub } from "../privacy";
import { InfoTip } from "../queue/InfoTip";

export const LINE_SHOWN = 6;

/** Marks in the order made, then the board's picks oldest first (the store keeps the newest first): the newest is last, at the right. */
export const itemsOf = (edits: readonly Edit[], picks: readonly ClipPick[]): Item[] => [
  ...edits.map((e, i): Item => ({ key: `e${e.id}`, kind: e.board ? "move" : e.kind === "stroke" || e.kind === "area" ? "pencil" : "move", edit: e, n: shownN(i) })),
  ...[...picks].reverse().map((p): Item => ({ key: `p${p.id}`, kind: "pick", pick: p })),
];
const INK = "#f6f1ff", DIM = "#9aa6b8", TICK = "#7dffb0";
const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";

/** Which change's card is open (one at a time), and whether every chip shows. The chips are in the line, the card over it. */
const useLine = create<{ open: string | null; all: boolean }>(() => ({ open: null, all: false }));

export type Item = { key: string; kind: "pencil" | "move" | "pick"; edit?: Edit; n?: number; pick?: ClipPick };

const boxWords = (b: { x: number; y: number; w: number; h: number } | undefined) => (b ? `${Math.round(b.w)}×${Math.round(b.h)} at ${Math.round(b.x)}, ${Math.round(b.y)}` : "");
/** A move, swap or rename in plain lines: what, from where, to where. */
export function moveDetails(e: Edit): { label: string; words: string }[] {
  if (e.kind === "move") return [{ label: "Part", words: e.target.name ?? e.target.text ?? e.target.tag }, { label: "From", words: boxWords(e.from) }, { label: "To", words: `${e.landing.words}${boxWords(e.drop) ? ` (${boxWords(e.drop)})` : ""}` }];
  if (e.kind === "swap") return [{ label: "Part", words: e.target.name ?? e.target.text ?? e.target.tag }, { label: "Swapped with", words: e.other.name ?? e.other.text ?? e.other.tag }, { label: "From", words: boxWords(e.from) }, { label: "To", words: boxWords(e.drop) }];
  if (e.kind === "rename") return [{ label: "Part", words: e.target.name ?? e.target.text ?? e.target.tag }, { label: "Was", words: e.from }, { label: "Now", words: e.to }];
  return [];
}

function Card({ item, pic, missing, tone, priv, bottom, onClose }: { item: Item; pic: Pic | null; missing: string[]; tone: string; priv: boolean; bottom: number; onClose: () => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const away = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as Element).closest?.("[data-line-chip]")) onClose(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); onClose(); } };
    window.addEventListener("pointerdown", away); window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("pointerdown", away); window.removeEventListener("keydown", esc); };
  }, [onClose]);
  const title = item.pick ? titleOf(item.pick) : `${item.n}. ${item.edit!.said ?? rowWords(item.edit!)}`;
  const details = item.edit && !item.edit.board ? moveDetails(item.edit) : [];
  const btn: React.CSSProperties = { height: 26, padding: "0 10px", borderRadius: 7, fontSize: 11.5, fontWeight: 700, color: INK, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.3)" };
  return (
    <div ref={ref} data-line-card={item.key} data-line-card-kind={item.kind} role="dialog" aria-label={scrub(priv, title)} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}
      className="absolute z-30 flex flex-col gap-2" style={{ right: 6, bottom, width: "min(340px, calc(100% - 12px))", padding: 9, borderRadius: 10, background: "rgba(8,6,14,.97)", border: `1.5px solid ${tone}`, boxShadow: "0 10px 34px rgba(0,0,0,.75)", fontFamily: mono, color: INK }}>
      <div className="flex items-start gap-2">
        <b data-line-card-title="" className="min-w-0 flex-1" style={{ fontSize: 12, lineHeight: 1.35, overflowWrap: "anywhere", whiteSpace: "pre-wrap", maxHeight: "30vh", overflowY: "auto" }}>{scrub(priv, title)}</b>
        <button type="button" data-line-card-close="" aria-label="Close" onClick={onClose} className="shrink-0 rounded p-0.5" style={{ color: DIM }}><X style={{ width: 14, height: 14 }} /></button>
      </div>
      {pic ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img data-line-card-picture="" src={picSrc(pic)} alt={scrub(priv, title)} draggable={false} style={{ display: "block", width: "100%", maxHeight: "46vh", objectFit: "contain", borderRadius: 6, background: "#000" }} />
      ) : item.kind !== "move" ? <p data-line-card-no-picture="" className="m-0" style={{ fontSize: 11, color: DIM }}>{item.pick?.state === "failed" ? "Its picture could not be drawn." : "Its picture is still being drawn."}</p> : null}
      {details.length ? (
        <dl data-line-card-details="" className="m-0 grid gap-x-2 gap-y-0.5" style={{ gridTemplateColumns: "auto 1fr", fontSize: 11.5, lineHeight: 1.4 }}>
          {details.map((d) => <React.Fragment key={d.label}><dt style={{ color: DIM }}>{d.label}</dt><dd className="m-0" style={{ overflowWrap: "anywhere" }}>{scrub(priv, d.words)}</dd></React.Fragment>)}
        </dl>
      ) : null}
      {missing.length ? <p className="m-0" style={{ fontSize: 10.5, color: DIM }}>Not in the picture: {missing.join("; ")}</p> : null}
      <div className="flex flex-wrap items-center gap-1.5">
        {item.pick ? (
          <>
            <button type="button" data-clip-tick="" aria-pressed={item.pick.ticked} disabled={!item.pick.pic} onClick={() => tickClip(item.pick!.id)} style={{ ...btn, ...(item.pick.ticked ? { color: "#04121c", background: TICK, borderColor: TICK } : {}), opacity: item.pick.pic ? 1 : 0.5 }}>
              {item.pick.ticked ? "Goes with your next message ✓" : "Add to your next message"}
            </button>
            {/* 🖍️ PICKMARK: nothing to let go of one by one; the next click takes this pick's place. Only a ticked one stays, and its tick is its way out. */}
          </>
        ) : (
          <button type="button" data-line-card-remove="" onClick={() => { removeKept(item.edit!.id); onClose(); }} style={btn}>Remove this change</button>
        )}
      </div>
    </div>
  );
}

function useItems() {
  const edits = useKept((s) => s.edits);
  const pics = useKept((s) => s.pics);
  const picks = useClip((s) => s.picks);
  return { edits, pics, picks, items: itemsOf(edits, picks) };
}

/** The open change's card, laid over the panel just above its bottom line (`bottom`: how far up, in px). */
export function LineCard({ tone, priv = false, bottom }: { tone: string; priv?: boolean; bottom: number }) {
  const { pics, items } = useItems();
  const open = useLine((s) => s.open);
  const close = React.useCallback(() => useLine.setState({ open: null }), []);
  const at = open ? items.find((x) => x.key === open) ?? null : null;
  React.useEffect(() => { if (open && !at) close(); }, [open, at, close]);
  if (!at) return null;
  return <Card item={at} pic={at.pick ? at.pick.pic ?? null : pics[at.edit!.id]?.picture ?? null} missing={at.pick ? at.pick.missing : pics[at.edit!.id]?.missing ?? []} tone={tone} priv={priv} bottom={bottom} onClose={close} />;
}

/** The chips, for the right of the bottom line. */
export function LineQueue({ tone, priv = false, lineTone = tone, shapeTone = turnHue(lineTone, -100), edits: withEdits = true }: { tone: string; priv?: boolean; lineTone?: string; shapeTone?: string; edits?: boolean }) {
  React.useEffect(() => loadKept(), []);
  React.useEffect(() => watchClip(), []);
  /* 🖍️ PICKMARK: what J changes on the board itself is a line here too, one per part. */
  React.useEffect(() => watchBoardEdits(), []);
  const { edits, pics, picks, items: every } = useItems();
  /* 🪟 BEZEL part 3: docked, the edits are the line's one +N key (markup/NotePrompt); only the board picks stay here. */
  const items = withEdits ? every : every.filter((x) => x.kind === "pick");
  const open = useLine((s) => s.open);
  const all = useLine((s) => s.all);
  const setOpen = (open: string | null) => useLine.setState({ open });
  const setAll = (all: boolean) => useLine.setState({ all });
  React.useEffect(() => { if (items.length <= LINE_SHOWN) useLine.setState({ all: false }); }, [items.length]);
  if (!items.length) return null;
  const shown = all ? items : items.slice(-LINE_SHOWN);
  const more = items.length - shown.length;
  const ticked = picks.filter((p) => p.ticked).length;
  /* 🪟 BEZEL (J, 23 Nov: "make the pencil buttons colored properly"): the drawn-line pencil in the ring's own colour,
     the shape pencil in its sibling (the hue turned), each filled, edged and lit in it; a move keeps its blue. */
  const isMove = (x: Item) => !!x.edit && chipKind(x.edit) === "move";
  const pencilOf = (x: Item) => (x.kind !== "pencil" ? undefined : x.edit?.kind === "area" ? "shape" : "line");
  const inkOf = (x: Item): React.CSSProperties => {
    const ink = x.kind === "move" ? CHIP.blue : x.kind === "pick" ? INK : pencilOf(x) === "shape" ? shapeTone : lineTone;
    /* 🖍️ PICKMARK 3: a move's chip is its ring and arrows alone, on no square. */
    if (isMove(x)) return { color: ink, background: "transparent", border: 0, borderRadius: "50%", overflow: "visible" };
    return x.kind === "pick" ? {} : { color: ink, background: `${ink}2e`, borderColor: `${ink}aa`, boxShadow: `0 1px 0 ${ink}44, inset 0 1px 0 rgba(255,255,255,.14)` };
  };
  const chip: React.CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 22, height: 22, borderRadius: 6, padding: 0, overflow: "hidden", background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.3)", color: INK };
  return (
      <span data-line-queue={items.length} data-mark-queue={edits.length || undefined} data-clip-strip={picks.length || undefined} data-clip-ticked={ticked} role="group" aria-label="Your changes, waiting to send"
        className="flex shrink-0 items-center" style={{ gap: 3, marginRight: 4, maxWidth: all ? "62%" : undefined, flexWrap: all ? "wrap" : "nowrap", justifyContent: "flex-end" }} onClick={(e) => e.stopPropagation()}>
        {more > 0 ? <InfoTip words={`${more} more: show them all`}><button type="button" data-line-more={more} aria-label={`${more} more changes`} onClick={() => setAll(true)} style={{ ...chip, width: "auto", padding: "0 5px", fontSize: 10.5, fontWeight: 800, fontFamily: mono }}>+{more}</button></InfoTip> : null}
        {shown.map((x) => {
          const words = scrub(priv, x.pick ? titleOf(x.pick) : `${x.n}. ${rowWords(x.edit!)}`);
          const on = open === x.key;
          return (
            <InfoTip key={x.key} words={x.pick ? `${words}: goes with your next message. Press to take it off.` : words}>
            <button type="button" data-line-chip={x.key} data-mark-symbol={x.kind === "pick" ? undefined : x.kind === "move" ? "pick" : "pencil"} data-clip-pick={x.pick?.id} data-clip-on={x.pick?.ticked ? "" : undefined}
              aria-expanded={x.pick ? undefined : on} aria-pressed={x.pick ? true : undefined} aria-label={x.pick ? `${words}: goes with your next message. Press to take it off.` : words}
              /* 🖍️ PICKMARK 2: a pick is in the message from the click that made it; a press here takes it off. No card, no menu. */
              onClick={() => (x.pick ? dropClip(x.pick.id) : setOpen(on ? null : x.key))} data-press-key="" data-pencil={pencilOf(x)} {...pressKeyProps<HTMLButtonElement>()}
              style={{ ...chip, ...inkOf(x), ...(on && isMove(x) ? { boxShadow: `0 0 0 1px ${tone}` } : on ? { borderColor: tone, boxShadow: `0 0 0 1px ${tone}` } : x.pick?.ticked ? { borderColor: TICK, boxShadow: `0 0 6px ${TICK}aa` } : {}) }}>
              {x.kind === "pick" ? (
                x.pick!.pic
                  /* eslint-disable-next-line @next/next/no-img-element */
                  ? <img src={picSrc(x.pick!.pic)} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  : <span aria-hidden style={{ fontSize: 9, color: DIM }}>…</span>
              ) : x.edit?.model ? <ChipMark edit={x.edit} size={13} /> : isMove(x) ? <MoveChip src={pics[x.edit!.id]?.chip ?? null} /> : x.kind === "move" ? <Move data-move-icon="" style={{ width: 13, height: 13 }} /> : <Pencil style={{ width: 12, height: 12 }} />}
            </button>
            </InfoTip>
          );
        })}
      </span>
  );
}
