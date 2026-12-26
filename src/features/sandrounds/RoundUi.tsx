"use client";
/**
 * 🧱 SANDROUNDS (J, 12 Dec 2026): every round in the one sandbox.
 *
 *   the bar      above the anvil: ◂ question ▸, ◂ option ▸, the grid, Pick, Give, and the person's own line
 *   the cards    beside the model, each a little moving picture with a line to its part ("i need little cards extending to
 *                show that better instead of this fat text chunk … dynamic explanation inforgraph cards put aside my model").
 *                ◂ ▸ on a card puts another option's quality on this model; its letter pins it for every option; × closes it
 *   the marks    each option keeps its own, laid again when it comes back
 *   the rating   ⭐ RATEPLUS: up the right side, 1 to 10, with the scales, the reasons and each part on its sheet, and the
 *                ways to hold it first (J: "wont be rating some of the guns … until i have them in proper first person view")
 *   the kind     which kind of question it is; a press shows only the next kind. A round of several types shows one at a time
 */
import { nextReview } from "@/features/verdict/reviewOrder";
import { isScore, levelOfScore, scoreColour } from "@/features/verdict/verdictRules";
import { publish } from "@/core/toasts/store";
import * as React from "react";
import { Button } from "@/core/ui";
import { useSandUi } from "@/features/hub/sandui/sandStore";
import { useLive } from "@/features/agents/feed";
import { isOpen } from "@/features/agents/lanes";
import * as THREE from "three";
import { Hand, LayoutGrid, DoorOpen, Pause, Play as PlayIcon, ChevronLeft, ChevronRight, Columns3, Eye, Grid3x3, HandHelping, PersonStanding, UserRound, Volume2, X } from "lucide-react";
import type { ModelStage } from "@/features/models/viewer";
import type { Mark3d } from "@/features/markup/model/session";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { aboutOf, optionsOf, rateKey, slideKind } from "@/features/agents/RoundSwap";
import { modelTake } from "@/features/agents/shownOption";
import { LayoutChoice, useReviewLayout } from "./ReviewLayout";
import type { Slide } from "@/features/agents/manager";
import { submitRound } from "@/features/models/deskstore";
import { SendRound } from "@/features/verdict/SendRound";
import { keysTaken, rateByKey, rateKeyOf } from "@/features/rounds/rateKeys";
import { chooseIn, sameUrl, useSlides } from "@/features/hub/sandui/Questions";
import { useAnvil } from "@/features/models/anvil/store";
import { QUALITIES, hasQuality, mixed, pageOf, partName, roundNote, sayQuality, shortNew, wrap as turn, type Feel, type Mix, type Quality } from "./rules";
import type { StandItem } from "./stand";
import { KINDS, KIND, bareLabel, groupOf, groupsOf, type Kind } from "@/features/rounds/rateRules";
import { setRoundAbout } from "@/features/rounds/rates";
import { RAIL_W, SHEET_W, RateRail } from "@/features/rounds/RateRail";
import { TypeTabs } from "@/features/rounds/TypeTabs";
import { spawnAsk } from "@/features/models/spawn";
import { freeCroc } from "./scene";
import { IconGrid, PictureRound } from "./Board";
import { closeRound, keepMarksOf, met, markKey, openCards, pressMix, setThree, shutCard, useSandRounds } from "./store";
import { setCharge } from "@/features/play/charge";
import { HeldView } from "@/features/models/held/HeldViewLazy";
import { GunTune } from "@/features/models/held/GunTune";
import { InHandPartRateOverlay, useInHandParts } from "@/features/play/InHandPartRateOverlay";
import { carried, keepCarried, usePartRates } from "@/features/models/held/partRates";
import { keepRates, ratesOf, useRates } from "@/features/rounds/rates";
import { setPart } from "@/features/rounds/rateRules";
import { setDraft, useDrafts } from "@/features/verdict/drafts";
import { useVerdicts } from "@/features/verdict/verdictStore";
import { SlidersHorizontal } from "lucide-react";
import { heldKind, isHeldRound, partFile } from "@/features/models/held/fit";
import { equipInSandbox, modelItem } from "@/features/play/inventory";
import { frameLoop, viewInterval } from "@/core/lib/atRest";
import { heldTarget } from "./heldRate";
import { shouldAutoGreet } from "@/features/creatures/giant";
import { useFloatModels } from "@/features/models/float/store";

/** Low is 4 and under, the anvil's rule (a "bad" score). */
const lowScore = (n?: number) => isScore(n) && levelOfScore(n) === "bad";
/** The ask already told about, so a feed read every few seconds says it once. */
let toldWant = 0;
const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.22)", BG = "rgba(10,8,26,0.94)", NEW = "#46e6ff", MIXED = "#ffd166";
const FONT = "600 11.5px Inter, system-ui, sans-serif";
const NO_MIX: Mix = {};
const key: React.CSSProperties = { height: 24, minWidth: 24, padding: "0 6px", borderRadius: 6, color: "#fff", background: "rgba(255,255,255,.09)", border: `1px solid ${EDGE}`, font: FONT, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4, whiteSpace: "nowrap" };
const stop = { onPointerDown: (e: React.SyntheticEvent) => e.stopPropagation(), onPointerUp: (e: React.SyntheticEvent) => e.stopPropagation(), onWheel: (e: React.SyntheticEvent) => e.stopPropagation() };

/** A slide's options that are models, with what is new on each. */
function itemsOf(s: Slide): StandItem[] {
  const raw = s.kind === "round" ? s.r.options : [];
  return optionsOf(s).flatMap((o) => {
    const t = modelTake(o, HELPER_ORIGIN), r = raw.find((x) => x.key === o.key) as { fresh?: string; feel?: unknown; why?: string; clip?: string; sound?: string } | undefined;
    const words = r?.fresh ?? o.diff?.map((d) => d.says).join(", ") ?? "";
    return t ? [{ key: o.key, label: o.label, name: t.name, url: t.url, words, why: r?.why ?? o.desc, ...(r?.feel ? { feel: r.feel } : {}), ...(o.clip ? { clip: o.clip } : {}), ...(r?.sound ? { sound: r.sound } : {}) }] : [];
  });
}
const plain = (label: string, key: string) => bareLabel({ key, label });

/* ------------------------------------------------------------------------------------------------ the little pictures */

/** One quality as a moving picture, sized by `n` (0..1 of the most in this round). */
function Pic({ q, n, f }: { q: Quality; n: number; f: Feel }) {
  const k = Math.max(0.12, Math.min(1, n)), gun = <path d="M4 15h22v6H14l-2 9H6l1-9H4z" fill="#8b95b5" />;
  const loop = (attr: string, values: string, dur = "1.4s") => <animate attributeName={attr} values={values} dur={dur} repeatCount="indefinite" />;
  const move = (values: string, type = "translate", dur = "1.4s") => <animateTransform attributeName="transform" type={type as "translate"} values={values} dur={dur} repeatCount="indefinite" />;
  let art: React.ReactNode = null;
  if (q === "flash") art = <>{gun}<g transform="translate(27 18)"><polygon points="0,-9 3,-3 12,0 3,3 0,9 -2,3 -5,0 -2,-3" fill="#ffb347">{move(`0;${0.3 + k};0;0`, "scale", "1s")}</polygon><circle r="2.5" fill="#fff6cf">{loop("r", `0;${2 + 3 * k};0;0`, "1s")}</circle></g></>;
  if (q === "slide") art = <><path d="M8 21h18v3H15l-2 8H7z" fill="#6b7595" /><g><rect x="8" y="13" width="24" height="7" rx="1" fill="#cfd8f5" />{move(`0 0;${-7 * k} 0;0 0;0 0`)}</g><path d={`M33 10h${-9 * k}`} stroke={NEW} strokeWidth="1.5" /></>;
  if (q === "shell") art = <>{gun}<rect x="-2" y="-4" width="4" height="8" rx="1" fill="#e0b04c">{move(`16 14;${22 + 6 * k} ${10 - 8 * k};${28 + 10 * k} 30;${28 + 10 * k} 30`)}{loop("opacity", "1;1;1;0")}</rect><path d={`M16 14Q${24 + 5 * k} ${2 - 4 * k} ${28 + 10 * k} 30`} fill="none" stroke="#e0b04c" strokeOpacity=".5" strokeDasharray="2 2" /></>;
  if (q === "bullet") art = <><g transform="translate(-4 0)">{gun}</g><path d="M-5 -2h6l4 2-4 2h-6z" fill="#ffd9a0">{move("26 18;46 18;46 18")}{loop("opacity", "1;0;0")}</path></>;
  if (q === "hammer") art = <><path d="M16 22h22v6H26l-2 8h-7z" fill="#6b7595" /><g transform="translate(16 24)"><g><rect x="-2" y="-14" width="4" height="15" rx="1" fill="#cfd8f5" /><rect x="-6" y="-15" width="8" height="4" rx="1" fill="#cfd8f5" />{move(`${-f.hammer};0;0;${-f.hammer}`, "rotate")}</g></g></>;
  if (q === "kick") art = <g transform="translate(10 8)"><g>{gun}{move(`0 6 20;${-32 * k} 6 20;0 6 20;0 6 20`, "rotate", "1.1s")}</g></g>;
  if (q === "reach") art = <g transform="translate(22 20)">{[0.34, 0.67, 1].map((r, i) => <circle key={r} r={r * 18} fill="none" stroke={NEW} strokeOpacity={r <= k + 0.01 ? 0.9 : 0.15} strokeWidth="1.5">{r <= k + 0.01 ? <animate attributeName="stroke-opacity" values=".2;1;.2" begin={`${i * 0.25}s`} dur="1.4s" repeatCount="indefinite" /> : null}</circle>)}<circle r={18 * k} fill={NEW} fillOpacity=".14" /><circle r="2.5" fill="#fff" /></g>;
  if (q === "volume") art = <g>{Array.from({ length: 7 }, (_, i) => { const on = i < Math.round(k * 7), h = 6 + i * 4; return <rect key={i} x={3 + i * 5.7} y={36 - h} width="4" height={h} rx="1" fill={on ? (i > 4 ? "#ff6b6b" : i > 2 ? MIXED : "#4ff08f") : "rgba(255,255,255,.13)"}>{on ? <animate attributeName="opacity" values="1;.55;1" begin={`${i * 0.06}s`} dur=".9s" repeatCount="indefinite" /> : null}</rect>; })}</g>;
  if (q === "type") {
    /* the shape of the sound: a boom rolls on, a crack is one spike */
    const tail = /boom|deep|tail|heavy/i.test(f.type) ? 0.09 : /crack|sharp|snap/i.test(f.type) ? 0.3 : 0.17, amp = /quiet|silenc|suppress|soft/i.test(f.type) ? 6 : 17;
    const d = Array.from({ length: 40 }, (_, i) => `${i ? "L" : "M"}${2 + i} ${(20 + (i < 4 ? 0 : Math.sin(i * (tail > 0.2 ? 2.6 : 1.5)) * amp * Math.exp(-(i - 4) * tail))).toFixed(1)}`).join("");
    art = <path d={d} fill="none" stroke="#c9a6ff" strokeWidth="1.8" strokeDasharray="120">{loop("stroke-dashoffset", "120;0;0", "1.3s")}</path>;
  }
  return <svg aria-hidden width="44" height="40" viewBox="0 0 44 40" style={{ flex: "none", overflow: "hidden", display: "block" }}>{art}</svg>;
}
const amount = (q: Quality, f: Feel) => (q === "flash" ? f.flash : q === "slide" ? f.slide : q === "shell" ? f.shell : q === "bullet" ? f.bullet : q === "hammer" ? f.hammer : q === "kick" ? f.kick : q === "reach" ? f.reach : q === "volume" ? Math.max(0, f.volume - 120) : 1);

/* ------------------------------------------------------------------------------------------------------------ the page */

type Edges = { left: number; right: number; top: number; bottom: number };
/** The bar's least useful width: with less than this beside the view's own top-right keys, it goes under them. */
const BAR_MIN = 240;
/** Where the Rounds bar may stand so it never covers the keys at the view's top right (Void | Sandbox and the background's
 * dots): before them on their line, or under them in a narrow view. `side`: what is taken at the right, `left` at the left. */
export function roundsBarSpot(el: Edges, keys: readonly (Edges | null | undefined)[], side: number, left: number): { top: number; right: number } {
  const own = Math.max(8, side), up = keys.filter((k): k is Edges => !!k && k.right - k.left > 4 && k.left < el.right && k.right > el.left && k.top < el.top + 60);
  if (!up.length) return { top: 8, right: own };
  const beside = Math.max(own, Math.round(el.right - Math.min(...up.map((k) => k.left)) + 8));
  if (beside === own || el.right - el.left - left - beside - 8 >= BAR_MIN) return { top: 8, right: beside };
  return { top: Math.round(Math.max(...up.map((k) => k.bottom)) - el.top + 6), right: own };
}

type Free = { left: number; right: number; top: number; bottom: number; w: number; h: number };

export function RoundUi({ stage, wrap, mark, mainUrl, marking, marks, right, left }: {
  stage: () => ModelStage | null; wrap: React.RefObject<HTMLDivElement | null>; mark: Mark3d; mainUrl: string; marking: boolean; marks: number; /** taken at the right by the pane, and at the left by the panel icons */ right: number; left: number;
}) {
  const { slides: boardSlides, base } = useSlides();
  const questions = useLive(s => s.lanes.feed?.questions);
  // A model-only decision can lack the thumbnail required by the board strip.
  const slides = React.useMemo(() => {
    const ids = new Set(boardSlides.map(s => s.id));
    return boardSlides.concat((questions ?? []).filter(d => isOpen(d) && !ids.has(d.id) && d.options.some(o => o.glb || o.picture))
      .map(d => ({kind:"question" as const, id:d.id, title:d.question, who:d.about, d})));
  }, [boardSlides, questions]);
  const [collapsed, collapse] = React.useState(false);
  /* 🧹 WAVE22 (J: "remove this its bugging out my othe rmodel view i have opened and focused on"): the bar can be put away (×, a
     small "Rounds" tab brings it back, remembered), and it stands aside by itself while another model view is the one picked:
     no bar over that view, and its keys (← → ↑ ↓, 1-10, Space) are left to it. */
  const [stowed, setStowed] = React.useState(false);
  React.useEffect(() => { try { if (window.localStorage?.getItem("sandrounds:hidden") === "1") setStowed(true); } catch { /* private mode */ } }, []);
  const putAway = (on: boolean) => { setStowed(on); try { window.localStorage?.setItem("sandrounds:hidden", on ? "1" : "0"); } catch { /* private mode */ } };
  const [mine, setMine] = React.useState<string | null>(null);
  React.useEffect(() => { setMine(wrap.current?.closest<HTMLElement>("[data-float-model]")?.dataset.floatModel ?? null); }, [wrap]);
  const away = useFloatModels((s) => { const on = s.selected ?? s.focused; return !!mine && !!on && on !== mine && s.models.some((m) => m.id === on); });
  const aside = React.useRef(false);
  aside.current = away || stowed;
  const previews = useSandUi(s => s.windows.some(w => w.id==="chat-previews"));
  const { open, key: at, view, want, mix: mixes, marks: kept, shut, type: typed, three } = useSandRounds();
  const [icons, setIcons] = React.useState(false), [pic, setPic] = React.useState<string | null>(null), picSlide = pic ? slides.find((s) => s.id === pic) ?? null : null;
  const [only, setOnly] = React.useState<Kind | null>(null);
  const [sheet, setSheet] = React.useState(false);
  useAnvil((s) => s.rev);
  const [, again] = React.useReducer((n: number) => n + 1, 0);
  const [said, setSaid] = React.useState("");
  React.useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(""), 5000); return () => clearTimeout(t); }, [said]);

  const every = React.useMemo(() => slides.map((s) => ({ s, items: itemsOf(s), kind: slideKind(s) })).filter((r) => r.items.length), [slides]);
  const rounds = React.useMemo(() => (only ? every.filter((r) => r.kind === only) : every), [every, only]);
  const kinds = React.useMemo(() => KINDS.filter((k) => every.some((r) => r.kind === k)), [every]);
  const ri = rounds.findIndex((r) => r.s.id === open), round = rounds[ri] ?? null;
  /* the feed is read again every few seconds: the round out stays as it came out */
  const out = React.useRef<{ id: string; all: StandItem[]; items: StandItem[]; title: string; s: Slide } | null>(null);
  /* ⭐ RATEPLUS: of a round with several types of thing, the type the option is in ("" is all of them) */
  const ofType = (id: string, all: StandItem[], k: string) => (useSandRounds.getState().type[id] === "" ? all : groupOf(groupsOf(all), k)?.options ?? all);
  if (!open) out.current = null; else if (round && out.current?.id !== open) out.current = { id: open, all: round.items, items: ofType(open, round.items, at), title: round.s.title, s: round.s };
  const now = out.current, whole = now?.all ?? [], types = React.useMemo(() => groupsOf(whole), [whole]), items = now?.items ?? [], oi = items.findIndex((x) => x.key === at);
  const stand = stage()?.rounds ?? null, cell = open ? stand?.cell(at) ?? null : null;
  const mix = (open && mixes[open]) || NO_MIX;

  /* ---- his marks, kept with each option ---- */
  const laid = React.useRef("");
  const stow = React.useCallback(() => {
    const st = stage(), id = laid.current; laid.current = "";
    if (!id || !st?.anvil) return;
    const [r, k] = [id.slice(0, id.lastIndexOf("/")), id.slice(id.lastIndexOf("/") + 1)];
    keepMarksOf(r, k, { saved: mark.saved(), n: mark.corrections.length, turn: st.anvil.turn.toArray() });
    mark.clear();
  }, [mark, stage]);
  const onAnvil = view === "one" && stand?.shown && stand.where === "anvil" ? `${open}/${at}` : "";
  React.useEffect(() => {
    if (!onAnvil) return;
    const t = window.setTimeout(() => {
      const st = stage(), c = st?.rounds?.shown;
      if (!st?.anvil || !c || c.item.key !== at) return;
      const k = useSandRounds.getState().marks[onAnvil];
      /* marks are laid on the model as it was turned when they were drawn */
      if (k) { st.anvil.turn.fromArray(k.turn as [number, number, number, number]); st.anvil.holder.quaternion.copy(st.anvil.turn); }
      st.anvil.holder.position.copy(st.anvil.top).add(new THREE.Vector3(0, 0.34, 0)); st.anvil.holder.updateMatrixWorld(true);
      mark.setModel({ name: c.item.name });
      if (k) try { mark.restore(k.saved as Parameters<Mark3d["restore"]>[0]); } catch { /* a mark that no longer lays is left out */ }
      laid.current = onAnvil;
      again();
    }, 900);
    return () => window.clearTimeout(t);
  }, [onAnvil, at, mark, stage]);
  React.useEffect(() => { if (laid.current) { const id = laid.current, [r, k] = [id.slice(0, id.lastIndexOf("/")), id.slice(id.lastIndexOf("/") + 1)]; keepMarksOf(r, k, { saved: mark.saved(), n: marks, turn: stage()?.anvil?.turn.toArray() ?? [0, 0, 0, 1] }); } }, [marks, mark, stage]);

  /* ---- what is out ---- */
  const goTo = React.useCallback((id: string, k: string, v: "grid" | "one", dir = 1) => {
    const r = every.find((x) => x.s.id === id), st = stage(); if (!r || !st) return;
    setPic(null); setIcons(false); met.add(st);
    stow(); openCards(); st.roundStand().lit = true; st.roundStand().arriving = false; setWelcome(false);
    const items = ofType(id, r.items, k);
    out.current = { id, all: r.items, items, title: r.s.title, s: r.s };
    setRoundAbout(aboutOf(r.s));
    useSandRounds.setState({ open: id, key: k, view: v });
    const s = st.roundStand(); s.onChange = again;
    const i = Math.max(0, items.findIndex((x) => x.key === k));
    void s.open(id, pageOf(items, i), k, v, dir);
  }, [every, stage, stow]);
  const pickType = (name: string) => {
    if (!open) return;
    const all = name === "", first = all ? at : types.find((g) => g.name === name)?.options[0]?.key;
    useSandRounds.setState((s) => { const type = { ...s.type }; if (all) type[open] = ""; else delete type[open]; return { type }; });
    if (first) goTo(open, first, all ? "grid" : view);
  };
  const show = React.useCallback((k: string, v: "grid" | "one") => {
    const st = stage(), s = st?.rounds, o = out.current; if (!s || !o) return;
    stow();
    // Raising another model on the anvil calls land(), ending Play. Switch
    // the hotbar directly and defer the stand until we return to inspection.
    const choice = o.items.find(x => x.key === k);
    if (v === "one" && choice && st.flyer?.on && st.flyer.play) {
      const pick = modelItem(choice);
      if (pick) {
        if (st.playKit()?.hotbar.held.url !== pick.url) equipInSandbox(st, pick);
        useSandRounds.setState({ key: k, view: v });
        return;
      }
    }
    useSandRounds.setState({ key: k, view: v });
    /* past the twentieth: the next twenty slide in */
    if (!s.cell(k)) void s.open(o.id, pageOf(o.items, o.items.findIndex((x) => x.key === k)), k, v); else s.show(k, v);
    again();
  }, [stage, stow]);
  const shut1 = React.useCallback(() => {
    stow(); stage()?.rounds?.close(); closeRound(); setWelcome(false);
    /* the marks of the sandbox's own model work on it again */
    const st = stage(); if (st?.root) mark.setModel({ name: st.name });
  }, [stow, stage, mark]);
  /* another panel over the view takes this one away for a while: the round stays out; a new view starts with none */
  React.useEffect(() => { const st = stage(); if (useSandRounds.getState().open && !st?.rounds?.id) closeRound(); else if (st?.rounds) st.rounds.onChange = again; return () => stow(); }, [stow, stage]);
  React.useEffect(() => {
    if (!want || Date.now() - want.at > 900_000) return;
    // The group chat asks for an image by id, without model URLs.
    if (want.id && !want.urls.length) {
      if (!previews || !slides.some(s => s.id === want.id)) return;
      useSandUi.getState().close("chat-previews");
      useSandRounds.setState({want:null});
      if (open) shut1();
      setIcons(false);
      setPic(want.id);
      collapse(true);
      return;
    }
    const missing = () => {
      if (toldWant === want.at) return;
      toldWant = want.at;
      publish({ key: "rounds:want", source: "rounds", level: "warn", title: "That model's round is closed", body: "So it isn't on the anvil to rate.", toast: { durationMs: 10_000 } });
    };
    if (!every.length) { if (useLive.getState().lanes.feed) missing(); return; }
    const has = (r: { items: StandItem[] }, u: string) => r.items.some((x) => sameUrl(x.url, u));
    /* the round that holds most of the takes asked for (two rounds may show the same file) */
    const named = want.id ? every.find((r) => r.s.id === want.id) : undefined;
    const best = named ? { r: named, n: 1 } : every.map((r) => ({ r, n: want.urls.filter((u) => has(r, u)).length / Math.max(r.items.length, want.urls.length) })).sort((a, b) => b.n - a.n)[0];
    if (!best?.n) { missing(); return; }
    const first = best.r.items.find((x) => x.key === want.key) ?? best.r.items.find((x) => sameUrl(x.url, want.urls[0]!)) ?? best.r.items[0]!;
    let n = 0;
    const t = window.setInterval(() => {
      const st = stage();
      if (n++ > 120) return window.clearInterval(t);
      if (!st?.world) return;
      window.clearInterval(t);
      useSandRounds.setState({ want: null });
      const grid = !want.play && want.urls.length > 1;
      goTo(best.r.s.id, grid ? best.r.items[0]!.key : first.key, grid ? "grid" : "one");
      if (want.play || (!grid && modelItem(first))) live.current.play(false, first.key);
    }, 250);
    return () => window.clearInterval(t);
  }, [want, every, goTo, stage, slides, previews, open, shut1]);

  /* ---- 🎪 SANDSTAGE (J, 13 Dec: "when i spawn into the sandbox i want to spawn at an angle that automatically moves and
     very slowly and subtly zooms out and is watching all active round models but just well enough that i can click on one") ---- */
  const [welcome, setWelcome] = React.useState(false), [page, setPage] = React.useState(0);
  const EACH = 6, pages = Math.max(1, Math.ceil(every.length / EACH));
  const greet = React.useCallback((p: number) => {
    const st = stage(); if (!st?.world || st.world.water) return;
    const list = every.slice(p * EACH, p * EACH + EACH); if (!list.length) return;
    met.add(st); setPage(p); setWelcome(true);
    const s = st.roundStand(); s.onChange = again;
    void s.arrive(list.map((r) => ({ ...r.items[0]!, round: r.s.id })));
  }, [every, stage]);
  React.useEffect(() => {
    if (open || want || !every.length) return;
    let n = 0;
    const t = window.setInterval(() => {
      const st = stage(); if (n++ > 120 || (st && met.has(st)) || useSandRounds.getState().open || useSandRounds.getState().want) return window.clearInterval(t);
      if (!st?.world || st.world.water || !st.ready() || st.flyer?.on) return;
      if (!shouldAutoGreet(st.name || mainUrl, st.src ?? mainUrl)) { met.add(st); return window.clearInterval(t); }
      window.clearInterval(t); greet(0);
    }, 500);
    return () => window.clearInterval(t);
  }, [open, want, every, greet, stage, mainUrl]);
  /* any key, press or wheel takes the view at once */
  React.useEffect(() => {
    if (!welcome) return;
    const f = () => stage()?.rounds?.endDrift(), o = { capture: true, passive: true } as const;
    for (const k of ["pointerdown", "keydown", "wheel"]) window.addEventListener(k, f, o);
    return () => { for (const k of ["pointerdown", "keydown", "wheel"]) window.removeEventListener(k, f, o); };
  }, [welcome, stage]);
  const letGo = () => { const s = stage()?.rounds, c = s?.cell(at); if (!s || !c) return; const url = freeCroc(c.item.url); if (url !== c.item.url && s.release(at)) { spawnAsk({ name: "rn_croc_r3_t1_kept", url }, ""); setSaid("It lives now: it goes where it likes."); } };
  /* the versions of one round: gun1911b-1, gun1911b-2 … */
  const stem = open?.replace(/-\d+$/, "") ?? "", versions = open ? every.filter((r) => r.s.id.replace(/-\d+$/, "") === stem).sort((a, b) => a.s.id.localeCompare(b.s.id, undefined, { numeric: true })) : [], vi = versions.findIndex((r) => r.s.id === open);

  /* ---- the numbers on the model ---- */
  const feelAt = React.useCallback((k: string) => stage()?.rounds?.cell(k)?.feel ?? null, [stage]);
  const own = cell?.feel ?? null, want1 = own ? mixed(own, mix, feelAt) : null;
  if (cell?.shot && want1) cell.shot.want = want1;
  const feels = stand?.cells.flatMap((c) => (c.feel ? [c.feel] : [])) ?? [];
  const most = (q: Quality) => Math.max(1e-6, ...feels.map((f) => amount(q, f)));
  const shoots = !!cell?.shot?.fireClip();
  const stepQ = (q: Quality, by: number) => {
    if (!open || !own) return;
    const from = mix[q] ?? at, list = items.filter((x) => feelAt(x.key) && hasQuality(q, feelAt(x.key)!)), say = sayQuality(q, feelAt(from) ?? own);
    /* the next option whose number is another one */
    for (let i = 1, p = list.findIndex((x) => x.key === from); i <= list.length; i++) { const x = list[turn(p + by * i, list.length)]!; if (sayQuality(q, feelAt(x.key)!) !== say) { if (x.key === at && mix[q]) pressMix(open, q, mix[q]!); else pressMix(open, q, x.key); window.setTimeout(() => stage()?.rounds?.cell(at)?.shot?.fire(1), 60); return; } }
  };

  /* ---- keys: ← → the option, ↑ ↓ the question ---- */
  /* 🎭 SKINFIT (J, 12 Dec: "until i have them in proper first person view examples and third or playability"): one press and
     it is in your hand, in the sandbox, in your skin; `outside`: seen from behind your shoulder, as F5 does. A thing still on
     its way down to the anvil is waited for. */
  const [, beat] = React.useReducer((n: number) => n + 1, 0);
  const waits = React.useRef(0);
  React.useEffect(() => () => window.clearInterval(waits.current), []);
  const play = React.useCallback((outside: boolean, k?: string) => {
    window.clearInterval(waits.current); let n = 0;
    const round = out.current, choice = round?.items.find(x => x.key === (k ?? at));
    if (!round || !choice) return;
    const pick = modelItem(choice);
    const go = () => {
      const st = stage(), stand = st?.rounds, current = useSandRounds.getState();
      if (round !== out.current || current.open !== round.id || current.key !== choice.key || current.view !== "one")
        return window.clearInterval(waits.current);
      const cell = stand?.cell(choice.key);
      if (n++ > 480 || cell?.bad) { window.clearInterval(waits.current); setSaid("That one did not open, so there is nothing to hold."); return; }
      if (!st || !stand) return;
      if (pick?.kind === "gun") {
        // A pending lift would immediately land the player. Wait for the
        // stand's load, then use the selected file even without a main anvil.
        if (cell && !cell.root) return;
        st.anvil?.leave(false);
        if (!equipInSandbox(st, pick)) return;
        st.flyer?.takeMouse();
      } else if (stand.shown?.item.key !== choice.key || !st.holdItem()) return;
      window.clearInterval(waits.current); setCharge({ view: outside ? "shoulder" : "fp" }); st.wakeFights(); beat();
    };
    waits.current = window.setInterval(go, 250); go();
  }, [stage, at]);
  // The flyer checks the anvil before ADS. A gun often starts pointed
  // directly at it. Keep releases, blur and pointer lock loss on the flyer.
  React.useEffect(() => {
    const aim = (e: PointerEvent) => {
      if (e.button !== 2 || !(e.buttons & 2) || marking) return;
      const st = stage(), f = st?.flyer;
      if (!st || e.target !== st.renderer.domElement || !f?.on || !f.play || f.inventory || f.cursor || !f.kit?.holdsGun()) return;
      e.preventDefault();
      e.stopPropagation();
      f.takeMouse();
      f.kit.use({ x: f.player.x, feet: f.player.y - 1.62, z: f.player.z });
      st.wakeFights();
    };
    window.addEventListener("pointerdown", aim, true);
    window.addEventListener("pointermove", aim, true);
    return () => {
      window.removeEventListener("pointerdown", aim, true);
      window.removeEventListener("pointermove", aim, true);
    };
  }, [stage, marking]);
  const undo = React.useRef<(() => void) | null>(null);
  const live = React.useRef({ step: (_: number) => {}, ask: (_: number) => {}, rate: (_: number) => {}, play: (_: boolean, _k?: string) => {} });
  live.current = {
    play,
    step: (by) => {
      const next = nextReview(items, Math.max(0, oi), by, x => revealLow || !now ? undefined : scoreFor(now.s, x.key));
      if (next) show(next.key, view);
    },
    /* 🎚 RATESEND (J, 14 Dec): 1 to 9 and 0 score the option in view */
    rate: (n) => { if (selectedCard) markPart(selectedCard, n); else if (now && item) rateByKey(partQ,item.key,n); },
    ask: (by) => { const r = rounds[turn(ri < 0 ? 0 : ri + by, rounds.length)]; if (r) goTo(r.s.id, r.items[0]!.key, open ? view : "grid", by); },
  };
  React.useEffect(() => {
    if (!open || pic || icons) return;
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
      if (e.altKey || stage()?.flyer?.on || keysTaken() || aside.current) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase()==="z" && undo.current) {
        e.preventDefault(); e.stopImmediatePropagation(); undo.current(); return;
      }
      if (e.ctrlKey || e.metaKey) return;
      if (self.current?.querySelector("[data-score-owner=detail]")) return;
      const score = rateKeyOf(e);
      if (score && "score" in score) { e.preventDefault(); e.stopImmediatePropagation(); live.current.rate(score.score); return; }
      if (e.key === " " && stage()?.rounds?.hear()) { e.preventDefault(); e.stopImmediatePropagation(); return; }
      const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[e.key];
      if (!by) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (Math.abs(by) === 1) live.current.step(by); else live.current.ask(by / 2);
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [open, pic, icons, stage]);

  /* a press on a model in the grid (the sandbox hands it on: `pressRound`) */
  const self = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { const el = self.current; if (!el) return; const f = (e: Event) => { const d = (e as CustomEvent<string>).detail, r = useSandRounds.getState().open ? null : every.find((x) => x.s.id === d); if (r) goTo(r.s.id, r.items[0]!.key, "one"); else show(d, "one"); }; el.addEventListener("sandrounds:pick", f); return () => el.removeEventListener("sandrounds:pick", f); }, [show, every, goTo]);

  /* ---- the person ---- */
  const him = stage()?.person ?? null;
  React.useEffect(() => { const t = window.setInterval(beat, 700); return () => window.clearInterval(t); }, []);
  const give = React.useCallback(async () => {
    const st = stage(), p = st?.person; if (!st || !p) return;
    const c = st.rounds?.shown, n = st.anvil?.now, f = st.flyer, playing = !!f?.on && f.play, held = playing ? (f.kit as unknown as { hotbar?: { held: { kind: string; label: string; url?: string; colour?: string; top?: string } } } | null)?.hotbar?.held : null;
    const from = playing ? st.camera.position.clone() : st.anvil ? st.anvil.top.clone().setY(st.anvil.top.y + 0.35) : p.person.position.clone().setY(p.person.position.y + 2);
    const gift = playing ? (held && held.kind !== "hand" ? { name: held.kind === "block" ? `${held.label} block` : held.label, url: held.url, colour: held.colour, top: held.top } : null)
      : c ? { name: c.item.name, url: c.item.url, feel: c.feel && c.shot ? { own: c.feel, want: c.shot.want } : null } : n ? { name: n.name, url: n.url } : null;
    if (!gift) { setSaid("Nothing to give: put a thing on the anvil first."); return; }
    setSaid((await p.give(gift, from)) ? "" : "That file did not open.");
    beat();
  }, [stage]);
  /* Q drops what is in your hand, as in the game */
  React.useEffect(() => {
    const q = (e: KeyboardEvent) => { const t = e.target as HTMLElement | null; if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return; /* 🖍 MARKNOTES: a q in a note is a letter */ const f = stage()?.flyer; if (e.code !== "KeyQ" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !f?.on || !f.play || f.inventory) return; e.preventDefault(); e.stopImmediatePropagation(); /* 💍 ITEMFIX: on the ground first; a block or bare hand still goes to the villager */ if (stage()?.dropHeld?.()) return; void give(); };
    window.addEventListener("keydown", q, true);
    return () => window.removeEventListener("keydown", q, true);
  }, [give, stage]);

  /* 🎚 RATESEND: the round's one Send; a 10 is the pick, and his mix and marks go with it as they always did. */
  const onPicks = async (picks: Record<string, string[]>): Promise<string> => {
    if (!now || !open) return "Not sent: the round was put away.";
    const keys = Object.values(picks).flat(), won = keys.join(", ");
    const counts = Object.fromEntries(whole.map((x) => [x.key, kept[markKey(open, x.key)]?.n ?? 0]));
    const text = roundNote({ title: now.title, pick: won, mix, say: (q, k) => { const f = feelAt(k); return f ? sayQuality(q, f) : ""; }, marks: counts });
    const why = now.s.kind === "question" ? await chooseIn(now.s, won) : await submitRound(now.s.id, won, text);
    return why && !/^Not/.test(why) ? `Not sent: ${why}` : why;
  };

  /* ---- its own pixels: right of the map and the icons, left of the pane, over the bars at the bottom ---- */
  /* 🪟 SANDFACE (J, 13 Dec: "this thing flew down and under the whole screen"): the bar took its top from Play's line while that
     line took its top from this bar (--rounds-foot), so each pushed the other down. The bar stays at the top; the line follows. */
  const bar = React.useRef<HTMLDivElement>(null), taken = React.useRef({ side: right, left });
  const [spot, setSpot] = React.useState({ top: 8, right: 8 });
  const [free, setFree] = React.useState<Free>({ left, right, top: 90, bottom: 120, w: 1200, h: 800 });
  React.useEffect(() => {
    const host = wrap.current;
    const fit = () => {
      const el = wrap.current?.getBoundingClientRect(); if (!el) return;
      const box = (s: string) => { const b = wrap.current?.querySelector(s)?.getBoundingClientRect(); return b && b.width > 4 && b.height > 4 ? b : null; };
      /* 🔊 SOUNDEAR: the background's colour dots and Void | Sandbox stand at the top right: the bar keeps clear of both */
      const at = roundsBarSpot(el, [box("[data-model-bg-picker]"), box("[data-model-backdrop]")], taken.current.side, taken.current.left);
      setSpot((s) => (s.top === at.top && s.right === at.right ? s : at));
      const hotbar = box("[data-play-hotbar]"), map = box("[data-minimap]"), foot = box("[data-model-board-foot]"), anvil = box("[data-anvil-bar]"), marks = box("[data-model-board-markup]") ?? box("[data-model-round-desk]"), head = box("[data-float-focus-head]"), charge = box("[data-charge-pane]"), me = bar.current?.getBoundingClientRect();
      /* Mark models is a bar along the bottom on most widths, a pane on the right on others */
      const beside = !!marks && marks.left > el.left + el.width * 0.5, panel = beside ? marks : null, under = beside ? null : marks;
      const n: Free = {
        left: Math.round(Math.max(left, map ? map.right - el.left + 8 : 0)), right: Math.round(Math.max(sideOf(wrap.current, el, right), panel ? el.right - panel.left + 8 : 0, head ? el.right - head.left + 8 : 0, charge && charge.left > el.left + el.width * 0.5 ? el.right - charge.left + 8 : 0)),
        top: Math.round((me ? me.bottom - el.top : 60) + 10), bottom: Math.round(Math.max(hotbar ? el.bottom - hotbar.top : 0, foot ? el.bottom - foot.top : 50, anvil ? el.bottom - anvil.top : 0, under ? el.bottom - under.top : 0) + 8), w: Math.round(el.width), h: Math.round(el.height),
      };
      host?.style.setProperty("--sandrounds-bottom", n.top + "px");
      setFree((f) => (Object.keys(n) as (keyof Free)[]).some((k) => Math.abs(f[k] - n[k]) > 1) ? n : f);
    };
    fit(); const t = viewInterval(fit, 300), see = new ResizeObserver(fit); if (bar.current) see.observe(bar.current);
    return () => { window.clearInterval(t); see.disconnect(); host?.style.removeProperty("--sandrounds-bottom"); };
  }, [left, right, wrap]);
  /* ⭐ RATEPLUS: the rating's own pixels, right of the cards; its sheet takes the right cards' place while it is open */
  /* 🎛 SANDGUN3 (J, 16 Dec, note 167: "its still on the rating for the 1911 instead of whatever im doing right now"): while you play, an
     option of this round in your hand is the one rated (the round follows it). 🔦 LABFIX: anything else in your hand (a Doom power,
     another gun) is rated itself, by the bar and the 1-10 */
  const fl0 = stage()?.flyer;
  const held0 = fl0?.on && fl0.play ? fl0.kit?.hotbar.held : undefined;
  React.useEffect(() => {
    let last = held0;
    return frameLoop(() => {
      const f = stage()?.flyer;
      const current = f?.on && f.play ? f.kit?.hotbar.held : undefined;
      if (last !== current) { last = current; beat(); }
    });
  }, [stage, held0]);
  const heldUrl = held0?.url;
  const heldKey = heldUrl && !held0?.review ? items.find(x => sameUrl(x.url, heldUrl))?.key : null;
  React.useEffect(() => { if (heldKey && heldKey !== at) show(heldKey, view); }, [heldKey, at, view, show]);
  const handOn = held0?.review ? { ...held0.review, label: held0.label, kind: held0.kind }
    : open && held0 && !heldKey ? heldTarget(held0, null) : null;
  const railOn = (!!open && view === "one" && !!items[oi] && (!held0 || heldKey === at)) || !!handOn;
  const edge = free.right + (railOn ? RAIL_W + 8 : 0);
  taken.current = { side: edge, left: free.left };
  const barRight = Math.max(8, edge, spot.right);
  /* the hand panel keeps to the left of the rating (no overlap) */
  React.useEffect(() => { const r = document.documentElement; if (railOn) r.style.setProperty("--rate-w", `${RAIL_W + 8}px`); else r.style.removeProperty("--rate-w"); return () => { r.style.removeProperty("--rate-w"); }; }, [railOn]);
  React.useEffect(() => { stage()?.rounds?.fit({ left: free.left, right: edge, top: free.top, bottom: free.bottom }); }, [free, edge, stage, open, view]);

  /* ---- the cards ---- */
  /* ⭐ RATEPLUS: while he walks with it in his hand, the anvil's cards are away; the rating stays */
  const inHand = !!stage()?.flyer?.on;
  React.useEffect(() => {
    if (!inHand && open && view === "one" && stand?.id === open && stand.key !== at) show(at, view);
  }, [inHand, open, view, stand, at, show]);
  /* 🎭 SKINFIT: a held thing is judged held: its three views stand where the anvil's cards do. Marks are drawn on the anvil's */
  const heldRound = React.useMemo(() => isHeldRound(whole), [whole]), item1 = items[oi] ?? null, views = !!open && view === "one" && heldRound && three && !inHand && !marking && !!item1 && !item1.sound;
  const shown = view === "one" && !inHand && !views ? stand?.shown ?? null : null;
  type Card = { id: string; part: string; body: React.ReactNode };
  const cards: Card[] = [];
  if (shown && own && want1 && !shown.item.sound) {
    if (shoots) for (const q of QUALITIES) {
      if (!hasQuality(q.id, own) && !mix[q.id]) continue;
      const from = mix[q.id], k = sayQuality(q.id, want1);
      cards.push({ id: q.id, part: q.part, body: <>
        <button type="button" data-sandrounds-play={q.id} title={`${q.label}: ${k}. Press to see it`} onClick={() => stand?.shown?.shot?.fire(1)} style={{ padding: 0, background: "transparent", border: 0, cursor: "pointer" }}><Pic q={q.id} n={amount(q.id, want1) / most(q.id)} f={want1} /></button>
        <span style={{ minWidth: 0, flex: 1 }}>
          <span data-sandrounds-value={k} title={k} style={{ display: "block", font: "700 11.5px Inter, system-ui, sans-serif", color: from && from !== at ? MIXED : INK, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{k}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 1, marginTop: 2 }}>
            <button type="button" data-sandrounds-from={`${q.id}:-1`} aria-label={`${q.label} from the option before`} title="Another option's" onClick={() => stepQ(q.id, -1)} style={small}><ChevronLeft size={12} /></button>
            <button type="button" data-sandrounds-pin={q.id} aria-pressed={!!from} title={from ? `${q.label} from ${from} is on every option. Press: each its own again` : `Put ${at}'s ${q.label.toLowerCase()} on every option`} onClick={() => open && pressMix(open, q.id, from ?? at)}
              style={{ ...small, minWidth: 22, color: from ? "#1b1400" : "#fff", background: from ? MIXED : "rgba(255,255,255,.12)" }}>{from ?? at}</button>
            <button type="button" data-sandrounds-from={`${q.id}:1`} aria-label={`${q.label} from the next option`} title="Another option's" onClick={() => stepQ(q.id, 1)} style={small}><ChevronRight size={12} /></button>
          </span>
        </span></> });
    }
  }
  const room = free.w - free.left - edge, slim = room < 560, cw = slim ? 112 : 142, tall = free.h - free.top - free.bottom;
  const requestedLayout = useReviewLayout();
  const layout = requestedLayout === "right" && room < 580 ? "bottom" : requestedLayout;
  const cardsNow = room > 380 ? cards.filter((c) => !shut.includes(c.id)) : [];
  const per = Math.max(1, Math.floor(tall / 60)), L = cardsNow.slice(0, Math.min(per, Math.ceil(cardsNow.length / 2))), R = cardsNow.slice(L.length, L.length + per);

  /* J, 12 Dec: "the shot animation being displayed should be a dynamic button placed inthe sandbox off the object that lets
     me play the animation in a click, it shouldnt jolt the camera": each move is a button under the model */
  const clips = shown && !shown.item.sound ? (shown.shot?.clips ?? []).filter((c) => !/idle|_hold$|_empty$/i.test(c.name) || /reload_empty$/i.test(c.name)) : [];
  const moves = React.useRef<HTMLDivElement>(null), bar2 = React.useRef<HTMLInputElement>(null), told = React.useRef<HTMLSpanElement>(null);
  const playClip = (name: string) => { stand?.lead(name); beat(); }, shot = shown?.shot ?? null, time = shot?.clock() ?? null;
  const currentClip = clips.findIndex(c => c.name === time?.name);
  const stepClip = (by: number) => {
    const index = currentClip < 0 ? (by > 0 ? 0 : clips.length - 1) : (currentClip + by + clips.length) % clips.length;
    if (clips[index]) playClip(clips[index].name);
  };

  /* a thin line from each card to its part, drawn every frame */
  const lines = React.useRef(new Map<string, SVGLineElement>()), tags = React.useRef(new Map<string, HTMLDivElement>());
  const cardKeys = [...L, ...R].map((c) => c.id).join();
  React.useEffect(() => {
    if (!open) return;
    let raf = 0; const v = new THREE.Vector3();
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const st = stage(), s = st?.rounds, el = wrap.current?.getBoundingClientRect(); if (!st || !s || !el) return;
      const px = (p: THREE.Vector3) => { v.copy(p).project(st.camera); return { x: ((v.x + 1) / 2) * el.width, y: ((1 - v.y) / 2) * el.height, on: v.z < 1 }; };
      for (const [id, l] of lines.current) {
        const p = s.spotOf(l.dataset.part!), c = wrap.current!.querySelector<HTMLElement>(`[data-sandrounds-card="${CSS.escape(id)}"]`)?.getBoundingClientRect();
        if (!p || !c) { l.style.display = "none"; continue; }
        const q = px(p), west = c.left - el.left < q.x;
        l.style.display = q.on && self.current?.dataset.reviewLayout === "float" ? "" : "none";
        l.setAttribute("x1", String(west ? c.right - el.left : c.left - el.left)); l.setAttribute("y1", String(c.top - el.top + c.height / 2)); l.setAttribute("x2", String(q.x)); l.setAttribute("y2", String(q.y));
      }
      /* 🎪 SANDSTAGE (J: "the animations here are not even tied to the play thingconsole"): one bar, the clip that plays */
      const c1 = s.shown?.shot, tm = c1?.clock() ?? null;
      if (bar2.current && tm && document.activeElement !== bar2.current) { bar2.current.max = String(tm.long); bar2.current.value = String(tm.at); }
      if (told.current) told.current.textContent = tm ? `${clipLabel(tm.name)} · ${tm.at.toFixed(2)} / ${tm.long.toFixed(2)} s · frame ${Math.round(tm.at * tm.fps)}` : "still";
      for (const [k, t] of tags.current) {
        const c = s.cell(k); if (!c) { t.style.display = "none"; continue; }
        const q = px(v.copy(c.box.position).setY(c.box.position.y - 0.2).clone());
        const ok = q.on && s.view === "grid" && q.x > free.left && q.x < el.width - free.right && q.y > free.top - 6 && q.y < el.height - free.bottom;
        t.style.display = ok ? "" : "none"; if (ok) t.style.transform = `translate(${q.x}px,${q.y}px) translate(-50%,0)`;
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [open, stage, wrap, cardKeys, free, edge, cw]);

  const item = items[oi] ?? null;
  const drafts = useDrafts((x) => x.all), verdicts = useVerdicts((x) => x.all);
  const [tuneOpen, setTuneOpen] = React.useState(false);
  const gunKit = held0?.kind === "gun" ? fl0?.kit : null;
  const parts = useInHandParts(fl0, gunKit, !away && !marking, setTuneOpen);
  const loaded = stand?.cells.filter((c) => c.root || c.bad).length ?? 0, count = stand?.cells.length ?? 0;
  const partQ = now && item ? rateKey(now.s, optionsOf(now.s).find((x) => x.key === item.key) ?? {}) : "";
  const partRates = useRates((x) => (partQ && item ? ratesOf(x.all, partQ, item.key) : null)), crossed = usePartRates((x) => x.all);
  const [revealLow, setRevealLow] = React.useState(false);
  const scoreFor = (slide: Slide, key: string) => {
    const q = rateKey(slide, optionsOf(slide).find(x => x.key === key) ?? {});
    return useDrafts.getState().all[q]?.[key]?.score ?? useVerdicts.getState().all[q]?.[key]?.score;
  };
  const visibleItems = !now || inHand ? items : items.filter(x => !lowScore(scoreFor(now.s, x.key)));
  const tucked = items.length - visibleItems.length;
  const advance = React.useRef(() => {});
  advance.current = () => {
    if (!now || !item || inHand || view !== "one") return;
    setRevealLow(false);
    const next = nextReview(items, oi, 1, x => x.key === item.key || lowScore(scoreFor(now.s, x.key)) ? 1 : undefined);
    if (next) { show(next.key, "one"); return; }
    const other = whole.find(x => x.key !== item.key && !lowScore(scoreFor(now.s, x.key)));
    if (other) { goTo(now.id, other.key, "one"); return; }
    for (let offset = 1; offset < rounds.length; offset++) {
      const r = rounds[turn(ri + offset, rounds.length)]!;
      const candidate = r.items.find(x => !lowScore(scoreFor(r.s, x.key)));
      if (candidate) { goTo(r.s.id, candidate.key, "one"); return; }
    }
    shut1();
  };
  const [scoring, setScoring] = React.useState("");
  const partWord = (p: string) => (p === "root" ? "Whole gun" : p.charAt(0).toUpperCase() + p.slice(1));
  const selectedCard = cardsNow.find(c=>c.id!=="new" && c.id===scoring);
  const [lastScore,flashScore]=React.useState("");
  const [motion,changeMotion]=React.useState(0);
  const [marked,markRound]=React.useState<Set<string>>(new Set());
  const announce=(message:string)=>{
    if(open)markRound(old=>new Set([...old,open]));
    flashScore(message);
  };
  React.useEffect(()=>{
    if(!lastScore)return;
    const timer=setTimeout(()=>flashScore(""),1400);
    return ()=>clearTimeout(timer);
  },[lastScore]);
  React.useEffect(()=>{
    undo.current=null;setScoring("");flashScore("");
    if (!item || !partQ || !open) return;
    let reverting=false;
    return useDrafts.subscribe((next,prev)=>{
      const after=next.all[partQ]?.[item.key], before=prev.all[partQ]?.[item.key];
      if (reverting || before?.score===after?.score) return;
      if (!after?.score) { undo.current=null;return; }
      announce(item.key+" · "+after.score+"/10");
      if (lowScore(after.score)) advance.current();
      undo.current=()=>{
        reverting=true;
        setDraft(partQ,item.key,before || (after.words ? {...after,score:undefined} : null));
        undo.current=null;reverting=false;flashScore("Rating undone");
      };
    });
  },[partQ,item?.key,open]);
  function markPart(c:Card,n:number){
    if(!item||!partQ)return;
    const word=partWord(c.part),sig=stand?.sigOfPart(c.part)??"";
    const prev=ratesOf(useRates.getState().all,partQ,item.key), next=setPart(prev,word,n);
    const inherited=carried(usePartRates.getState().all,word,sig);
    keepRates(partQ,item.key,next);keepCarried(word,sig,next.parts[word]??null);
    setScoring("");announce(word+" · "+(next.parts[word] ? n+"/10" : "cleared"));
    undo.current=()=>{
      const current=ratesOf(useRates.getState().all,partQ,item.key),parts={...current.parts};
      if(prev.parts[word]!=null)parts[word]=prev.parts[word]!;else delete parts[word];
      keepRates(partQ,item.key,{...current,parts});keepCarried(word,sig,inherited??null);
      undo.current=null;flashScore("Rating undone");
    };
  }
  const scoreRow = (c: Card) => {
    if (c.id === "new" || !partQ || !item) return null;
    const word = partWord(c.part), sig = stand?.sigOfPart(c.part) ?? "", own = partRates?.parts[word], from = own == null ? carried(crossed, word, sig) : null, n = own ?? from;
    const colour = n == null ? DIM : scoreColour(n);
    return (<span style={{ display: "flex", alignItems: "center", gap: 2, marginTop: 2, flexWrap: "wrap" }}>
      <button type="button" data-sandrounds-part-score={c.part} data-carried={from != null ? String(from) : ""} title={`Score the ${word.toLowerCase()}${from != null ? ` (your ${from} from another option)` : ""}`} onClick={(e) => { e.stopPropagation(); setScoring(scoring === c.id ? "" : c.id); }} style={{ ...small, minWidth: 36, color: colour, fontStyle: from != null ? "italic" : "normal" }}>{word.slice(0, 7)} {n ?? "–"}</button>
      {scoring === c.id ? Array.from({ length: 10 }, (_, i) => i + 1).map((k) => <button key={k} type="button" data-sandrounds-part-n={k} aria-pressed={n === k} onClick={(e) => { e.stopPropagation(); markPart(c,k); }} style={{ ...small, minWidth: 14, padding: 0, background: n === k ? "#3d8bff" : (small as React.CSSProperties).background }}>{k}</button>) : null}
    </span>);
  };
  const col = (list: Card[], side: "left" | "right") => (
    <div data-sandrounds-cards={side} style={{ position: "absolute", top: free.top, [side]: side === "left" ? free.left : edge, width: cw, display: "flex", flexDirection: "column", gap: 6, pointerEvents: "none" }}>
      {list.map((c) => (
        <div key={c.id} data-sandrounds-card={c.id} data-picked={stand?.picked === c.part && c.id !== "new" ? "1" : "0"} {...stop} onClick={() => { if (c.id !== "new") {stand?.pick(c.part); setScoring(c.id);} beat(); }} className="group" style={{ pointerEvents: "auto", position: "relative", cursor: "pointer", minHeight: c.id === "new" || !shoots ? 30 : 52, display: "flex", flexDirection: "column", alignItems: "stretch", gap: 0, padding: "4px 6px", borderRadius: 9, background: stand?.picked === c.part && c.id !== "new" ? "rgba(61,139,255,.28)" : BG, border: `1px solid ${stand?.picked === c.part && c.id !== "new" ? "#3d8bff" : c.id === "new" ? NEW : mix[c.id as Quality] ? MIXED : EDGE}`, color: INK }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>{c.body}</span>
          {scoreRow(c)}
          <button type="button" data-sandrounds-shut={c.id} aria-label="Close this card" title="Close this card" onClick={() => { shutCard(c.id); /* 🎪 SANDSTAGE: the card closed, its light goes too */ if (c.id === "new") stand?.setLit(false); }} className="tactile opacity-40 hover:opacity-100" style={{ position: "absolute", top: 1, right: 1, width: 16, height: 16, padding: 0, display: "grid", placeItems: "center", color: "#fff", background: "transparent", border: 0, cursor: "pointer" }}><X size={11} /></button>
        </div>
      ))}
    </div>
  );
  return (
    <div ref={self} data-review-layout={layout} data-sandrounds="" data-round={open ?? ""} data-option={at} data-view={open ? view : ""} data-main={partName(mainUrl)} style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 5 }}>
      {open && item && view==="one" && !stage()?.flyer?.on && !views && (lastScore || selectedCard || (!marked.has(open) && !drafts[partQ]?.[item.key]?.score && !verdicts[partQ]?.[item.key]?.score)) && (
        <div data-score-coach="" style={{position:"absolute",left:free.left+8,bottom:free.bottom+(clips.length ? 89 : 8),zIndex:11,maxWidth:Math.max(140,room-22),padding:"7px 11px",pointerEvents:"auto",background:"#0b1528ee",border:"1px solid #4d718b",borderRadius:10,color:"#c3e8f0",font:"12px system-ui"}}>
          <style>{`@keyframes rateLift{from{transform:translateY(8px);opacity:.25}}@keyframes ratePop{from{transform:scale(.82);opacity:.4}}@keyframes rateFade{from{opacity:.1}}@media(prefers-reduced-motion:reduce){[data-score-coach] strong{animation:none!important}}`}</style>
          <strong key={lastScore+motion} style={{display:"inline-block",color:"#83edd1",animation:["rateLift .26s ease-out","ratePop .28s ease-out","rateFade .3s ease"][motion]}}>{lastScore || (selectedCard ? partWord(selectedCard.part) : item.key)+" · 1–9 to rate · 0 for 10 · Ctrl+Z to undo"}</strong>
          <button type="button" title="Cycle rating animation" onClick={()=>changeMotion((motion+1)%3)} style={{marginLeft:7,background:"transparent",color:"#b5d5ff",border:0,cursor:"pointer"}}>{["↑ Lift","✦ Pop","◌ Fade"][motion]}</button>
        </div>
      )}
      {/* 🎛 SANDGUN3 (note 169: "never any lines except for the one blue one"): no strings from the cards; a pressed card's part glows */}
      {open && view === "grid" ? items.map((x) => (
        <div key={x.key} data-sandrounds-tag={x.key} ref={(e) => { if (e) tags.current.set(x.key, e); else tags.current.delete(x.key); }} style={{ position: "absolute", left: 0, top: 0, display: "none", padding: "1px 7px", borderRadius: 8, font: "700 12px Inter, system-ui, sans-serif", color: x.key === at ? "#04212a" : INK, background: x.key === at ? NEW : BG, border: `1px solid ${kept[markKey(open, x.key)] ? "#ff5b87" : EDGE}` }}>{x.key}</div>
      )) : null}
      {shown && cardsNow.length && !icons && !views ? layout==="float" ? <>{col(L, "left")}{sheet ? null : col(R, "right")}</> : null : null}
      {views && item1 && room > 200 && tall > 150 ? (
        <HeldView url={item1.url} name={item1.name} clip={item1.clip} part={partFile(item1.url)} feel={want1 && Object.keys(mix).length ? want1 : null} label={item1.label} onPlay={() => play(false)}
          style={{ position: "absolute", zIndex: 5, pointerEvents: "auto", left: free.left, right: edge + (sheet ? SHEET_W + 6 : 0), top: free.top, bottom: free.bottom, padding: 6, borderRadius: 12, background: BG, border: `1px solid ${EDGE}` }} />
      ) : null}
      {handOn && free.h - free.top - free.bottom > 150 && room + RAIL_W > SHEET_W ? (
        <RateRail key={`hand:${handOn.question}:${handOn.option}`} question={handOn.question} option={handOn.option} label={handOn.label} desc={`In your hand now: ${handOn.label}`} kind={handOn.kind === "power" ? "effect" : "model"} onOpen={setSheet}
          style={{ zIndex: 6, top: free.top, bottom: free.bottom, right: free.right }} />
      ) : railOn && item && now && free.h - free.top - free.bottom > 150 && room + RAIL_W > SHEET_W ? (
        <RateRail key={`${open}:${item.key}`} question={rateKey(now.s, optionsOf(now.s).find((x) => x.key === item.key) ?? {})} option={item.key} label={plain(item.label, item.key)} desc={item.why} fresh={item.words} meshes={cell ? Object.keys(cell.shape) : undefined} kind={slideKind(now.s)} about={aboutOf(now.s)} onOpen={setSheet}
          see={<div data-rate-see="" className="flex items-center" style={{ gap: 4 }}>
            <span style={{ color: DIM, fontSize: 11, marginRight: "auto" }}>See it first</span>
            {heldRound ? <button type="button" data-rate-see-view="three" aria-label="Three views" aria-pressed={views} title="By itself, in your hands and on you, side by side" style={{ ...key, ...(views ? { background: "rgba(70,230,255,.35)" } : null) }} onClick={() => { if (stage()?.flyer?.on) stage()?.land(); setThree(true); beat(); }}><Columns3 size={14} /></button> : null}
            {heldKind(item.name, item.url) ? <button type="button" data-rate-see-view="1st" title="1st person: in your hand, you walk and play (Esc comes back)" style={key} onClick={() => play(false)}><Eye size={14} />1st</button> : null}
            {heldKind(item.name, item.url) ? <button type="button" data-rate-see-view="3rd" title="3rd person: you, in your skin, with it in your hands (F5 swaps)" style={key} onClick={() => play(true)}><UserRound size={14} />3rd</button>
              : him ? <button type="button" data-rate-see-view="3rd" title={`3rd person: in ${him.name}'s hands, from behind him`} style={key} onClick={() => { void give().then(() => { if (him.view !== "back") him.look1("back"); beat(); }); }}><UserRound size={14} />3rd</button> : null}
            <button type="button" data-rate-see-view="anvil" title="Back on the anvil" style={key} onClick={() => { setThree(false); if (him?.view) him.look1(him.view); if (stage()?.flyer?.on) { stage()?.land(); if (open) goTo(open, item.key, "one"); } }}>Anvil</button>
          </div>}
          style={{ zIndex: 6, top: free.top, bottom: free.bottom, right: free.right }} />
      ) : null}

      {parts.open && gunKit && (
        <InHandPartRateOverlay kit={gunKit} onClose={parts.close} left={free.left} top={free.top}
          round={held0?.review ?? (open && heldKey && now ? {
            question: rateKey(now.s, optionsOf(now.s).find(o => o.key === heldKey) ?? {}), option: heldKey,
          } : null)} />
      )}
      {(() => {
        const heldGun = stage()?.holding;
        const gunTarget = gunKit ? gunKit.itemNow() : heldGun?.kind === "gun" && heldGun.url
          ? { url: heldGun.url, name: heldGun.take || "Gun" }
          : stand?.shown?.item.url ? { url: stand.shown.item.url, name: stand.shown.item.name } : null;
        return tuneOpen && gunTarget && !views
          ? <GunTune url={gunTarget.url} name={gunTarget.name} onClose={() => setTuneOpen(false)} style={{ position: "absolute", left: free.left + (held0 ? 12 : cw + 12), top: free.top, pointerEvents: "auto", zIndex: 7 }} />
          : null;
      })()}
      {/* one bar: the sandbox's own play line waits while a round's model has its bar */}
      {clips.length && !marking && !inHand ? <style>{"[data-float-model] [data-model-play]{display:none!important}"}</style> : null}
      {icons && !inHand && !marking ? <IconGrid onClose={() => setIcons(false)} slides={slides} on={open ?? pic} room={{ w: Math.min(room, 420), h: Math.max(60, tall) }} style={{ left: free.left, top: free.top }}
        onPick={(x) => { const r = every.find((q) => q.s.id === x.id); if (r) goTo(r.s.id, r.items[0]!.key, "grid"); else { if (open) shut1(); setIcons(false); setPic(x.id); } }} /> : null}
      {picSlide && !icons && !inHand && !marking && room > 260 ? <PictureRound key={picSlide.id} slide={picSlide} base={base} box={{ left: free.w - free.right - Math.min(460, room * 0.42), top: free.top, width: Math.min(460, room * 0.42), height: tall }} onClose={() => setPic(null)} /> : null}

      {/* 🔨 ANVILFORGE: none while you Play: the hotbar has those pixels */}
      {/* 🔊 SOUNDEAR: a round of sounds: one button under the model, hear it again with its move (Space too) */}
      {shown?.item.sound && !marking && !stage()?.flyer?.on ? (
        <div ref={moves} data-sandrounds-moves="" {...stop} style={{ position: "absolute", left: free.left + (free.w - free.left - edge) / 2, bottom: free.bottom, transform: "translateX(-50%)", pointerEvents: "none" }}>
          <button type="button" data-sandrounds-hear={shown.item.sound} title="Hear it again with its move (Space)" onClick={() => stand?.hear()} className="tactile" style={{ ...key, height: 28, padding: "0 12px", pointerEvents: "auto", background: BG, borderColor: "#4ff08f", borderRadius: 14 }}><Volume2 size={14} color="#4ff08f" />Hear it again</button>
        </div>
      ) : null}
      {clips.length && !marking && !stage()?.flyer?.on ? (
        <div ref={moves} data-sandrounds-moves="" {...stop} className="flex flex-wrap justify-center" style={{ position: "absolute", ...(layout === "right" ? {right:edge+5} : {left:free.left+room/2,transform:"translateX(-50%)"}), bottom: free.bottom, gap: 4, padding: "5px 7px", borderRadius: 10, background: BG, border: `1px solid ${EDGE}`, width: Math.max(130, layout === "right" ? 378 : layout === "float" ? Math.min(620, Math.max(300,room - cw * 2 - 24),room-22) : room - 22), pointerEvents: "auto" }}>
          <div className="flex items-center" style={{ gap: 4, width: "100%", minWidth: 0 }}>
            <button type="button" aria-label="Previous animation" disabled={clips.length < 2} style={{ ...key, height: 24 }} onClick={() => stepClip(-1)}>‹</button>
            <select data-sandrounds-animations="" aria-label="Animation" value={currentClip < 0 ? "" : time?.name}
              style={{ flex: 1, minWidth: 0, height: 24, background: "#172133", color: "#e1f7ff", fontSize: 12, borderRadius: 6, padding: "0 5px" }}
              onChange={e => playClip(e.target.value)}>
              <option disabled value="">Choose animation</option>
              {clips.map(c => <option key={c.name} data-sandrounds-clip={c.name} value={c.name}>{clipLabel(c.name)}</option>)}
            </select>
            <button type="button" aria-label="Next animation" disabled={clips.length < 2} style={{ ...key, height: 24 }} onClick={() => stepClip(1)}>›</button>
          </div>
          <span className="flex items-center" style={{ gap: 6, width: "100%", pointerEvents: "auto" }}>
            <button type="button" data-sandrounds-pause={shot?.paused ? "1" : "0"} aria-label={shot?.paused ? "Play on" : "Pause"} title={shot?.paused ? "Play on" : "Hold this frame"} style={{ ...key, height: 22 }} onClick={() => { if (!shot) return; shot.paused = !shot.paused; stage()?.wakeFights(); beat(); }}>{shot?.paused ? <PlayIcon size={13} /> : <Pause size={13} />}</button>
            <input ref={bar2} data-sandrounds-seek="" aria-label="Where the clip is" type="range" min={0} step={0.001} defaultValue={0} style={{ flex: 1, minWidth: 60, accentColor: NEW }} onChange={(e) => { shot?.seek(Number(e.target.value)); stage()?.wakeFights(); }} onPointerUp={(e) => { e.currentTarget.blur(); beat(); }} />
            <span ref={told} data-sandrounds-time="" style={{ font: FONT, color: INK, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }} />
            {stand?.where !== "anvil" && stand?.shown?.led ? <button type="button" data-sandrounds-live="" title="Let it walk about by itself again" style={{ ...key, height: 22 }} onClick={() => { stand?.unlead(); beat(); }}>Its own life</button> : null}
            {stand?.where === "pond" && !stand.shown?.gone ? <button type="button" data-sandrounds-letgo="" title="Let this one go: it leaves its part and lives here" style={{ ...key, height: 22, background: "rgba(79,240,143,.2)" }} onClick={letGo}><DoorOpen size={13} />Let it go</button> : null}
          </span>
        </div>
      ) : null}

      {stowed && !away ? (
        <button type="button" data-sandrounds-unhide="" title="Bring the Rounds bar back" {...stop} onClick={() => putAway(false)} className="tactile"
          style={{ ...key, position: "absolute", top: spot.top, right: barRight, zIndex: 7, pointerEvents: "auto", height: 24, padding: "0 8px", borderRadius: 12, background: BG }}><LayoutGrid size={13} color={NEW} />Rounds</button>
      ) : null}
      <div ref={bar} data-sandrounds-bar="" data-markup-pass="" data-away={away ? "1" : undefined} data-stowed={stowed ? "1" : undefined} hidden={away || stowed} {...stop}
        style={{display:away || stowed ? "none" : undefined, position:"absolute", top:spot.top, right:barRight, zIndex:7, pointerEvents:"auto",
          width:collapsed?"fit-content":360, maxWidth:Math.max(120,free.w-free.left-barRight-8),
          background:BG, border:`1px solid ${EDGE}`, borderRadius:14, boxShadow:"0 8px 24px var(--bg)", color:INK, font:FONT}}>
        <span className="flex min-w-0 items-center" style={{ gap: 2, paddingRight: 4 }}>
          <Button type="button" variant="ghost" size="sm" aria-expanded={!collapsed} onClick={()=>collapse(!collapsed)}
            className="min-w-0 flex-1 justify-between gap-2 px-3 text-plain" style={{color:INK}}>
            <LayoutGrid size={14} color={NEW}/> Rounds
            <span className="min-w-0 flex-1 truncate text-left" style={{color:DIM}}>{now?.title || slides.length+" open"}</span>
            {collapsed ? "＋" : "−"}
          </Button>
          <button type="button" data-sandrounds-hide="" aria-label="Put the Rounds bar away" title="Put the Rounds bar away (a small Rounds tab brings it back)" onClick={() => putAway(true)} className="tactile opacity-60 hover:opacity-100" style={{ ...key, flex: "none", width: 22, height: 22, padding: 0, justifyContent: "center", background: "transparent", border: 0 }}><X size={13} /></button>
        </span>
        <div style={{display:collapsed?"none":"flex", flexWrap:"wrap", alignItems:"center", gap:6, padding:8,
          maxHeight:"min(32vh, 240px)", overflow:"auto", overscrollBehavior:"contain", borderTop:`1px solid ${EDGE}`}}>
          {open && view === "one" && !inHand ? <LayoutChoice/> : null}
          {rounds.length || open ? (
            <span className="flex min-w-0 flex-wrap items-center" style={{ gap: 3, maxWidth: "100%" }} role="group" aria-label="Questions">
              <button type="button" data-sandrounds-ask="-1" aria-label="The question before" title="The question before (↑)" style={key} onClick={() => live.current.ask(-1)}><ChevronLeft size={14} /></button>
              <button type="button" data-sandrounds-open="" title={now ? `${now.title}\nPress for the grid` : "Bring the newest round out over the anvil"} onClick={() => (open ? show(at, "grid") : live.current.ask(0))} style={{ ...key, maxWidth: slim ? 120 : 230, background: "rgba(255,209,102,.16)" }}><span className="truncate">{now ? now.title : "Rounds"}</span><span data-sandrounds-count="" style={{ color: DIM }}>{(() => { /* 🎛 SANDGUN3 (note 170: "instead of 95 options condense work down"): rounds grouped by their thing */ const subj = (r: { s: Slide }) => thingOf(r.s.title ?? ""), things = [...new Set(rounds.map(subj))], mine = now ? rounds.filter((r) => subj(r) === subj(now)) : [];
                return open && now ? `${things.indexOf(subj(now)) + 1}/${things.length}${mine.length > 1 ? ` · ${mine.findIndex((r) => r.s.id === open) + 1}/${mine.length}` : ""}` : `${things.length}`; })()}</span></button>
              <button type="button" data-sandrounds-ask="1" aria-label="The next question" title="The next question (↓)" style={key} onClick={() => live.current.ask(open ? 1 : 0)}><ChevronRight size={14} /></button>
            </span>
          ) : null}
          {stand?.own ? (
            <span data-sandrounds-seed={stand.seed} className="flex items-center" style={{ gap: 3 }} role="group" aria-label="This place's seed">
              <span title="The seed this place is made from: the same seed always makes the same place" style={{ padding: "0 3px", color: "#a9b6c8", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>seed {stand.seed}</span>
              <button type="button" data-sandrounds-newseed="" title="Make this place again from a new seed" style={key} onClick={() => { stand.reseed(); beat(); }}>New seed</button>
            </span>
          ) : null}
          {!inHand && (kinds.length > 1 || (open && now)) ? (() => { const k = only ?? (now ? slideKind(now.s) : null), next = kinds[(only ? kinds.indexOf(only) : -1) + 1] ?? null; return (
            <button type="button" data-sandrounds-kind={k ?? "all"} data-only={only ?? ""} aria-pressed={!!only} title={`${only ? `Only ${KIND[only].many.toLowerCase()} now` : "Every kind of question"}. Press for ${next ? `only ${KIND[next].many.toLowerCase()}` : "every kind"}`} style={{ ...key, color: k ? KIND[k].colour : "#fff", borderColor: k ? `${KIND[k].colour}88` : EDGE, background: only && k ? `${KIND[k].colour}33` : key.background }}
              onClick={() => { setOnly(next); const r = next ? every.find((x) => x.kind === next) : null; if (r && open && slideKind(now!.s) !== next) goTo(r.s.id, r.items[0]!.key, view); }}><span aria-hidden>{k ? KIND[k].icon : "◇"}</span>{k ? KIND[k].name : "All kinds"}</button>); })() : null}
          {slides.length && !inHand ? <button type="button" data-sandrounds-board={icons ? "1" : "0"} aria-pressed={icons} aria-label="Every open question, as icons" title="Every open question, as icons" style={{ ...key, background: icons ? "rgba(70,230,255,.3)" : key.background }} onClick={() => setIcons(!icons)}><LayoutGrid size={14} />{slides.length}</button> : null}
          {!open && every.length && !inHand ? <span data-sandrounds-arrive={welcome ? page : ""} className="flex items-center" style={{ gap: 3 }} role="group" aria-label="Open rounds, alive">
            <button type="button" data-sandrounds-page="-1" aria-label="The rounds before these" title="The rounds before these" style={key} onClick={() => greet(turn(page - 1, pages))}><ChevronLeft size={14} /></button>
            <button type="button" data-sandrounds-greet="" title="The open rounds round the anvil, acting; press one to work on it" style={key} onClick={() => greet(page)}>{page + 1}/{pages}</button>
            <button type="button" data-sandrounds-page="1" aria-label="The next rounds" title="The next rounds" style={key} onClick={() => greet(turn(page + 1, pages))}><ChevronRight size={14} /></button>
          </span> : null}
          {open && types.length && !inHand ? <TypeTabs groups={types.length > 1 ? [...types, { name: "All", options: whole }] : types} on={typed[open] === "" ? "All" : groupOf(types, at)?.name ?? ""} onPick={(n) => pickType(n === "All" ? "" : n)} style={{ maxWidth: "100%" }} /> : null}
          {open && item ? <>
            <div data-sandrounds-option-row="" className="flex w-full min-w-0 flex-nowrap items-center" style={{ gap: 3 }}>
              {handOn ? <b data-sandrounds-hand={handOn.option} title={`Rating what is in your hand: ${handOn.label}. Hold the round's model again to rate the round`} className="flex min-w-0 flex-1 items-center truncate" style={{ gap: 4, padding: "0 3px" }}><Hand size={14} color={NEW} />{handOn.label}</b> : null}
              <span className="flex min-w-0 flex-1 flex-nowrap items-center" style={{ gap: 3, ...(handOn ? { display: "none" } : null) }} role="group" aria-label="Options">
                <button type="button" data-sandrounds-step="-1" aria-label="The option before" title="The option before (←)" style={{ ...key, flex: "none" }} onClick={() => live.current.step(-1)}><ChevronLeft size={14} /></button>
                {/* 🎛 SANDGUN3 (J, 16 Dec, note 170: "give me the abcd options up here"): one chip each, edged in the colour of its score */}
                {tucked > 0 && <button type="button" data-review-hidden={tucked} aria-pressed={revealLow} style={{ ...key, flex: "none" }}
                  title="Show or hide versions rated 1–4 in this round" onClick={() => setRevealLow(v => !v)}>{revealLow ? "Hide 1–4" : "+" + tucked + " low"}</button>}
                <span data-sandrounds-chips={items.length} className="flex min-w-0 shrink items-center" style={{ gap: 2, maxWidth: slim ? 104 : 160, overflowX: "auto", scrollbarWidth: "none" }}>
                  {(revealLow ? items : visibleItems).map((x) => { const qx = now ? rateKey(now.s, optionsOf(now.s).find((y) => y.key === x.key) ?? {}) : "", n = drafts[qx]?.[x.key]?.score ?? verdicts[qx]?.[x.key]?.score, c = n == null ? "rgba(255,255,255,.28)" : scoreColour(n), here = x.key === at;
                    return <button key={x.key} type="button" data-sandrounds-chip={x.key} aria-pressed={here} title={`${x.key} ${plain(x.label, x.key)}${n != null ? ` · you gave it ${n}` : ""}`} onClick={() => show(x.key, view)} style={{ ...key, flex: "none", minWidth: 24, padding: "0 5px", fontWeight: 800, color: here ? "#0c0a1c" : "#fff", background: here ? c : "rgba(10,8,26,.6)", borderColor: c }}>{x.key}</button>; })}
                </span>
                <b data-sandrounds-name={item.key} title={item.label} className="min-w-0 flex-1 break-normal truncate" style={{ padding: "0 3px" }}>{plain(item.label, item.key)}</b>
                {!inHand && view === "one" && !item.sound && modelItem(item)?.kind === "gun" &&
                  <Button size="xs" className="shrink-0" data-sandrounds-use={item.key} title="Equip in first person · Left click fires · Right click aims · R reloads" onClick={() => play(false)}>+ Use</Button>}
                <button type="button" data-sandrounds-step="1" aria-label="The next option" title="The next option (→)" style={{ ...key, flex: "none" }} onClick={() => live.current.step(1)}><ChevronRight size={14} /></button>
              </span>
              <button type="button" data-sandrounds-grid="" aria-pressed={view === "grid"} title={view === "grid" ? "One at a time, on the anvil" : "All of them, in the grid"} style={{ ...key, flex: "none", background: view === "grid" ? "rgba(70,230,255,.3)" : key.background }} onClick={() => show(at, view === "grid" ? "one" : "grid")}><Grid3x3 size={14} />{loaded < count ? `${loaded}/${count}` : null}</button>
              <button type="button" data-sandrounds-close="" aria-label="Put the round away" title="Put the round away" style={{ ...key, flex: "none" }} onClick={shut1}><X size={14} /></button>
            </div>
            {handOn ? null : <SendRound id={now!.s.id} title={now!.title} several={now!.s.kind === "round" || now!.s.d.multi !== false} onPicks={onPicks} style={{ maxWidth: slim ? 260 : 420 }} />}
            {versions.length > 1 ? <span data-sandrounds-version={open} className="flex items-center" style={{ gap: 3 }} role="group" aria-label="Versions">
              <button type="button" data-sandrounds-ver="-1" aria-label="The version before" title="The version before" style={key} onClick={() => { const r = versions[turn(vi - 1, versions.length)]!; goTo(r.s.id, r.items.some((x) => x.key === at) ? at : r.items[0]!.key, view, -1); }}><ChevronLeft size={14} /></button>
              <span style={{ color: DIM }}>v{/\d+$/.exec(open)?.[0] ?? vi + 1}</span>
              <button type="button" data-sandrounds-ver="1" aria-label="The next version" title="The next version" style={key} onClick={() => { const r = versions[turn(vi + 1, versions.length)]!; goTo(r.s.id, r.items.some((x) => x.key === at) ? at : r.items[0]!.key, view, 1); }}><ChevronRight size={14} /></button>
            </span> : null}
            {shut.length && !views ? <button type="button" data-sandrounds-cards-back="" title="The closed cards back" style={key} onClick={() => { openCards(); stand?.setLit(true); }}>+{shut.length}</button> : null}
          </> : null}
          {/* 🎛 SANDGUN3 (J, 16 Dec, note 170: "get rid of the opal thing"): no pet strip in the bar; Q still gives what is in your hand */}
          {gunKit || (stage()?.holding?.kind === "gun" && stage()?.holding?.url) || (!held0 && item && shoots && stand?.shown?.item.url) ? <button type="button" data-sandrounds-tune={tuneOpen ? "1" : "0"} aria-pressed={tuneOpen} title="Gun & ADS tuning: ADS size, distance, position, damage, bullets, reload, fire rate, kick" style={{ ...key, background: tuneOpen ? "rgba(70,230,255,.3)" : key.background }} onClick={() => setTuneOpen(!tuneOpen)}><SlidersHorizontal size={14} /></button> : null}
          {gunKit && <Button size="xs" className="rounded-full" data-sandrounds-parts="" shortcut="u" aria-expanded={parts.open} onClick={() => gunKit.key("KeyU")}>Parts</Button>}
          {said ? <span role="status" data-sandrounds-said="" style={{ color: "#b8f5c8" }}>{said}</span> : null}
        </div>
      </div>
    </div>
  );
}
/** 🎛 SANDGUN3: the thing a round is about ("Desert Eagle, round 3: wider…" is the Desert Eagle). */
const thingOf = (title: string) => title.replace(/^[^\p{L}\p{N}]+/u, "").split(/,|:| round \d| — | - /i)[0]!.trim().toLowerCase();
/** A clip's name without its prefix: g_reload_empty is "reload empty". */
const clipLabel = (n: string) => n.replace(/^.+?_[a-z]_(?=[a-z])/i, "").replace(/^(g|h|rn|[a-z]+_[a-z]+)_(?=[a-z])/i, "").replace(/[_-]+/g, " ").replace(/^./, c => c.toUpperCase());
/** 🎪 SANDSTAGE (J, 13 Dec: "leaving that rightside gap"): what really stands at the right now, not the width kept for a closed pane. */
function sideOf(root: HTMLElement | null, el: DOMRect, kept: number): number {
  if (!root || kept < 60) return kept;
  let left = el.right;
  for (const e of root.querySelectorAll<HTMLElement>("[data-model-pane],[data-sandbox-panel],[data-sim-swap-list],[data-model-grid]")) { const b = e.getBoundingClientRect(); if (b.width > 40 && b.height > 40 && b.left > el.left + el.width / 2) left = Math.min(left, b.left); }
  return Math.round(el.right - left + 8);
}
const small: React.CSSProperties = { height: 18, minWidth: 16, padding: "0 2px", borderRadius: 5, color: "#fff", background: "rgba(255,255,255,.07)", border: 0, font: "700 11px Inter, system-ui, sans-serif", display: "inline-grid", placeItems: "center", cursor: "pointer" };

/** A press on a model of the grid brings it down onto the anvil. True while the grid is up: the ground takes no pings. */
export function pressRound(st: ModelStage, x: number, y: number): boolean {
  const s = st.rounds;
  if (!s) return false;
  const ray = st.rayAt(x, y), who = s.press(ray);
  if (who && s.arriving) { send(st, who.key); return true; }
  /* 🎪 SANDSTAGE: pressed on the villager he reloads; on the gun in his hand, it is up over the anvil */
  /* 🎪 SANDSTAGE2 (J: "have it over the anvil or attaachment workshop bench"): a gun with parts that come off comes up with
     them set apart, the anvil's attachment bench, so each can be taken off and put back at once */
  if (who) { if (who.held) { const a = st.anvil; if (a?.now) { a.lift(); if (a.forge.parts.length) a.forge.setApart(true); st.wakeFights(); } } return true; }
  if (!s.id || s.view !== "grid") return false;
  const k = s.hit(ray);
  if (k) send(st, k);
  return s.arriving ? !!k : true;
}
function send(st: ModelStage, k: string) {
  st.renderer.domElement.closest("[data-float-model]")?.querySelector("[data-sandrounds]")?.dispatchEvent(new CustomEvent("sandrounds:pick", { detail: k }));
}
