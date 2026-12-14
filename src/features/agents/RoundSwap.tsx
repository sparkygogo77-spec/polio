"use client";
/**
 * 🔀 SWAP (J, 18 Nov 2026; brief Pleo/handovers/open/swap-rounds-brief.md): how a picture round is looked at.
 *
 * ~7:28 pm: "I should be able to swap between the 4 images in full screen … as i swap i notice the differences better".
 * `RoundSwap`: one option's picture fills the screen over the nebula and the panel, at its true aspect, with a slim
 * strip at the foot. Every option's picture is laid out at once and only the one in view is shown, so a swap is instant
 * (no slide, no fade) and the picture never moves.
 *
 *   ← / →        the option before / after (round and round)
 *   1–4 (…9)     that option
 *   Space held   the option seen before this one, while held (an A/B blink); let go to come back
 *   Esc          leave
 *
 * The strip: the option letters (press one to swap), the letter and label in view, Choose (the same answer the round's
 * card sends), Tweak (a picture question: "new options, because…", as its card asks; a round: a note on the round for
 * the coordinator, naming the option), "Open rounds full screen", and ✕.
 *
 * ~7:42 pm: "the 3 shapes should try and cover as much space as possible … the option alone grided with the others …
 * over the nebula not this background or the panel material". `RoundGrid`: the round view's options as a plain grid,
 * no frame behind each, the columns chosen so the pictures come out as large as the space allows for their shape.
 * Each option is its own cell (picture, letter and label, Choose) so later tools (mix and match, editing) can sit on
 * each option in place. An old drawing-loop picture shows only its result (`crop`), and J's drawing at most once,
 * behind "Your drawing".
 */
import * as React from "react";
import { Chip } from "./panel/chips/Chip";
import { sendPicturesAfter, useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import { PlainOption } from "@/features/verdict/OptionCard";
import { VerdictButtons } from "@/features/verdict/VerdictButtons";
import { pickAnswer } from "@/features/verdict/verdictRules";
import { createPortal } from "react-dom";
import { Workspace } from "@/features/studio/Workspace";
import { HELPER_ORIGIN } from "./context";
import { ASK_URL } from "./Decisions";
import { STATE_COLOUR, chosenKeys, isMultiSet, pictureKind, pictureUrl, setOf, type Crop, type RoundSet } from "./lanes";
import type { Slide } from "./manager";
import { LiveBoundary, livePart } from "./live";
import { ClipOption, useClipFiles } from "./rounds/ClipOption";
import { diffOf, followWant, tweakAnswer, type DiffPart } from "./askRow";
import { setAskTakes } from "./askStore";
import { DiffNote, DIFF_GLOW_CSS } from "./DiffNote";
import { QuestionRow } from "./QuestionRow";
import { sendVerdict, tickedOf, useTicked, useVerdicts } from "@/features/verdict/verdictStore";
import { RAIL_W, SHEET_W, RateRail } from "@/features/rounds/RateRail";
import { KindChip } from "@/features/rounds/KindChip";
import { TypeTabs } from "@/features/rounds/TypeTabs";
import { bareLabel, groupOf, groupsOf, kindOf, type Kind } from "@/features/rounds/rateRules";
import { setRoundAbout, type RoundAbout } from "@/features/rounds/rates";
import { askTime } from "./inbox/inbox.ts";
import { ageWords } from "./panel/paneQuestionText";

/** 🧩 CPANELLEFT (J, 8 Dec: "i should be able to see the age of the question"): how long ago the question in view was asked, kept fresh. */
function AskAge({ at, tone }: { at: number; tone: string }) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(t); }, []);
  const age = ageWords(at, now);
  if (!age) return null;
  return <span data-swap-age={age} title={`Asked ${age === "now" ? "just now" : `${age} ago`} (${new Date(at).toLocaleString()})`}
    style={{ marginLeft: 8, padding: "0 6px", borderRadius: 5, fontSize: 11, fontWeight: 800, color: "#04121c", background: tone, verticalAlign: "1px", whiteSpace: "nowrap" }}>{age === "now" ? "just now" : `${age} ago`}</span>;
}
import { HeldView } from "@/features/models/held/HeldView";
import { heldKind, partFile } from "@/features/models/held/fit";
import { setThree, useSandRounds } from "@/features/sandrounds/store";
import { askLines, clearPicks, flipPick, modelTake, picksAnswer, setShownOption, usePicks, useWantOption } from "./shownOption";
import { askRoundFor } from "@/features/sandrounds/store";
import { setColumns } from "@/features/models/float/store";
import { LockedView, OverheadKey } from "@/features/hub/stage/LockedView";
import type { GridView } from "@/features/hub/stage/body";
import { openModel as openWorkspaceModel, toWorkspace } from "@/features/models/float/open";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const INK = "#f6f1ff", SOFT = "#d9d0ee";
/** J's switch: rounds open straight in the full-screen view. */
export const SWAP_FIRST_KEY = "polio.manager.swapFirst";
export const STRIP_H = 44;
/** A plain page shot's shape (lane rules: J's window, 1523×1167) until the picture itself says. */
const PAGE_ASPECT = 1523 / 1167;
const WHOLE: Crop = { x: 0, y: 0, w: 1, h: 1 };

/** 🧩 SETPICK: `set` is the option's set in a several-set round ("" otherwise); `chosen`: J chose it for that set. */
type Option = { /** 🧩 CPANELQ: the clip its model take plays. */ clip?: string; key: string; label: string; picture: string; crop: Crop; pick: boolean; desc: string; set: string; chosen: boolean; /** 🧩 SETPICK 4 item 8: its look of the round's live part. */ variant?: string; /** 💬 QHUB4: its model take. */ glb?: string; model?: string; /** 💬 QHUB6: what makes it different. */ diff?: DiffPart[] };

/* 💬 QHUB4 (J, 29 Nov 06:54: "i would prefer to see the three in model view options instead of the video loops"): an
   option's model take opens in the board's model view (pause and slider); all of them open side by side. */
type FloatHook = { add: (list: { name: string; url: string; ext?: "glb" }[]) => string[]; view?: (src: { name: string; url: string; ext?: "glb" }) => string | null; sandbox?: (list: { name: string; url: string; ext?: "glb" }[]) => string | null; /** 🧱 SANDROUNDS: the round in the one sandbox. */ round?: (list: { name: string; url: string; ext?: "glb" }[]) => string | null };
const floatHook = () => (typeof window === "undefined" ? null : (window as unknown as { __floatModels?: FloatHook }).__floatModels ?? null);
export function openTake(o: Option): string {
  const t = modelTake(o, HELPER_ORIGIN), f = floatHook();
  if (!t) return "This option has no model take.";
  /* 🗃 ANIMGROUP 2: from any page, the viewer opens (Home closes, or the Builder opens). */
  if (!f?.view) { openWorkspaceModel({ ...t, ext: "glb" }); return ""; }
  toWorkspace();
  f.view({ ...t, ext: "glb" });
  return "";
}
/**
 * 💬 QHUB7 (QHUB6 brief item 6, still open: "a model option in a question still does not open the model view on hover"):
 * pointing at a model-take option anywhere it is drawn (its tile in the grid, its box on the question page, its row in
 * Questions) brings that take up in the model view, as the letters already did. Spread on the option's own element.
 */
/* ❓ QFIX item 2 (J, 2 Dec 01:43: "hovering these options takes me here", the Lanterns folder pane): pointing no longer
   opens the model view (opening it brought the files pane up on the left and took J off his question). The option is
   only marked with its take's name; the take opens on a press where a card offers one. */
export function hoverTake(o: { glb?: string; model?: string }): { onMouseEnter?: () => void; "data-take-hover"?: string } {
  const t = modelTake(o, HELPER_ORIGIN);
  if (!t) return {};
  return { "data-take-hover": t.name };
}
/** 💬 QHUB6: the question's model takes and what each does differently, for the model view's bar. */
export function publishTakes(options: Option[]) {
  setAskTakes(options.flatMap((x) => { const t = modelTake(x, HELPER_ORIGIN); return t ? [{ model: t.name, key: x.key, label: x.label, says: diffOf(options, x.key).map((d) => d.says) }] : []; }));
}
/** 💬 QHUB6 Part 2: whether a slide's options are model takes (it then opens in the model view, not as pictures). */
export const hasTakes = (options: Option[]) => options.some((o) => !!modelTake(o, HELPER_ORIGIN));
export function openAllTakes(options: Option[]): string {
  const takes = options.map((o) => modelTake(o, HELPER_ORIGIN)).filter((t): t is { name: string; url: string } => !!t);
  const f = floatHook();
  if (!takes.length) return "No model takes here.";
  if (!f) return "The model view is on the Builder's board: open the Builder, then press again.";
  /* 🌊 SIMVIEW2 step 0 (J, 2 Dec: "each round just put all of the models into the same sandbox and make me pick and attach
     prompts to them in the simulation there"): every take of the round stands in ONE sandbox, each with its own pane. */
  /* 🧱 SANDROUNDS (J, 12 Dec: "find a way to include every round in the one sandbox … i only view one at a time"): a grid over the anvil. */
  if (f.round) { toWorkspace(); f.round(takes.map((t) => ({ ...t, ext: "glb" as const }))); return ""; }
  if (f.sandbox) { f.sandbox(takes.map((t) => ({ ...t, ext: "glb" as const }))); return ""; }
  const ids = f.add(takes.map((t) => ({ ...t, ext: "glb" as const })));
  if (ids.length) setColumns(ids.map((id) => ({ kind: "model" as const, id })));
  return "";
}
const modelKey: React.CSSProperties = { flex: "none", whiteSpace: "nowrap", height: 24, padding: "0 10px", borderRadius: 7, fontSize: 11.5, fontWeight: 800, color: "#04121c", background: "#ffd479", border: 0, cursor: "pointer", textShadow: "none" };
/** The sets of a slide that need a choice each: a several-set round's; none for a question or a plain round. */
export const setsOf = (s: Slide): RoundSet[] => (s.kind === "round" && isMultiSet(s.r) ? s.r.sets : []);
/** ⭐ RATEPLUS: what a slide is about (a model, an animation …), and the store's question key of one of its options. */
export const slideKind = (s: Slide): Kind => kindOf({ id: s.id, title: s.title, options: optionsOf(s) });
export const rateKey = (s: Slide, o: { set?: string }): string => (o.set ? `${s.id}/${o.set}` : s.id);
export const aboutOf = (s: Slide): RoundAbout => ({ kind: slideKind(s), options: optionsOf(s).map((o) => ({ question: rateKey(s, o), key: o.key, label: o.label, desc: o.desc })) });
export const optionsOf = (s: Slide): Option[] => s.kind === "question"
  ? s.d.options.map((o) => ({ key: o.key, label: o.label, picture: o.picture ?? "", crop: WHOLE, pick: o.pick, desc: o.desc, set: "", chosen: false, ...(o.diff ? { diff: o.diff } : {}), ...(o.glb ? { glb: o.glb, ...(o.model ? { model: o.model } : {}) } : {}) }))
  : s.r.options.map((o) => {
    const set = isMultiSet(s.r) ? setOf(s.r, o.key) : undefined;
    return { key: o.key, label: o.label, picture: o.picture ?? "", crop: o.crop ?? s.r.crop ?? WHOLE, pick: set ? set.pick === o.key : s.r.pick === o.key, desc: o.desc ?? "", ...(o.diff ? { diff: o.diff } : {}), set: set?.key ?? "", chosen: !!set && chosenKeys(set).includes(o.key), ...(o.variant ? { variant: o.variant } : {}), ...(o.glb ? { glb: o.glb, ...(o.model ? { model: o.model } : {}) } : {}), /* 🗳 ROUNDTIDY: the clip with or without a take (the pane shows its emote). */ ...(o.clip ? { clip: o.clip } : {}) };
  });

/** Item 8: the one picture a round is shown by (the big boxes' thumbnail): Claude's pick, else the first with a picture. */
export function pickPicture(s: Slide, base: string): string {
  const opts = optionsOf(s).filter((o) => pictureKind(o.picture) === "image");
  const o = opts.find((x) => x.pick) ?? opts[0];
  return o && base ? pictureUrl(base, o.picture) : "";
}

/** Item 9: J's drawing, once: the round's own `drawing`, else the other half of a half `crop` of the first picture. */
function drawingOf(s: Slide): { picture: string; crop: Crop } | null {
  if (s.kind !== "round") return null;
  if (s.r.drawing) return { picture: s.r.drawing, crop: WHOLE };
  const c = s.r.crop, first = s.r.options.find((o) => pictureKind(o.picture) === "image");
  if (!c || !first) return null;
  const other: Crop | null = c.w === 0.5 && c.h === 1 ? { x: c.x === 0 ? 0.5 : 0, y: 0, w: 0.5, h: 1 } : c.h === 0.5 && c.w === 1 ? { x: 0, y: c.y === 0 ? 0.5 : 0, w: 1, h: 0.5 } : null;
  return other ? { picture: first.picture, crop: other } : null;
}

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

/**
 * Item 6: how many columns make `n` pictures of shape `aspect` (width / height) largest in a `w`×`h` space, each with
 * `under` px below it for its label and Choose, `gap` px apart. Returns the columns and one picture's size.
 */
export function gridFit(n: number, aspect: number, w: number, h: number, under: number, gap: number): { cols: number; pw: number; ph: number } {
  let best = { cols: 1, pw: 0, ph: 0 };
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.ceil(n / cols);
    const cellW = (w - gap * (cols - 1)) / cols, picH = (h - gap * (rows - 1)) / rows - under;
    if (cellW <= 0 || picH <= 0) continue;
    const pw = Math.min(cellW, picH * aspect);
    if (pw > best.pw + 0.5) best = { cols, pw: Math.floor(pw), ph: Math.floor(pw / aspect) };
  }
  return best;
}

/** A box's inner size, kept up to date. */
function useSize<T extends HTMLElement>(): [React.RefObject<T | null>, { w: number; h: number }] {
  const ref = React.useRef<T>(null);
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setSize((s) => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size];
}

/** Natural sizes already seen, so the full-screen view opened from the grid has them at once (no jump on load). */
const SEEN = new Map<string, { w: number; h: number }>();
/** Each picture's natural size once it has loaded (by url). */
function useNatural(urls: string[]): Record<string, { w: number; h: number }> {
  const [got, setGot] = React.useState<Record<string, { w: number; h: number }>>(() => Object.fromEntries(urls.flatMap((u) => { const n = SEEN.get(u); return n ? [[u, n] as const] : []; })));
  const key = urls.join("\n");
  React.useEffect(() => {
    let live = true;
    for (const u of key ? key.split("\n") : []) {
      const had = SEEN.get(u);
      if (had) { setGot((g) => (g[u] ? g : { ...g, [u]: had })); continue; }
      const im = new Image();
      im.onload = () => { if (!im.naturalWidth) return; SEEN.set(u, { w: im.naturalWidth, h: im.naturalHeight }); if (live) setGot((g) => (g[u] ? g : { ...g, [u]: { w: im.naturalWidth, h: im.naturalHeight } })); };
      im.src = u;
    }
    return () => { live = false; };
  }, [key]);
  return got;
}

/** The shape of what is shown of a picture: its natural shape through its crop; a page's, until it loads. */
const shapeOf = (nat: { w: number; h: number } | undefined, crop: Crop) => (nat ? (nat.w * crop.w) / (nat.h * crop.h) : PAGE_ASPECT * (crop.w / crop.h));

/** In place of a picture whose file is not there: the words, and that it was not found. */
export function MissingPicture({ words }: { words: string }) {
  return (
    <div data-picture-not-found="" role="img" aria-label={`Picture not found: ${words}`} className="flex h-full w-full flex-col items-center justify-center gap-1 text-center"
      style={{ position: "absolute", inset: 0, padding: 10, border: "1px dashed rgba(255,255,255,.28)", borderRadius: "inherit", color: SOFT, fontSize: 12, lineHeight: 1.35, overflow: "hidden" }}>
      <b style={{ color: INK, fontSize: 12.5 }}>Picture not found</b>
      <span style={{ overflowWrap: "anywhere" }}>{words}</span>
    </div>
  );
}

/** A plain picture (`style` sizes it) that turns into the not-found box when its file is not there. */
export function SafePicture({ src, alt, style }: { src: string; alt: string; style?: React.CSSProperties }) {
  const [gone, setGone] = React.useState(false);
  React.useEffect(() => setGone(false), [src]);
  if (gone) return <div data-picture-missing="" style={{ position: "relative", ...style }}><MissingPicture words={alt} /></div>;
  /* eslint-disable-next-line @next/next/no-img-element */
  return <img src={src} alt={alt} loading="lazy" draggable={false} style={style} onError={() => setGone(true)} />;
}

/** A picture drawn `w`×`h`, showing only its `crop` (the whole of it when there is none). */
function Pic({ src, kind, crop, w, h, title, attrs, style, plain }: { src: string; kind: "image" | "page" | null; crop: Crop; w: number; h: number; title: string; attrs?: Record<string, string>; style?: React.CSSProperties; /** 👍 VERDICT 3: an option with no picture shows its words in the same box. */ plain?: { key: string; label: string; desc?: string } }) {
  const inner: React.CSSProperties = { position: "absolute", left: `${(-crop.x / crop.w) * 100}%`, top: `${(-crop.y / crop.h) * 100}%`, width: `${100 / crop.w}%`, height: `${100 / crop.h}%`, maxWidth: "none", border: 0, display: "block" };
  /* 🪟 BEZEL (J, 23 Nov: "images are broken"): a file the feed names but nobody kept (left out of a copy, moved to the
     archive) shows a plain box with the option's words, never the browser's broken-picture icon. */
  const [gone, setGone] = React.useState(false);
  React.useEffect(() => setGone(false), [src]);
  return (
    <div {...attrs} data-picture-missing={kind === "image" && gone ? "" : undefined} style={{ position: "relative", width: w, height: h, overflow: "hidden", background: "#000", ...style }}>
      {kind === "image" && gone ? <MissingPicture words={title} />
        : kind === "image" ? <img src={src} alt={title} draggable={false} style={inner} onError={() => setGone(true)} />
        : kind === "page" ? <iframe src={src} title={title} sandbox="allow-scripts allow-same-origin" style={{ ...inner, background: "#fff" }} />
        : plain ? <PlainOption optionKey={plain.key} label={plain.label} desc={plain.desc} w={w} h={h} style={{ border: 0 }} /> : <div className="grid h-full place-items-center" style={{ color: SOFT, fontSize: 12 }}>no picture</div>}
    </div>
  );
}

/**
 * 🧩 SETPICK 4 Part D item 8 (J, 26 Nov: live Builder copies instead of pictures): an option of a live round, drawn as
 * the real Builder part in its variant, in the same w×h box a picture would take; the picture (`fallback`) when this
 * Builder has no such part registered, the option names no variant, or the part throws.
 */
export function LiveOption({ part, variant, w, h, attrs, style, fallback }: { part?: string; variant?: string; w: number; h: number; attrs?: Record<string, string>; style?: React.CSSProperties; fallback: React.ReactNode }) {
  const Part = variant ? livePart(part) : null;
  if (!Part) return <>{fallback}</>;
  return (
    <div {...attrs} data-live-option={variant} data-live-part={part} style={{ position: "relative", width: w, height: h, overflow: "hidden", ...style }}>
      <LiveBoundary fallback={fallback}><Part variant={variant!} width={w} height={h} /></LiveBoundary>
    </div>
  );
}
const liveOf = (s: Slide) => (s.kind === "round" ? s.r.live?.part : undefined);
/** 🎬 CLIPS: the round an option belongs to (a question has no model files). */
const roundOfSlide = (s: Slide) => (s.kind === "round" ? s.r : null);

/**
 * 🧩 SETPICK 4 part F2 (J's mark 2, 27 Nov: "I should see only max 3 of these on screen at once with a wrap around cycle
 * of options"): more than three options sit in a row of three, the one J is on in the middle and one each side; a step
 * past the last comes round to the first, and back. Which options show, by index, for the one at `at` of `n`.
 */
export const RING_MAX = 3;
export const ringView = (at: number, n: number): number[] => (n <= RING_MAX ? Array.from({ length: n }, (_, i) => i) : [swapStep(at, -1, n), swapStep(at, 0, n), swapStep(at, 1, n)]);

/** One row of options as a wrap-around ring: the wheel over it, ← → and 1 to 9 (while it is the row in use) step it. */
function OptionRing({ list, cell, gap, active, onActive }: { list: Option[]; cell: (o: Option, side?: () => void) => React.ReactNode; gap: number; active: boolean; onActive: () => void }) {
  const [at, setAt] = React.useState(0);
  const n = list.length;
  const row = React.useRef<HTMLDivElement>(null);
  const live = React.useRef({ n, active });
  live.current = { n, active };
  React.useEffect(() => {
    const el = row.current;
    if (!el) return;
    let last = 0;
    const wheel = (e: WheelEvent) => {
      if (live.current.n <= RING_MAX) return;
      e.preventDefault(); e.stopPropagation();
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(d) < 4 || Date.now() - last < 160) return;
      last = Date.now();
      setAt((a) => swapStep(a, d > 0 ? 1 : -1, live.current.n));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  React.useEffect(() => {
    if (!active || n <= RING_MAX) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (document.querySelector("[data-swap]")) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); setAt((a) => swapStep(a, e.key === "ArrowRight" ? 1 : -1, n)); }
      else if (/^[1-9]$/.test(e.key) && Number(e.key) <= n) { e.preventDefault(); e.stopPropagation(); setAt(Number(e.key) - 1); }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [active, n]);
  const shown = ringView(at, n);
  return (
    <div ref={row} data-option-ring={n} data-ring-at={n > RING_MAX ? at : undefined} data-ring-active={active ? "1" : "0"} onMouseEnter={onActive} className="relative flex items-start justify-center" style={{ gap }}>
      {shown.map((i, k) => {
        const o = list[i]!, mid = n <= RING_MAX || k === 1;
        return (
          <div key={`${o.key}:${k}`} data-ring-pos={n <= RING_MAX ? undefined : mid ? "mid" : "side"} style={{ opacity: mid ? 1 : 0.62, transition: "opacity .2s" }}>
            {cell(o, mid ? undefined : () => setAt(i))}
          </div>
        );
      })}
      {n > RING_MAX ? <span data-ring-count="" className="pointer-events-none absolute right-0 top-1 rounded-full font-bold" style={{ padding: "1px 8px", fontSize: 11, color: "#04121c", background: "rgba(255,255,255,.88)", textShadow: "none" }}>{at + 1} of {n}</span> : null}
    </div>
  );
}

/**
 * Item 6: the round view's options, a plain grid straight on the nebula, as large as the space allows for their shape.
 * Each cell: the picture, the letter and short label (Claude's pick marked), Choose. Pressing a picture opens it full
 * screen (items 1 to 4).
 */
export function RoundGrid({ slide, base, onChoose, onAnswer }: { slide: Slide; base: string; onChoose: (s: Slide, key: string) => Promise<string>; onAnswer?: OnAnswer }) {
  const clips = useClipFiles(roundOfSlide(slide));
  const options = React.useMemo(() => optionsOf(slide), [slide]);
  const [box, size] = useSize<HTMLDivElement>();
  const [said, setSaid] = React.useState("");
  const [full, setFull] = React.useState<number | null>(null);
  const [drawingOpen, setDrawingOpen] = React.useState(false);
  React.useEffect(() => { setSaid(""); setDrawingOpen(false); }, [slide.id]);
  const urls = options.map((o) => (pictureKind(o.picture) === "image" ? pictureUrl(base, o.picture) : "")).filter(Boolean);
  const nat = useNatural(urls);
  const first = options.find((o) => pictureKind(o.picture) === "image");
  const aspect = shapeOf(first ? nat[pictureUrl(base, first.picture)] : undefined, first?.crop ?? WHOLE);
  /* 👍 VERDICT: room under each picture for its name and the three verdict buttons. */
  const UNDER = 84, GAP = 12, SET_HEAD = 30;
  /* 🧩 SETPICK: a several-set round is one row a set, each under its own line (what it asks, and what J chose). */
  const sets = setsOf(slide);
  const widest = Math.min(RING_MAX, Math.max(1, ...sets.map((x) => x.options.length)));
  /* 🧩 SETPICK 4 part F2: the row the keys step (the one under the pointer last; the first not yet chosen at the start). */
  const [rowOn, setRowOn] = React.useState<string>("");
  React.useEffect(() => { setRowOn(""); }, [slide.id]);
  const rowKey = rowOn || sets.find((x) => !x.chosen)?.key || sets[0]?.key || "";
  const setFit = (() => {
    if (!sets.length) return null;
    const cellW = (size.w - GAP * (widest - 1)) / widest, picH = (size.h - 26 - GAP * sets.length) / sets.length - UNDER - SET_HEAD;
    /* Never smaller than a picture J can still read; the view scrolls when three rows do not fit. */
    const pw = Math.floor(Math.max(Math.min(cellW, picH * aspect), Math.min(cellW, 150 * aspect)));
    return { cols: widest, pw: Math.max(0, pw), ph: Math.max(0, Math.floor(pw / aspect)) };
  })();
  /* ⭐ RATEPLUS (J, 12 Dec, on 22 attachments: "sorted by each type of thing made for the gun so i didnt have to have A through v"). */
  const types = React.useMemo(() => (sets.length ? [] : groupsOf(options)), [options, sets.length]);
  const [typeOn, setTypeOn] = React.useState("");
  const typeNow = types.find((g) => g.name === typeOn) ?? types[0];
  const inView = typeNow?.options ?? options;
  const ringed = !sets.length && inView.length > RING_MAX;
  const fit = setFit ?? (ringed ? (() => { const pw = Math.floor(Math.max(0, Math.min((size.w - GAP * 2) / 3, (size.h - UNDER - 8) * aspect))); return { cols: 3, pw, ph: Math.floor(pw / aspect) }; })() : gridFit(inView.length, aspect, size.w, size.h, UNDER, GAP));
  const drawing = drawingOf(slide);
  const gridPicks = usePicks();
  /* 🧩 CPANELQ (J, 9 Dec: "on hover i want all of them to be slowly rotating models that perform what each one says"):
     the take under the pointer turns into its model, turning slowly in place and playing its own clip. */
  const [turnOn, setTurnOn] = React.useState("");
  /* 🏠 HOMEHUB3 (J, 10 Dec 06:27: "the camera should be locked in position relative to it an overhead view"): the take
     under the pointer plays from its move's best angle with the camera locked to its body; one key shows it from above. */
  const [camView, setCamView] = React.useState<GridView>("best");
  const cell = (o: Option, side?: () => void) => {
    const i = options.indexOf(o), kind = pictureKind(o.picture), src = kind ? pictureUrl(base, o.picture) : "";
    const turnUrl = turnOn === o.key ? modelTake(o, HELPER_ORIGIN)?.url ?? "" : "";
    return (
      <div key={o.key} data-manager-slide-option={o.key} {...hoverTake(o)} onMouseEnter={() => setTurnOn(o.key)} onMouseLeave={() => setTurnOn((k) => (k === o.key ? "" : k))} className="flex min-w-0 flex-col gap-1">
        <button type="button" data-round-open={o.key} title={side ? "Bring this one to the middle" : "Full screen: swap with ← →"} onClick={() => (side ? side() : setFull(i))} style={{ padding: 0, border: 0, background: "none", cursor: side ? "pointer" : "zoom-in", display: "block" }}>
          {turnUrl ? <span style={{ display: "block", borderRadius: 4, background: "rgba(0,0,0,.35)", ...(o.chosen ? { boxShadow: "0 0 0 2px #3dffae" } : null) }}><LockedView id={`round:${o.key}`} url={turnUrl} wants={[o.clip ?? ""]} w={fit.pw} h={fit.ph} view={camView} drag={false} sky={false} radius={4} label={o.label} /></span> : <LiveOption part={liveOf(slide)} variant={o.variant} w={fit.pw} h={fit.ph} attrs={{ "data-manager-slide-live": o.key }} style={{ borderRadius: 4, ...(o.chosen ? { boxShadow: "0 0 0 2px #3dffae" } : null) }}
            fallback={(() => { const pic = <Pic src={src} kind={kind} crop={o.crop} w={fit.pw} h={fit.ph} title={`${o.label}, as drawn`} plain={{ key: o.key, label: o.label, desc: o.desc }} attrs={{ "data-manager-slide-picture": o.key }} style={{ borderRadius: 4, ...(o.chosen ? { boxShadow: "0 0 0 2px #3dffae" } : null) }} />;
              const r = roundOfSlide(slide);
              return r ? <ClipOption round={r} optionKey={o.key} picture={o.picture} file={clips[o.key]} w={fit.pw} h={fit.ph} style={{ borderRadius: 4, ...(o.chosen ? { boxShadow: "0 0 0 2px #3dffae" } : null) }} fallback={pic} /> : pic; })()} />}
        </button>
        <div className="flex min-w-0 items-center gap-2" style={{ height: 30 }}>
          <span className="min-w-0 flex-1 truncate" title={o.desc || o.label} style={{ fontSize: 13, color: INK, textShadow: "0 1px 3px #000" }}>
            <b>{o.key.toUpperCase()}</b> {bareLabel(o)}{o.pick ? <span data-round-pick="" className="ml-1 rounded-full px-1.5 font-bold" style={{ fontSize: 10, color: "#04140b", background: "#3dffae", textShadow: "none" }}>pick</span> : null}
          </span>
          {modelTake(o, HELPER_ORIGIN) ? <button type="button" data-round-model={o.key} title="This option in the model view (pause and slider)" onClick={() => setSaid(openTake(o))} className="shrink-0" style={modelKey}>▶ Model</button> : null}
          {o.chosen ? <span data-round-chosen="" className="shrink-0 rounded-full px-2 font-bold" style={{ fontSize: 11, color: "#04140b", background: "#3dffae", textShadow: "none" }}>✓ Chosen</span> : null}
        </div>
        {/* 👍 VERDICT: Pick, Bad attempt, Try again on every take; a Pick chooses it the way Choose did. */}
        <VerdictButtons onWhy={() => setFull(i)} question={rateKey(slide, o)} option={o.key} answer={false} size="tiny" subject={`${slide.title ?? ""} ${o.label} ${o.desc ?? ""}`} pickAttrs={{ "data-manager-slide-choose": o.key }} toggle={slide.kind === "question" && slide.d.multi !== false ? { on: gridPicks.id === slide.id && gridPicks.keys.includes(o.key), flip: () => flipPick(slide.id, o.key) } : undefined} onSent={(l) => { if (l === "pick") void onChoose(slide, o.key).then(setSaid); }} />
      </div>
    );
  };
  const done = sets.filter((x) => x.chosen).length;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex min-w-0 items-center gap-2"><KindChip kind={slideKind(slide)} />{types.length && typeNow ? <TypeTabs groups={types} on={typeNow.name} onPick={setTypeOn} /> : null}</div>
      {options.some((o) => modelTake(o, HELPER_ORIGIN)) ? (
        <div className="flex items-center gap-2">
          <button type="button" data-round-models={options.filter((o) => modelTake(o, HELPER_ORIGIN)).length} title="Every option's model, side by side in the model view (pause and slider)" onClick={() => setSaid(openAllTakes(options))} style={modelKey}>▶ All in model view</button>
          <OverheadKey view={camView} onView={setCamView} />
        </div>
      ) : null}
      {drawing ? (
        <div className="flex items-center gap-2">
          <button type="button" data-round-drawing={drawingOpen ? "open" : "shut"} aria-pressed={drawingOpen} onClick={() => setDrawingOpen((d) => !d)}
            style={{ height: 24, padding: "0 10px", borderRadius: 7, fontSize: 11.5, fontWeight: 700, color: INK, background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.26)" }}>{drawingOpen ? "Hide your drawing" : "Your drawing"}</button>
        </div>
      ) : null}
      <div ref={box} className="relative min-h-0 flex-1" style={sets.length ? { overflowY: "auto" } : undefined}>
        {drawingOpen && drawing ? (
          <div data-round-drawing-view="" className="absolute inset-0 z-10 grid place-items-center" style={{ background: "rgba(0,0,0,.82)" }} onClick={() => setDrawingOpen(false)}>
            {(() => { const u = pictureUrl(base, drawing.picture), a = shapeOf(nat[u], drawing.crop), w = Math.min(size.w, size.h * a); return <Pic src={u} kind="image" crop={drawing.crop} w={Math.floor(w)} h={Math.floor(w / a)} title="Your drawing" />; })()}
          </div>
        ) : null}
        {sets.length ? (
          <div data-round-sets={sets.length} data-round-sets-done={done} className="flex flex-col" style={{ gap: GAP }}>
            <p data-round-sets-progress="" className="m-0" style={{ fontSize: 12.5, color: SOFT, textShadow: "0 1px 3px #000" }}><b style={{ color: INK }}>{done} of {sets.length} chosen</b> · one choice in each row; this closes when every row has one</p>
            {fit.pw > 0 ? sets.map((x) => (
              <section key={x.key} data-round-set={x.key} data-round-set-chosen={x.chosen} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2" style={{ height: SET_HEAD - 6, fontSize: 13.5, color: INK, textShadow: "0 1px 3px #000" }}>
                  <b data-round-set-label="" className="min-w-0 truncate">{x.label}</b>
                  {x.chosen
                    ? <span data-round-set-done="" className="shrink-0 rounded-full px-2 font-bold" style={{ fontSize: 11, color: "#04140b", background: "#3dffae", textShadow: "none" }}>✓ {x.options.includes(x.chosen) ? x.chosen.toUpperCase() : "answered"}</span>
                    : <span className="shrink-0 rounded-full px-2 font-bold" style={{ fontSize: 11, color: "#fff", background: "#ff4d4d", textShadow: "none" }}>choose one</span>}
                </div>
                <div data-manager-slide-options={x.options.length}>
                  <OptionRing key={`${slide.id}:${x.key}`} list={options.filter((o) => o.set === x.key)} cell={cell} gap={GAP} active={rowKey === x.key} onActive={() => setRowOn(x.key)} />
                </div>
              </section>
            )) : null}
          </div>
        ) : (
          ringed ? (
            <div data-manager-slide-options={inView.length} className="flex h-full flex-col justify-center">
              {fit.pw > 0 ? <OptionRing key={`${slide.id}:${typeNow?.name ?? ""}`} list={inView} cell={cell} gap={GAP} active onActive={() => {}} /> : null}
            </div>
          ) : (
            <div data-manager-slide-options={fit.cols} className="grid content-center justify-center" style={{ gap: GAP, gridTemplateColumns: `repeat(${fit.cols}, ${fit.pw}px)`, height: "100%" }}>
              {fit.pw > 0 ? inView.map((o) => cell(o)) : null}
            </div>
          )
        )}
      </div>
      {slide.kind === "question" && slide.d.multi !== false && gridPicks.id === slide.id && gridPicks.keys.length ? <button type="button" data-round-send-picks={picksAnswer(gridPicks.keys, options.map((o) => o.key))} onClick={() => { void onChoose(slide, picksAnswer(gridPicks.keys, options.map((o) => o.key))).then(setSaid); clearPicks(); }} className="self-center rounded-md font-black" title="Your picks are kept here until you send them; sent, the question leaves the feed" style={{ position: "sticky", bottom: 8, zIndex: 5, padding: "6px 16px", fontSize: 13, color: "#04121c", background: "#3dffae", boxShadow: "0 4px 18px rgba(0,0,0,.6)" }}>{/* 🧩 CPANELQ (J, 9 Dec: "i already selected this shit whys it still in the feed"): picks wait for this press, so it stays in view at the foot of the grid. */}Send my picks: {picksAnswer(gridPicks.keys, options.map((o) => o.key)).toUpperCase()}</button> : null}
      {said ? <p data-manager-slide-said="" role="status" className="m-0" style={{ fontSize: 12, color: /^(Not|Off)/.test(said) ? "#ffc9c9" : "#b8f5c8" }}>{said}</p> : null}
      {/* 🎨 ICONS (J, 28 Nov 01:38: "they should be singled out in the workspace so they can be zoomed in … puts me in a
          void i dont like to be in"): a pressed picture opens alone on the board it was pressed on, zoomable, not on black. */}
      {full !== null ? <RoundSwap slide={slide} base={base} start={full} onChoose={onChoose} onAnswer={onAnswer} onClose={() => setFull(null)} inStage /> : null}
    </div>
  );
}

/**
 * 🧩 SETPICK 3: an answer of several picks and a line of J's own for a round: `picks` is a set's key ("" for a plain
 * round) to the option keys chosen in it. Says what happened ("" when saved and the round is done).
 */
export type OnAnswer = (s: Slide, picks: Record<string, string[]>, note: string) => Promise<string>;
/** The zoomed picture's slim side border, and the answer line's height above the bottom bar. */
export const SIDE = 10, ANSWER_H = 38;

/** What the round view mounts: a press that opens the full-screen view (and opens it at once when J asked for that). */
export function SwapButton({ slide, base, onChoose, onAnswer, style }: { slide: Slide; base: string; onChoose: (s: Slide, key: string) => Promise<string>; onAnswer?: OnAnswer; style?: React.CSSProperties }) {
  const [open, setOpen] = React.useState(readFirst);
  /* A new round in the view: straight here again if J asked for that, else the view as it was. */
  React.useEffect(() => { setOpen((was) => was || readFirst()); }, [slide.id]);
  if (!optionsOf(slide).some((o) => pictureKind(o.picture))) return null;
  return (
    <>
      <button type="button" data-swap-open={slide.id} title="One at a time on the board: swap with ← →, zoom with the wheel, hold Space to flick back" style={style} onClick={() => setOpen(true)}>⛶ One at a time</button>
      {open ? <RoundSwap key={slide.id} slide={slide} base={base} onChoose={onChoose} onAnswer={onAnswer} onClose={() => setOpen(false)} inStage /> : null}
    </>
  );
}

export function RoundSwap({ slide, base, start = 0, onChoose, onAnswer, onClose, inStage = false }: { slide: Slide; base: string; start?: number; onChoose: (s: Slide, key: string) => Promise<string>; onAnswer?: OnAnswer; onClose: () => void; /** 🧩 SETPICK 3: fills the box it is put in (the space right of the panel) instead of the whole screen. */ inStage?: boolean }) {
  const options = React.useMemo(() => optionsOf(slide), [slide]);
  const three = useSandRounds((s) => s.three);
  const clips = useClipFiles(roundOfSlide(slide));
  const [at, setAt] = React.useState(() => {
    /* 📋 QHUB2: a letter pressed in the coordinator chat's question card opens this view on that option. */
    const w = useWantOption.getState().want;
    const asked = w && w.id === slide.id ? options.findIndex((o) => o.key === w.key) : -1;
    return asked >= 0 ? asked : Math.min(Math.max(0, start), Math.max(0, options.length - 1));
  });
  /* The option seen before this one (Space flicks to it), and whether Space is held now. */
  const [prev, setPrev] = React.useState<number | null>(null);
  const [held, setHeld] = React.useState(false);
  const [camView, setCamView] = React.useState<GridView>("best");
  const [first, setFirst] = React.useState(readFirst);
  const [tweaking, setTweaking] = React.useState(false);
  const [words, setWords] = useDraft(`swap:${slide.id}:tweak`);
  /* 🖼 PROMPTPICS3: pictures pasted on the Tweak line and the answer line go after the words, to the round's chat. */
  const tweakPics = usePromptPictures(words, setWords, `swap:${slide.id}:tweak`);
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [stage, size] = useSize<HTMLDivElement>();
  /* 💬 QHUB5: the console strip over the picture; the picture starts under it. */
  const [consoleRef, consoleSize] = useSize<HTMLDivElement>();
  /* ⭐ RATEPLUS (J, 12 Dec: "that question board above is squeezing my sandbox pane"): the board is three slim lines; all of its
     words open over the view on a press and never move it. */
  const [wordy, setWordy] = React.useState(false);
  /* with the rating's sheet open the picture slides aside by half of it, so what he rates stays in view */
  const [sheet, setSheet] = React.useState(false);
  const types = React.useMemo(() => (setsOf(slide).length ? [] : groupsOf(options)), [slide, options]);
  const TYPES_H = types.length ? 34 : 0;
  const kind = slideKind(slide), about = React.useMemo(() => aboutOf(slide), [slide]);
  React.useEffect(() => { setRoundAbout(about); }, [about]);
  const nat = useNatural(options.map((o) => (pictureKind(o.picture) === "image" ? pictureUrl(base, o.picture) : "")).filter(Boolean));
  const n = options.length;
  /* 🎭 SKINFIT: one press: the sandbox, with this one in your hand. */
  const playIt = (x: Option) => { const r = openAllTakes([x]); if (!r) askRoundFor(slide.id, x.key, true); setSaid(r); };
  const go = React.useCallback((to: number) => {
    setAt((a) => { if (to === a || to < 0 || to >= n) return a; setPrev(a); return to; });
    setSaid("");
  }, [n]);
  /* 📋 QHUB2: and follows the card's letters while it is open. */
  const want = useWantOption((x) => x.want);
  /* 💬 QHUB6 Part 5 (J, 29 Nov 22:54: "dragging my selection … back to the first option after like 3 seconds"): the feed
     re-reads every few seconds and rebuilds `options`; a press is followed once (by its n), not on every re-read. */
  const seenWant = React.useRef(useWantOption.getState().want?.n ?? -1);
  React.useEffect(() => {
    if (!followWant(want, slide.id, seenWant.current)) return;
    seenWant.current = want!.n;
    const to = options.findIndex((o) => o.key === want!.key);
    if (to >= 0) go(to);
  }, [want, slide.id, options, go]);
  const shown = held && prev !== null ? prev : at;
  const o = options[shown];
  /* 🎯 PANELPICKS: the option on screen, for Tweak and the chat line (cleared when the swap view closes). */
  React.useEffect(() => { setShownOption(o ? { id: slide.id, key: o.key, label: o.label } : null); }, [slide.id, o?.key, o?.label]);
  React.useEffect(() => () => setShownOption(null), []);
  /* 🧩 SETPICK 4 Part E item 11 (J, 26 Nov: "middle one being zoomable and movable"): the one in view zooms with the
     wheel (toward the pointer) and moves with a drag; a double-click, 0, or the chip puts it back to fit. A new option
     starts at fit. */
  const [zv, setView] = React.useState({ z: 1, x: 0, y: 0 });
  /* 🎨 ICONS (J, 28 Nov 01:47: "switching options shouldnt zoom me out too"): a swap keeps the zoom and place; only a
     new round starts at fit. */
  React.useEffect(() => { setView({ z: 1, x: 0, y: 0 }); }, [slide.id]);
  const drag = React.useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const zoomAt = (factor: number, cx: number, cy: number) => setView((v) => {
    const z = Math.max(1, Math.min(8, v.z * factor));
    if (z === 1) return { z: 1, x: 0, y: 0 };
    const k = z / v.z;
    return { z, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k };
  });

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
      else if (e.key === "+" || e.key === "=") setView((v) => ({ ...v, z: Math.min(8, v.z * 1.25) }));
      else if (e.key === "-") setView((v) => (v.z / 1.25 <= 1 ? { z: 1, x: 0, y: 0 } : { ...v, z: v.z / 1.25 }));
      else if (e.key === "0") setView({ z: 1, x: 0, y: 0 });
      else if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "PageUp" || e.key === "PageDown") { /* swallowed: no stepping rounds behind the view */ }
      else used = false;
      if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === " " || e.code === "Space") {
        /* 🎯 PANELPICKS (J, 29 Nov: "buttons dont work"): letting go of Space always ends the flick, even in a field,
           or a Space pressed before the focus moved left "held" on and every letter showed the old option. */
        setHeld(false);
        const t = e.target as HTMLElement | null;
        if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
        e.preventDefault(); e.stopImmediatePropagation();
      }
    };
    const lost = () => setHeld(false);
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", lost);
    return () => { window.removeEventListener("keydown", down, true); window.removeEventListener("keyup", up, true); window.removeEventListener("blur", lost); };
  }, []);

  /* 🧩 SETPICK 3: the answer line. `staged`: the pictures J added to his answer and has not sent yet, in the order added. */
  const [staged, setStaged] = React.useState<string[]>([]);
  const [line, setLine] = useDraft(`swap:${slide.id}:line`);
  const linePics = usePromptPictures(line, setLine, `swap:${slide.id}:line`);
  const round = slide.kind === "round" ? slide.r : null;
  const saved = round ? round.sets.flatMap((x) => chosenKeys(x)) : [];
  const canAdd = !!round && !!onAnswer && !!o;
  const add = () => { if (o) { setStaged((k) => (k.includes(o.key) ? k.filter((x) => x !== o.key) : [...k, o.key])); setSaid(""); } };
  const sendAnswer = async () => {
    if (busy || !round || !onAnswer || !staged.length) return;
    const picks: Record<string, string[]> = {};
    for (const k of staged) { const set = setOf(round, k); if (set) picks[set.key] = [...(picks[set.key] ?? []), k]; }
    setBusy(true);
    const r = await onAnswer(slide, picks, line.trim());
    setBusy(false);
    if (/^Not/.test(r)) { setSaid(r); return; }
    const late = await sendPicturesAfter(linePics, slide.chat?.id ?? slide.id, `Pictures with J's answer to "${slide.title}" (${staged.map((k) => k.toUpperCase()).join(" + ")}): ${line.trim()}`);
    setSaid(late || r || `Sent ${staged.map((k) => k.toUpperCase()).join(" + ")}.`); setStaged([]); setLine("");
  };
  const chat = slide.chat, tone = chat ? STATE_COLOUR[chat.state] : "rgba(255,255,255,.4)";
  const choose = async () => {
    if (busy || !o) return;
    setBusy(true);
    const r = await onChoose(slide, o.key);
    setBusy(false);
    setSaid(r || `Chose ${o.key.toUpperCase()}.`);
  };
  /* 💬 QHUB4 Part 2 (J, 29 Nov: "make it multi selectable"): a question's Choose adds to J's picks (shared with the chat card); one key sends them all. */
  const multi = slide.kind === "question" && slide.d.multi !== false;
  const heldPicks = usePicks();
  const picks = heldPicks.id === slide.id ? heldPicks.keys : [];
  const sendPicks = async () => {
    if (busy || !picks.length) return;
    const answer = picksAnswer(picks, options.map((x) => x.key));
    setBusy(true);
    const r = await onChoose(slide, answer);
    setBusy(false);
    clearPicks();
    setSaid(r || `Chose ${answer.toUpperCase()}.`);
  };
  const tweak = async () => {
    const w = words.trim();
    if (busy || !w || !o) return;
    setBusy(true);
    /* 💬 QHUB6 Part 5 (J, 30 Nov 00:56: "i already answered this question with a tweak why am i still seeing it"): a
       question's Tweak is its answer (saved, and the question leaves); a round's goes to its chat as a note. */
    const r = slide.kind === "question"
      ? await onChoose(slide, tweakAnswer(o.key, o.label, w))
      : await send(`${HELPER_ORIGIN}/lanes/press`, { kind: "note", target: slide.id, text: tweakAnswer(o.key, o.label, w) });
    const late = r ? "" : await sendPicturesAfter(tweakPics, slide.chat?.id ?? slide.id, `Pictures with J's tweak of ${o.key.toUpperCase()} on "${slide.title}": ${w}`);
    setBusy(false);
    if (r || late) { setSaid(r || late); if (r) return; }
    setWords(""); setTweaking(false); setSaid(`Tweak for ${o.key.toUpperCase()} saved as your answer.`);
    if (slide.kind === "question") onClose();
  };

  /* 💬 QHUB6 (J, 29 Nov 19:02: "the differences … exemplified better while im going through a view … the outline new
     updates glow and thers a small explanation"): what the option in view does that the others don't, glowing. */
  const dif = React.useMemo(() => (o ? diffOf(options, o.key) : []), [options, o]);
  React.useEffect(() => { publishTakes(options); }, [options]);
  /* 💬 QHUB5 (J, 29 Nov: "a console above or below explaining the exactly what the coordinator wants to know from me"). */
  const asks = askLines(slide.kind === "question"
    ? { who: chat?.code || chat?.name || slide.who, question: slide.d.question, what: slide.d.what, why: slide.d.why, how: slide.d.how }
    : { who: chat?.code || chat?.name || slide.who, question: slide.title },
    o ? { key: o.key, label: bareLabel(o), desc: o.desc, model: !!modelTake(o, HELPER_ORIGIN) } : null, slide.kind === "question" ? multi : null);
  /* ⭐ RATEPLUS: Pick is one key of the strip; the rating stands at the picture's side. */
  const pickQ = o ? rateKey(slide, o) : "", picked = useVerdicts((s) => (o ? s.all[pickQ]?.[o.key]?.level === "pick" : false));
  const pickIt = async () => {
    if (busy || !o) return;
    setBusy(true);
    const why = await sendVerdict(pickQ, o.key, "pick", "", { answer: false, tags: tickedOf(useTicked.getState().all, pickQ, o.key) });
    /* 🗳 ROUNDTIDY2 (J, 10 Dec: "when i like an attempt i cant even click pick because it sends immedaitely … and takes away
       the question"): on a round a Pick joins the answer line; Send sends it. */
    if (why) { setBusy(false); setSaid(why); return; }
    if (canAdd) { setBusy(false); setStaged((x) => (x.includes(o.key) ? x : [...x, o.key])); setSaid(`${o.key.toUpperCase()} is on your answer: Send when you are ready.`); return; }
    const r = await onChoose(slide, slide.kind === "question" ? pickAnswer(o.key, "") : o.key);
    setBusy(false); setSaid(r || `Chose ${o.key.toUpperCase()}.`);
  };
  const btn: React.CSSProperties = { flex: "none", whiteSpace: "nowrap", height: 28, padding: "0 12px", borderRadius: 7, fontSize: 12, fontWeight: 700, color: INK, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.28)", fontFamily: mono, cursor: "pointer" };
  const view = (
    <div data-swap={slide.id} data-swap-in-stage={inStage ? "1" : undefined} data-swap-at={options[at]?.key ?? ""} data-swap-shown={o?.key ?? ""} data-swap-held={held ? "1" : "0"} role="dialog" aria-modal="true" aria-label={`${slide.title}, full screen`}
      className={inStage ? "absolute inset-0" : "fixed inset-0"} style={{ zIndex: inStage ? 6 : 2147483646, background: inStage ? "transparent" : "#06030c", color: INK, fontFamily: mono, textShadow: "none" }} onWheel={(e) => e.stopPropagation()}>
      {/* 📄 PAPERVIEW2 (J, 4 Dec: "even the questions i want over the nebula"): full screen stands on the workspace ground; in the stage the board already has it. */}
      {inStage ? null : <Workspace />}
      {/* 📋 QHUB (J, 29 Nov: "i cannot switch options"): the options not in view stay hidden inside too, or live and clip options all showed at once. */}
      {/* 🎨 ICONS: on the board, the round's grid, bar and words step out of sight while one picture is singled out. */}
      {inStage ? <style data-swap-veil="">{"[data-slide-main] *{visibility:hidden}[data-swap-in-stage],[data-swap-in-stage] *{visibility:visible}[data-swap-in-stage] [data-on='0'],[data-swap-in-stage] [data-on='0'] *{visibility:hidden}"}</style> : null}
      {/* Every picture laid out at once, only the one in view shown: the swap is instant and nothing moves. */}
      {/* 🧩 SETPICK 3 (J: "zoomed images … should atleast have a slim border on the left and right side"): the picture
          never reaches the sides, carries a slim edge left and right in its chat's colour, and stops above the answer line. */}
      <div ref={consoleRef} data-swap-console="" role="status" aria-label="What the chat wants to know" className="absolute flex flex-col"
        style={{ left: SIDE, right: SIDE, top: inStage ? 4 : 8, zIndex: 2, gap: 2, padding: "7px 12px", borderRadius: 9, background: "rgba(10,6,18,.94)", border: `1px solid ${tone}`, fontSize: 13, lineHeight: 1.35, color: SOFT, visibility: "visible" }}>
        <div className="flex min-w-0 items-center" style={{ gap: 7 }}>
          <KindChip kind={kind} />
          <div data-swap-console-line="ask" className="min-w-0 truncate" title={asks[0]} style={{ color: INK, fontWeight: 800, fontSize: 14.5 }}>{asks[0]}</div>
          <AskAge at={askTime(slide)} tone={tone} />
          <button type="button" data-swap-console-more="" aria-expanded={wordy} title={wordy ? "Fold the words" : "Every word of this question"} onClick={() => setWordy((v) => !v)} style={{ marginLeft: "auto", flex: "none", height: 20, padding: "0 8px", borderRadius: 6, fontSize: 11, fontWeight: 800, color: "#fff", background: wordy ? `${tone}` : "rgba(255,255,255,.1)", border: `1px solid ${tone}`, cursor: "pointer" }}>{wordy ? "Less ▴" : "All ▾"}</button>
        </div>
        {o ? <div data-swap-console-line="option" className="min-w-0 truncate" title={asks[asks.length - (slide.kind === "question" ? 2 : 1)]}><b style={{ color: INK }}>{o.key.toUpperCase()} · {bareLabel(o)}</b>{dif.length ? <span data-swap-diff={o.key} style={{ color: "#ffd479" }}> · {dif.map((d) => d.says).join(" · ")}</span> : o.desc ? ` · ${o.desc}` : ""}</div> : null}
        <QuestionRow line />
        {wordy ? (
          <div data-swap-console-all="" style={{ position: "absolute", left: -1, right: -1, top: "100%", marginTop: 4, maxHeight: "46vh", overflowY: "auto", padding: "8px 12px", borderRadius: 9, background: "rgba(10,6,18,.98)", border: `1px solid ${tone}`, zIndex: 5 }}>
            {asks.map((l, i) => <div key={i} style={{ marginTop: i ? 5 : 0, overflowWrap: "anywhere", ...(i === 0 ? { color: INK, fontWeight: 800 } : null) }}>{l}</div>)}
            {o && dif.length ? <DiffNote key={o.key} what={o.key.toUpperCase()} says={dif.map((d) => d.says)} /> : null}
          </div>
        ) : null}
      </div>
      <div ref={stage} data-swap-stage="" data-swap-zoom={zv.z.toFixed(2)} className="absolute overflow-hidden" style={{ left: SIDE, top: consoleSize.h ? consoleSize.h + (inStage ? 10 : 16) : 0, right: SIDE + (o ? RAIL_W + 8 : 0), bottom: STRIP_H + ANSWER_H + TYPES_H, cursor: zv.z > 1 ? (drag.current ? "grabbing" : "grab") : "zoom-in", touchAction: "none" }}
        onWheel={(e) => { const r = e.currentTarget.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); }}
        onDoubleClick={() => setView({ z: 1, x: 0, y: 0 })}
        onPointerDown={(e) => { if (zv.z <= 1 || e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { px: e.clientX, py: e.clientY, x: zv.x, y: zv.y }; }}
        onPointerMove={(e) => { const d = drag.current; if (d) setView((v) => ({ ...v, x: d.x + e.clientX - d.px, y: d.y + e.clientY - d.py })); }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <div data-swap-pan="" className="absolute inset-0" style={{ transform: `translate(${zv.x - (sheet ? SHEET_W / 2 : 0)}px, ${zv.y}px) scale(${zv.z})`, transformOrigin: "50% 50%", transition: drag.current ? "none" : "transform .12s ease-out" }}>
        <style>{DIFF_GLOW_CSS}</style>
        {size.w > 0 && o ? (() => {
          const x = o, kind = pictureKind(x.picture), src = kind ? pictureUrl(base, x.picture) : "";
          const a = shapeOf(nat[src], x.crop), w = Math.floor(Math.min(size.w, size.h * a)), h = Math.floor(w / a);
          return <DiffBoxes key={`b:${x.key}`} parts={dif} left={Math.round((size.w - w) / 2)} top={Math.round((size.h - h) / 2)} w={w} h={h} />;
        })() : null}
        {size.w > 0 ? options.map((x, i) => {
          const kind = pictureKind(x.picture), src = kind ? pictureUrl(base, x.picture) : "", on = i === shown;
          const a = shapeOf(nat[src], x.crop), w = Math.floor(Math.min(size.w, size.h * a)), h = Math.floor(w / a);
          /* 🎨 ICONS (J, 28 Nov 01:45: "the black bars are problematic put the image in the workspace"): on the board the
             picture sits on the workspace like any part, no bars or black behind it; full screen keeps its slim edges. */
          const placed: React.CSSProperties = { position: "absolute", left: Math.round((size.w - w) / 2), top: Math.round((size.h - h) / 2), visibility: on ? "visible" : "hidden", ...(inStage ? { background: "transparent", boxShadow: "0 8px 30px rgba(0,0,0,.45)" } : { boxShadow: `-2px 0 0 ${tone}, 2px 0 0 ${tone}` }) };
          /* 🗳 ROUNDTIDY2 (J, 10 Dec: "i dont want to see this version of the image only the fully rendered rotatable animation
             models"): an option with a model take shows the model playing its clip; 🏠 HOMEHUB3: the camera is locked to its
             body (no orbit), a drag turns it, a double-click puts the shot back, Overhead is in the strip. One model
             at a time (the shown option), so the views never run out of drawing contexts. */
          const take = modelTake(x, HELPER_ORIGIN);
          /* 🎭 SKINFIT (J, 12 Dec: "wont be rating some of the guns … until i have them in proper first person view examples and
             third"): a thing that is held shows by itself, in your hands and on you. */
          if (take && on && three && heldKind(take.name, take.url)) return <div key="held" data-swap-held-view={x.key} data-on="1" style={{ position: "absolute", left: 0, top: 0, width: size.w, height: size.h }}><HeldView url={take.url} name={take.name} clip={new Set(options.map((y) => y.clip ?? "")).size > 1 ? x.clip : undefined /* only a round of moves opens on its own move; a round of looks goes through them all */} part={partFile(take.url)} label={`${x.key.toUpperCase()} ${bareLabel(x)}`} onPlay={() => playIt(x)} style={{ width: "100%", height: "100%" }} /></div>;
          if (take) return on ? <div key={x.key} data-swap-model-view={x.key} data-on="1" style={{ ...placed, /* ⭐ RATEPLUS: a model has no picture's shape to keep: it gets the whole room, not a box cut out of it */ left: 0, top: 0, width: size.w, height: size.h, background: "rgba(0,0,0,.35)", borderRadius: 6 }}><LockedView id={`swap:${x.key}`} url={take.url} wants={[x.clip ?? ""]} w={Math.floor(size.w)} h={Math.floor(size.h)} view={camView} sky={false} label={`${x.key.toUpperCase()} ${x.label}`} /></div> : null;
          return <LiveOption key={x.key} part={liveOf(slide)} variant={x.variant} w={w} h={h} attrs={{ "data-swap-live": x.key, "data-on": on ? "1" : "0" }} style={placed}
            fallback={(() => { const pic = <Pic src={src} kind={kind} crop={x.crop} w={w} h={h} title={`${x.key.toUpperCase()} ${x.label}`} plain={{ key: x.key, label: x.label, desc: x.desc }} attrs={{ "data-swap-picture": x.key, "data-on": on ? "1" : "0" }} style={placed} />;
              const r = roundOfSlide(slide);
              return r && on ? <ClipOption round={r} optionKey={x.key} picture={x.picture} file={clips[x.key]} w={w} h={h} attrs={{ "data-swap-clip": x.key, "data-on": on ? "1" : "0" }} style={placed} fallback={pic} /> : pic; })()} />;
        }) : null}
        </div>
        {zv.z > 1 ? <button type="button" data-swap-zoom-reset="" title="Back to fit (0, or a double-click)" onClick={() => setView({ z: 1, x: 0, y: 0 })} onPointerDown={(e) => e.stopPropagation()}
          className="absolute right-2 top-2 rounded-full font-bold" style={{ padding: "2px 10px", fontSize: 11.5, color: "#04121c", background: "#fff", border: 0 }}>{Math.round(zv.z * 100)} % · fit</button> : null}
      </div>
      {o && consoleSize.h ? <RateRail key={`${slide.id}:${o.key}`} question={rateKey(slide, o)} option={o.key} label={bareLabel(o)} desc={o.desc} kind={kind} about={about} disabled={busy} onOpen={setSheet}
        see={hasTakes([o]) ? <div className="flex items-center" style={{ gap: 5 }}><span style={{ color: SOFT, fontSize: 11 }}>See it in your hands first</span><button type="button" data-rate-see="sandbox" title="Opens the round in the sandbox, with this one on the anvil: first person, behind, and in front" onClick={() => { const r = openAllTakes([o]); askRoundFor(slide.id, o.key); setSaid(r); }} style={{ ...modelKey, marginLeft: "auto" }}>▶ Sandbox</button></div> : null}
        style={{ zIndex: 3, visibility: "visible", right: SIDE, top: consoleSize.h + (inStage ? 10 : 16), bottom: STRIP_H + ANSWER_H + TYPES_H + 4 }} /> : null}
      {types.length ? <div data-swap-types="" className="absolute flex items-center" style={{ left: SIDE, right: SIDE, bottom: STRIP_H + ANSWER_H, height: TYPES_H, visibility: "visible" }}><TypeTabs groups={types} on={(o && groupOf(types, o.key)?.name) || ""} onPick={(name) => { const k = types.find((g) => g.name === name)?.options[0]?.key; const i = options.findIndex((x) => x.key === k); if (i >= 0) { setHeld(false); go(i); } }} /></div> : null}
      {/* 🧩 SETPICK 3 (J: "above the bottom bar I should see my answer chosen be added to a dedicated line that has the
          icon of the chat its going to"): what is chosen, as chips after the chat's icon, and J's own line about it. */}
      <form data-swap-answer="" data-swap-answer-to={chat?.id ?? ""} className="absolute flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void sendAnswer(); }}
        style={{ left: 0, right: 0, bottom: STRIP_H, height: ANSWER_H, padding: "0 10px", background: "rgba(10,6,18,.96)", borderTop: `1px solid ${tone}`, fontSize: 12.5 }}>
        <span data-swap-answer-chat="" className="inline-flex shrink-0 items-center gap-1.5 rounded-full" title={chat ? `Your answer goes to ${chat.code || chat.name}` : "Your answer"} style={{ height: 24, padding: "0 9px 0 4px", border: `1px solid ${tone}`, color: "#fff", fontWeight: 800 }}>
          <span data-swap-answer-icon="" aria-hidden className="inline-flex items-center justify-center" style={{ fontSize: 14, lineHeight: 1, padding: "2px 3px", borderRadius: 6, background: "rgba(255,255,255,.86)" }}>{(chat?.emoji ?? "").trim() || "💬"}</span>
          {chat?.code || slide.who}
        </span>
        {saved.map((k) => <span key={`s:${k}`} data-swap-answer-chip={k} data-saved="1" className="inline-flex shrink-0" title="Saved as your answer"><Chip kind="ask" ink="#3dffae">{`${k.toUpperCase()} ✓`}</Chip></span>)}
        {staged.map((k, i) => (
          <React.Fragment key={`a:${k}`}>
            {i ? <span aria-hidden style={{ color: SOFT }}>+</span> : null}
            <button type="button" data-swap-answer-chip={k} data-saved="0" title="Take it off your answer" onClick={() => setStaged((x) => x.filter((y) => y !== k))} className="inline-flex shrink-0" style={{ padding: 0, border: 0, background: "transparent", cursor: "pointer" }}><Chip kind="ask">{`${k.toUpperCase()} ✕`}</Chip></button>
          </React.Fragment>
        ))}
        {canAdd ? (
          <>
            <input data-swap-answer-line="" aria-label="A line about this choice" placeholder={staged.length ? (staged.length > 1 ? "A line about these two: combine them, or both win…" : "A line about this choice…") : "＋ Add a picture to your answer; add two to combine them or choose both"} value={line} disabled={!staged.length} onChange={(e) => setLine(e.target.value)} {...linePics.field}
              style={{ flex: 1, minWidth: 0, height: 26, padding: "0 10px", borderRadius: 7, border: "1px solid rgba(255,255,255,.24)", background: "rgba(0,0,0,.6)", color: "#fff", font: `12px ${mono}` }} />
            {linePics.row}
            <button type="submit" data-swap-answer-send="" disabled={busy || !staged.length} style={{ ...btn, height: 26, color: "#04121c", background: "#fff", borderColor: "#fff", fontWeight: 900, opacity: busy || !staged.length ? 0.45 : 1 }}>Send{staged.length ? ` ${staged.map((k) => k.toUpperCase()).join(" + ")}` : ""}</button>
          </>
        ) : <span className="flex-1" />}
      </form>
      <div data-swap-strip="" className="absolute flex items-center gap-2" style={{ left: 0, right: 0, bottom: 0, height: STRIP_H, padding: "0 10px", background: "rgba(10,6,18,.96)", borderTop: "1px solid rgba(255,255,255,.14)", fontSize: 12.5 }}>
        <div data-swap-letters="" className="flex min-w-0 gap-1" style={{ flex: "0 1 auto", overflowX: "auto", scrollbarWidth: "thin" }}>
          {options.map((x, i) => (o && types.length && !groupOf(types, o.key)?.options.includes(x) ? null :
            <button key={x.key} type="button" data-swap-letter={x.key} aria-pressed={i === shown} title={x.label} onClick={() => { setHeld(false); go(i); }} onMouseEnter={() => { setHeld(false); go(i); /* ❓ QFIX item 2: pointing swaps the picture only; the model view opens on a press. */ }}
              style={{ ...btn, minWidth: 32, padding: "0 6px", fontWeight: 900, ...(i === shown ? { color: "#04121c", background: "#fff", borderColor: "#fff" } : null) }}>{x.key.toUpperCase()}</button>
          ))}
        </div>
        <span data-swap-label="" className="min-w-0 truncate" style={{ flex: tweaking ? "0 1 auto" : 1 }}>{o?.set ? <span data-swap-set={o.set} style={{ color: SOFT }}>{setsOf(slide).find((x) => x.key === o.set)?.label} · </span> : null}<b>{o?.key.toUpperCase()}</b> {o ? bareLabel(o) : ""}{o?.chosen ? <span data-swap-chosen="" style={{ color: "#3dffae" }}> · ✓ chosen</span> : null}{held ? <span style={{ color: SOFT }}> · held</span> : null}</span>
        {tweaking ? (
          <form className="flex min-w-0 flex-1 gap-1" onSubmit={(e) => { e.preventDefault(); void tweak(); }}>
            <input data-swap-tweak-words="" autoFocus aria-label={`Tweak ${o?.key.toUpperCase()}`} placeholder={`Tweak ${o?.key.toUpperCase()}: what to change…`} value={words} onChange={(e) => setWords(e.target.value)} {...tweakPics.field}
              style={{ flex: 1, minWidth: 0, height: 28, padding: "0 10px", borderRadius: 7, border: "1px solid rgba(255,255,255,.3)", background: "rgba(0,0,0,.6)", color: "#fff", font: `12px ${mono}` }} />
            {tweakPics.row}
            <button type="submit" data-swap-tweak-send="" disabled={busy || !words.trim()} style={{ ...btn, opacity: busy || !words.trim() ? 0.5 : 1 }}>Send</button>
          </form>
        ) : null}
        {said ? <span data-swap-said="" role="status" className="truncate" style={{ maxWidth: 320, color: /^Not/.test(said) ? "#ffc9c9" : "#b8f5c8" }}>{said}</span> : null}
        {o && modelTake(o, HELPER_ORIGIN) ? <button type="button" data-swap-model={o.key} title="This option in the model view (pause and slider)" onClick={() => setSaid(openTake(o))} style={modelKey}>▶ Model view</button> : null}
        {o && heldKind(o.model ?? "", modelTake(o, HELPER_ORIGIN)?.url ?? "") && modelTake(o, HELPER_ORIGIN) ? <button type="button" data-swap-three={three ? "1" : "0"} aria-pressed={three} title={three ? "The model by itself, large" : "By itself, in your hands and on you"} onClick={() => setThree(!three)} style={{ ...modelKey, background: three ? "#46e6ff" : "#ffd479" }}>✋ {three ? "Three views" : "In your hands"}</button> : null}
        {o && modelTake(o, HELPER_ORIGIN) && !(three && heldKind(o.model ?? "", modelTake(o, HELPER_ORIGIN)!.url)) ? <OverheadKey view={camView} onView={setCamView} style={{ flex: "none" }} /> : null}
        {/* ⭐ RATEPLUS (J, 12 Dec, on the ten pips here: "this ends up covering my tweak button"): the strip keeps Pick alone; the rating is the rail. */}
        {o && !multi ? (
          <span data-swap-verdict={o.key} className="shrink-0"><button type="button" data-verdict-button="pick" data-swap-choose={o.key} aria-pressed={picked} disabled={busy} title={`Pick ${o.key.toUpperCase()}`} onClick={() => void pickIt()} style={{ ...btn, fontWeight: 900, color: picked ? "#04140b" : "#3dffae", background: picked ? "#3dffae" : "rgba(61,255,174,.1)", borderColor: "#3dffae" }}>{picked ? "✓ Picked" : "Pick"}</button></span>
        ) : <button type="button" data-swap-choose={o?.key ?? ""} aria-pressed={multi && o ? picks.includes(o.key) : undefined} disabled={busy} onClick={() => (multi ? o && flipPick(slide.id, o.key) : void choose())} style={{ ...btn, color: "#04121c", background: multi && o && picks.includes(o.key) ? "#3dffae" : "#fff", borderColor: "#fff", fontWeight: 900 }}>{multi ? `${o && picks.includes(o.key) ? "✓ Picked" : "＋ Pick"} ${o?.key.toUpperCase() ?? ""}` : `Choose ${o?.key.toUpperCase()}`}</button>}
        {multi && picks.length ? <button type="button" data-swap-send-picks={picksAnswer(picks, options.map((x) => x.key))} disabled={busy} onClick={() => void sendPicks()} style={{ ...btn, color: "#04140b", background: "#3dffae", borderColor: "#3dffae", fontWeight: 900 }}>Choose {picksAnswer(picks, options.map((x) => x.key)).toUpperCase()}</button> : null}
        {canAdd ? <button type="button" data-swap-add={o?.key ?? ""} aria-pressed={!!o && staged.includes(o.key)} disabled={busy} onClick={add} title="Put this picture on your answer line, to choose two or combine them" style={{ ...btn, ...(o && staged.includes(o.key) ? { color: "#04121c", background: "#3dffae", borderColor: "#3dffae" } : null) }}>{o && staged.includes(o.key) ? `✓ ${o.key.toUpperCase()} added` : `＋ Add ${o?.key.toUpperCase()}`}</button> : null}
        <button type="button" data-swap-tweak={o?.key ?? ""} aria-pressed={tweaking} onClick={() => setTweaking((t) => !t)} style={btn}>Tweak</button>
        <label data-swap-first={first ? "on" : "off"} className="flex items-center gap-1" title="Every round you open comes straight to this view" style={{ flex: "none", whiteSpace: "nowrap", fontSize: 11, color: SOFT, cursor: "pointer" }}>
          <input type="checkbox" checked={first} onChange={(e) => { setFirst(e.target.checked); keepFirst(e.target.checked); }} /> One at a time
        </label>
        <button type="button" data-swap-close="" aria-label={inStage ? "Back to the grid (Esc)" : "Leave full screen (Esc)"} title={inStage ? "Back to the grid (Esc)" : "Leave (Esc)"} onClick={onClose} style={{ ...btn, ...(inStage ? { padding: "0 10px" } : { width: 30, padding: 0 }) }}>{inStage ? "▦ Grid" : "✕"}</button>
      </div>
    </div>
  );
  return inStage ? view : createPortal(view, document.body);
}

/** 💬 QHUB6: the parts of the option in view that differ, outlined and glowing on its picture (from `diff[].box`). */
function DiffBoxes({ parts, left, top, w, h }: { parts: DiffPart[]; left: number; top: number; w: number; h: number }) {
  const boxed = parts.filter((p) => p.box);
  if (!boxed.length) return null;
  return <>{boxed.map((p, i) => { const [bx, by, bw, bh] = p.box!; return (
    <div key={i} data-swap-diff-box={i} title={p.says} className="qhub6-diff-glow" style={{ position: "absolute", zIndex: 3, pointerEvents: "none", left: left + bx * w, top: top + by * h, width: bw * w, height: bh * h, borderRadius: 6, border: "2px solid #ffd479" }}>
      <span style={{ position: "absolute", left: 0, top: "100%", marginTop: 3, maxWidth: 260, padding: "2px 7px", borderRadius: 6, fontSize: 11.5, fontWeight: 700, color: "#1c1404", background: "#ffd479", whiteSpace: "normal" }}>{p.says}</span>
    </div>
  ); })}</>;
}
