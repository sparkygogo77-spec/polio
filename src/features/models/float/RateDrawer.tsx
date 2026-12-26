"use client";
/** Floating rating and model controls. Drafts belong to their model even when the hotbar changes. */
import { lowScore, nextReview } from "@/features/verdict/reviewOrder";
import { viewInterval } from "@/core/lib/atRest";
import * as React from "react";
import * as THREE from "three";
import { ChevronDown, ChevronLeft, ChevronRight, GitCompare, LayoutGrid, Sparkles, Star, X } from "lucide-react";
import { useLive } from "@/features/agents/feed";
import { modelTake } from "@/features/agents/shownOption";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { useVerdicts } from "@/features/verdict/verdictStore";
import { useSentRounds } from "@/features/verdict/roundSend";
import { inRound as belongsToRound } from "@/features/verdict/draftRules";
import { recoverDraftOnClear } from "@/features/verdict/autoSave";
import { tookBack, useDrafts } from "@/features/verdict/drafts";
import { scoreColour } from "@/features/verdict/verdictRules";
import { useSandbox } from "@/features/creatures/sandbox";
import { focusActor, heldInView, ratingIsCurrent, selection, takeKey, targetName, useOneFocus } from "./oneFocus";
import { sameFile } from "../spawn";
import { useFloatModels } from "./store";
import { boundStage } from "@/features/tune/stageSettings";
import { equipInSandbox, modelItem } from "@/features/play/inventory";
import type { HeldItem } from "@/features/play/hotbar";
import { usePanels } from "@/features/hub/pane/panels";
import { roundOfTake, type DeskRound } from "@/features/models/roundmix";
import { chosenKeys, isMultiSet, setOf, type PictureRound } from "@/features/agents/lanes";
import { setDraft } from "@/features/verdict/drafts";
import { SCORES, SCORE_FACE } from "@/features/verdict/verdictRules";
import { VerdictButtons } from "@/features/verdict/VerdictButtons";
import { RateScales } from "@/features/rounds/RateScales";
import { hasRates, kindOf } from "@/features/rounds/rateRules";
import { ratesOf, useRates } from "@/features/rounds/rates";
import type { ModelStage } from "../viewer";
import { railRates } from "./consoleLook";
import { changesOf, findTake, partsFor, shownVersions, versionsOf, type DrawerRound, type Version } from "./drawerRules";
import { RoundDiffBar, type RoundDiffBarProps } from "../RoundDiffBar";
import type { ModelVersion } from "../roundDiff";
import { post } from "@/features/agents/panel/MessageVoid";
import { groupByModel, pickFamily, stepVersion } from "./modelVersionNav";
import { an94Name } from "../modelGrid";

/* 🔁 ROUNDDIFF (J [419] "let me scrap whole rounds at once for retry from other inspo", [366] "differences in updates in
   floating boxes off to the sides", [688] "see what each version improved over the other, track my highest rated pieces").
   Open from the drawer: the in-view version against the one before it, his best-rated parts across every version, and
   Scrap Whole Round. A press on a card lights the part when it is on the model in view; it never swaps the model, and an
   older version that scored higher is never put back on its own (J: newer stays unless he picks it). While it is out the
   ChangeBoxes fold: one set of floating boxes on the left, not two. */
let diffShown = false;
const diffSubs = new Set<() => void>();
function setDiffShown(on: boolean) { if (diffShown === on) return; diffShown = on; diffSubs.forEach((f) => f()); }
const useDiffShown = () => React.useSyncExternalStore((f) => { diffSubs.add(f); return () => { diffSubs.delete(f); }; }, () => diffShown, () => false);

type Loose = Record<string, unknown>;
const firstNum = (...xs: unknown[]) => { for (const x of xs) if (typeof x === "number" && Number.isFinite(x)) return x; return 0; };
const strings = (x: unknown): string[] => Array.isArray(x) ? x.filter((s): s is string => typeof s === "string" && !!s) : [];
const strMap = (x: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) if (typeof v === "string") out[k] = v;
  return out;
};
const numMap = (x: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
  return out;
};
const versionId = (v: Version) => `${v.round}/${v.label}`;

/** Each version as the diff reads it: its boxes, faces, clips and parts from the round card, his part scores from Concept details. */
function useModelVersions(all: readonly Version[], scoreOf: (v: Version) => number | undefined): ModelVersion[] {
  const rounds = useLive((s) => s.lanes.feed?.rounds) as unknown as (Loose & { id: string; options?: Loose[] })[] | undefined;
  const rates = useRates((s) => s.all);
  return React.useMemo(() => all.map((v) => {
    const r = (rounds ?? []).find((x) => x.id === v.round);
    const o = (r?.options ?? []).find((x) => x.key === v.key) ?? {};
    const clips = Array.isArray(o.clips) ? o.clips.length : typeof o.clip === "string" && o.clip ? 1 : 0;
    const partScores = { ...numMap(o.part_scores), ...ratesOf(rates, v.round, v.key).parts };
    const partIds = [...new Set([...strings(o.part_ids ?? o.partIds ?? r?.part_ids), ...Object.keys(partScores)])];
    // One name per new part: a doubled rename target would make the diff refuse to draw.
    const seen = new Set<string>(), renames: Record<string, string> = {};
    for (const [from, to] of Object.entries(strMap(o.renames))) if (!seen.has(to)) { seen.add(to); renames[from] = to; }
    return {
      id: versionId(v), boxCount: firstNum(o.box_count, o.boxCount, o.boxes, r?.box_count), faces: firstNum(o.faces, r?.faces),
      clipCount: firstNum(o.clip_count, clips), rating: scoreOf(v) ?? null, partIds, partScores, renames,
      revisions: strMap(o.part_revisions ?? o.revisions),
    };
  }), [all, rounds, rates, scoreOf]);
}

/** Lights a diff card's part when that version is the one in view; otherwise says where it lives. Never swaps the model. */
function lightCard(card: Parameters<RoundDiffBarProps["onHighlight"]>[0], inView: string | undefined): string {
  const st = boundStage() as ModelStage | null;
  if (!card) { st?.clearMark(); return ""; }
  if (card.versionId !== inView) { st?.clearMark(); return `${card.partId} is on ${card.versionId}. Press that version to see it; the model in view stays.`; }
  if (!st) return `${card.partId}: open the model in the sandbox to light it.`;
  const named = meshNames(st), best = new Set(partsFor(card.partId, named.map((x) => x.name)));
  const list = named.filter((x) => best.has(x.name)).map((x) => x.mesh);
  if (!list.length) { st.clearMark(); return `No part named ${card.partId} on this model.`; }
  light(st, list);
  return `Lit on the model: ${card.partId}`;
}

async function pressHelper(body: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  try {
    const r = await post(`${HELPER_ORIGIN}/lanes/press`, body, true, 20_000);
    return r.ok ? { ok: true } : { ok: false, error: `${r.says} Nothing was scrapped; press again when the Helper is on.` };
  } catch {
    return { ok: false, error: "The Helper on your PC is off. Nothing was scrapped; press again when it is on." };
  }
}

const DRAWER_OPEN = 320;
const GLASS = "linear-gradient(180deg, rgba(16,14,34,.92) 0%, rgba(10,9,24,.95) 100%)";
const CARD_BG = "rgba(255,255,255,.045)";
const EDGE = "rgba(190,200,255,.18)";
const INK = "#f3eeff";
const DIM = "#a9b6c8";

/** Detect a visible round rail without taking over an active draft. */
function useRail(): { question: string; option: string } | null {
  const [rail, setRail] = React.useState<{ question: string; option: string } | null>(null);
  React.useEffect(() => {
    const read = () => {
      const el = document.querySelector<HTMLElement>("[data-rate-rail]");
      const next = el ? { question: el.dataset.rateRailFor ?? "", option: el.dataset.rateRail ?? "" } : null;
      setRail((r) => (r?.question === next?.question && r?.option === next?.option ? r : next));
    };
    read(); const t = viewInterval(read, 500);
    return () => window.clearInterval(t);
  }, []);
  return rail;
}

/** This take's versions, newest first, from the Helper's rounds. */
function useVersions(name: string): Version[] {
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  return React.useMemo(() => versionsOf((rounds ?? []) as unknown as DrawerRound[], name, (o) => modelTake(o, HELPER_ORIGIN)), [rounds, name]);
}

/** The score J gave a version (a draft not sent yet counts), or undefined. */
function useScores(): (v: Version) => number | undefined {
  const went = useVerdicts((s) => s.all), draft = useDrafts((s) => s.all);
  return React.useCallback((v: Version) => draft[v.round]?.[v.key]?.score ?? went[v.round]?.[v.key]?.score, [went, draft]);
}

// Drafts already live under question and option. Never carry an editor across targets.
type RatingEdit = { focus: Focus; target: ReturnType<typeof useTarget> };

export type RatingToolbarProps = {
  stage: () => ModelStage | null;
  focus: Focus;
  partIds: readonly string[];
  models: React.ReactNode;
  open: boolean;
  onOpen: () => void;
  notesVisible: boolean;
  onNotes: () => void;
};

export function RateDrawer({ Toolbar, stage, name, open, setOpen: setOpenRaw, onVersion, viewId }: { stage?: () => ModelStage | null; Toolbar?: React.ComponentType<RatingToolbarProps>; name: string; open: boolean; setOpen: (on: boolean) => void; onVersion: (v: Version) => void; /** The floating view this drawer is for: in its sandbox, the panel follows the selected model. */ viewId?: string }) {
  const live = useFocus(name, viewId);
  const target = useTarget(live.name, live.held?.review);
  const [pending, setEdit] = React.useState<RatingEdit | null>(null);
  const edit = pending && pending.focus.id === live.id && pending.focus.url === live.url &&
    pending.focus.name === live.name && pending.focus.held === live.held &&
    pending.target.question === target.question && pending.target.option === target.option ? pending : null;
  const focus = live, active = target;
  const draft = useDrafts(s => s.all[active.question]?.[active.option]);
  const rateAgain = open && tookBack().some(id => belongsToRound(active.question, id));
  const editing = open && !!(edit || rateAgain || draft);
  const begin = (event?: React.SyntheticEvent) => {
    // The hotbar can change between the last React snapshot and a click or keypress.
    if (viewId && !ratingIsCurrent(viewId, live)) {
      event?.preventDefault();
      event?.stopPropagation();
      return;
    }
    if (!edit) setEdit({ focus: live, target });
  };
  React.useLayoutEffect(() => {
    if (!open || (pending && !edit)) setEdit(null);
    else if (editing && !edit) setEdit({ focus: live, target });
  }, [open, editing, edit, pending, live, target]);
  const cleanName = focus.name;
  const setOpen = setOpenRaw;
  const separatePicker = usePanels(s => s.open.includes("models"));
  const card = React.useRef<HTMLElement>(null);
  const [notesVisible, setNotesVisible] = React.useState(false);
  const [restore, setRestore] = React.useState(false);
  // VerdictButtons owns its text, attachments and Escape/close behavior.
  React.useEffect(() => {
    const el = card.current;
    if (!el) { setNotesVisible(false); return; }
    const sync = () => setNotesVisible(!!el.querySelector("[data-verdict-words]"));
    sync();
    const observer = new window.MutationObserver(sync);
    observer.observe(el, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [open]);
  React.useEffect(() => {
    if (!restore || !open) return;
    const el = card.current;
    const input = el?.querySelector<HTMLTextAreaElement>("[data-verdict-words]");
    if (input) {
      input.focus();
      input.scrollIntoView?.({ block: "center" });
      setRestore(false);
    } else el?.querySelector<HTMLButtonElement>("[data-verdict-why]")?.click();
  }, [restore, open, notesVisible, editing]);
  const onNotes = () => {
    const close = card.current?.querySelector<HTMLButtonElement>("[data-verdict-close]");
    if (close) { close.click(); return; }
    setOpen(true);
    begin();
    setRestore(true);
  };
  const pickVersion = (v: Version) => {
    const next = { ...v, name: targetName(v.name) };
    if (focus.held) {
      const item = modelItem(next);
      if (item) equipInSandbox(boundStage(), { ...item, review: { question: v.round, option: v.key } });
    } else if (focus.guest) useSandbox.getState().swap(focus.guest, { name: next.name, url: v.url });
    else onVersion(next);
  };
  const all = useVersions(cleanName);
  const [older, setOlder] = React.useState(false);
  const scoreOf = useScores();
  const [reveal, setReveal] = React.useState(false);
  /* 🧹 WAVE22 (J: "make everything navigatable by the model before versions"): a round that combined models no longer
     mixes their versions: the model first (its chips), then its own versions, newest first, each rated where it was. */
  const families = React.useMemo(() => groupByModel(all), [all]);
  const [familyPick, setFamilyPick] = React.useState<string | null>(null);
  React.useEffect(() => { setFamilyPick(null); }, [cleanName]);
  const family = pickFamily(families, familyPick);
  const mine = React.useMemo(() => (family ? family.versions.map((x) => x.v) : all), [family, all]);
  const numberOf = React.useMemo(() => new Map(family?.versions.map((x) => [x.v, x.n] as const) ?? []), [family]);
  const kept = mine.filter(v => !lowScore(scoreOf(v)));
  const { shown, hidden } = shownVersions(reveal ? mine : kept, older);
  const inFamily = mine.find((v) => v.current) ?? null;
  const stepIn = (by: number) => { if (!family) return; const next = stepVersion(family, inFamily ? `${inFamily.round}:${inFamily.key}` : null, by); if (next && !next.current) pickVersion(next); };
  const onLow = () => {
    setReveal(false);
    const next = nextReview(all, all.findIndex(v => v.current), 1, v => v.current ? 1 : scoreOf(v));
    if (next) { pickVersion(next); return; }
    if (focus.held) return;
    const other = nextReview(focus.members, focus.members.findIndex(m => m.id === focus.id), 1, m => {
      if (m.id === focus.id) return 1;
      const q = takeKey(m.name);
      return useDrafts.getState().all[q]?.take?.score ?? useVerdicts.getState().all[q]?.take?.score;
    });
    if (other?.id === "held") pickHand();
    else if (other) focusActor(other.id);
    else setOpen(false);
  };
  // A rail poll can claim an idle card, never one with work in progress.
  React.useLayoutEffect(() => {
    if (!edit) return;
    return useSentRounds.subscribe((next, prev) => {
      const sent = next.list.at(-1);
      if (!sent || sent === prev.list.at(-1) || !belongsToRound(active.question, sent.id) || tookBack().includes(sent.id)) return;
      const row = sent.rows?.find(r => r.question === active.question && r.option === active.option);
      setEdit(null);
      if (lowScore(row?.draft.score)) onLow();
    });
  }, [edit, active, onLow]);
  const rail = useRail();
  const models = useModelVersions(all, scoreOf);
  const [diffOpen, setDiffOpen] = React.useState(false);
  const [diffSaid, setDiffSaid] = React.useState("");
  const nowAt = Math.max(0, all.findIndex((v) => v.current));
  const diffNext = models[nowAt], diffPrev = models[nowAt + 1] ?? diffNext;
  const diffRound = all[nowAt]?.round;
  const diffOut = open && diffOpen && !!diffNext && !!diffRound;
  React.useEffect(() => { setDiffShown(diffOut); }, [diffOut]);
  React.useEffect(() => () => { setDiffShown(false); }, []);
  const diffLit = React.useRef(false);
  React.useEffect(() => { if (!diffOut) { setDiffSaid(""); if (diffLit.current) { diffLit.current = false; boundStage()?.clearMark(); } } }, [diffOut]);
  const onDiffCard: RoundDiffBarProps["onHighlight"] = (card) => { diffLit.current = !!card; setDiffSaid(lightCard(card, diffNext?.id)); };
  const stop = { onPointerDown: (e: React.PointerEvent) => e.stopPropagation(), onPointerUp: (e: React.PointerEvent) => e.stopPropagation(), onWheel: (e: React.WheelEvent) => e.stopPropagation() };
  // Model tools and the editor follow the same live selection.
  const rounds = useLive(s => s.lanes.feed?.rounds);
  const current = (rounds as unknown as (Loose & { id: string; options?: Loose[] })[] | undefined)
    ?.find(r => r.id === target.question || target.question.startsWith(r.id + "/"));
  const option = current?.options?.find(o => o.key === target.option);
  const partIds = strings(option?.part_ids ?? option?.partIds ?? current?.part_ids);
  const toolbar = Toolbar && stage && <Toolbar stage={stage} open={open} onOpen={() => setOpen(true)} focus={live}
    notesVisible={notesVisible} onNotes={onNotes} partIds={partIds}
    models={live.inSandbox && !separatePicker ? <ModelsHere stage={stage} focus={live} onAll={() => {
      usePanels.getState().flip("models");
    }} /> : null} />;
  if (!open) return <div className="pointer-events-auto overflow-y-auto" data-rate-drawer="folded" {...stop}>{toolbar}</div>;
  const review = focus.held?.review;
  const inRound = review ? rail?.question === review.question && rail.option === review.option : railRates(rail, all.find((v) => v.current));
  const currentVersion = all.find((v) => v.current);
  const currentScore = currentVersion ? scoreOf(currentVersion) : undefined;
  return (<>
    {diffOut && diffNext && diffPrev && diffRound ? (
      <div data-round-diff-overlay={diffRound} className="pointer-events-none absolute inset-y-0 left-0" style={{ right: DRAWER_OPEN + 16, zIndex: 5 }} {...stop}>
        <RoundDiffBar roundId={diffRound} prev={diffPrev} next={diffNext} history={models.slice(nowAt + 2).reverse()}
          onHighlight={onDiffCard} onPress={(body) => pressHelper(body as unknown as Record<string, unknown>)} />
      </div>
    ) : null}
    <div className="pointer-events-auto max-h-[60%] shrink-0 overflow-y-auto" {...stop}>{toolbar}</div>
    <aside ref={card} data-rate-drawer="open" data-one-panel={focus.id} aria-label={`Rate ${cleanName}`} className="pointer-events-auto flex min-h-0 flex-col gap-2 overflow-y-auto rounded-2xl"
      style={{ width: "100%", padding: 10, background: GLASS, backdropFilter: "blur(14px)", border: `1px solid ${EDGE}`, boxShadow: "-12px 0 32px rgba(0,0,0,.45)", color: INK, font: "500 12px Inter, system-ui, sans-serif", transition: "width .18s ease", zIndex: 5 }} {...stop}>
      <header className="flex items-center gap-2 rounded-xl px-2.5 py-2" style={{ background: CARD_BG, border: `1px solid ${EDGE}` }}>
        <Star className="size-4 shrink-0" style={{ color: "#ffd166" }} fill="currentColor" />
        <div className="min-w-0 flex-1">
          <b data-one-panel-focus={cleanName} className="block truncate text-[13px] leading-tight" title={cleanName}>Rating {cleanName}</b>
          <span className="block truncate text-[10.5px]" style={{ color: DIM }}>{focus.held ? "In hand" : focus.guest ? "Selected in the sandbox" : currentVersion ? `${currentVersion.round} · ${currentVersion.label}` : focus.inSandbox ? "The sandbox's main model" : "In view"}</span>
        </div>
        {currentScore ? <span className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold" style={{ color: "#0b0616", background: scoreColour(currentScore) }}>{currentScore}/10</span> : null}
        <button type="button" data-rate-drawer-fold="" aria-label="Hide rating" title="Hide rating"
          onClick={() => setOpen(false)} className="tactile inline-flex size-7 shrink-0 items-center justify-center rounded-lg hover:bg-white/10" style={{ border: "1px solid rgba(255,255,255,.12)" }}><ChevronRight className="size-4" /></button>
      </header>
      {/* 🧭 C96-MENU-03 (J's screenshot: "A marked · Send" twice, the rail's 1-10 beside this one): one rating and Send in
          view. While the round's own rail and Send are out they are the ones; this card says so. */}
      {inRound && !editing ? (
        <div data-rate-drawer-in-round="" className="rounded-xl p-2.5 text-[11.5px] leading-relaxed" style={{ background: CARD_BG, border: `1px dashed ${EDGE}`, color: DIM }}>
          <b className="block text-[11px] uppercase tracking-wide" style={{ color: INK }}>Rate what you’re holding</b>
          Use the 1–10 scale for the item named above the view. Scores save automatically. Send appears for a marked choice or a note.
        </div>
      ) : <FocusRating key={JSON.stringify([focus.id, focus.url, active.question, active.option])} name={cleanName} target={active} begin={begin} />}
      {diffRound ? (
        <section data-rate-drawer-diff={diffOpen ? "open" : "folded"} className="flex flex-col gap-1 rounded-xl p-2" style={{ background: CARD_BG, border: `1px solid ${EDGE}` }}>
          <button type="button" data-rate-drawer-diff-toggle="" aria-expanded={diffOpen} onClick={() => setDiffOpen((d) => !d)}
            title="What this version changed against the one before, your best-rated parts across versions, and Scrap Whole Round"
            className="tactile flex items-center gap-1.5 rounded-lg px-2 text-left text-[11.5px] font-bold"
            style={{ minHeight: 28, color: diffOpen ? "#1a0d00" : "#ffd9a8", background: diffOpen ? "#ffb866" : "rgba(255,184,102,.1)", border: "1px solid #ffb86688" }}>
            {diffOpen ? <ChevronDown className="size-3.5 shrink-0" /> : <ChevronRight className="size-3.5 shrink-0" />}
            <GitCompare className="size-3.5 shrink-0" />Round diff &amp; scrap
            <span className="ml-auto truncate text-[10.5px] font-semibold" style={{ color: diffOpen ? "#3a2000" : DIM }}>{diffPrev && diffPrev !== diffNext ? "vs older" : "one version"}</span>
          </button>
          {diffOpen && diffSaid ? <span data-rate-drawer-diff-said="" className="px-1 text-[11px]" style={{ color: "#ffb866" }}>{diffSaid}</span> : null}
        </section>
      ) : null}
      {all.length ? (
        <section data-rate-drawer-versions={mine.length} data-rate-drawer-models={families.length} className="flex flex-col gap-1.5 rounded-xl p-2.5" style={{ background: CARD_BG, border: `1px solid ${EDGE}` }}>
          {families.length > 1 ? (
            <div role="radiogroup" aria-label="Pick the model, then its version" data-rate-drawer-family-list="" className="flex flex-wrap gap-1">
              {families.map((f) => {
                const on = f.id === family?.id, best = Math.max(0, ...f.versions.map(({ v }) => scoreOf(v) ?? 0));
                return (
                  <button key={f.id} type="button" role="radio" aria-checked={on} data-rate-drawer-family={f.id} onClick={() => { setFamilyPick(f.id); setOlder(false); }}
                    title={`${f.label}: ${f.versions.length} version${f.versions.length === 1 ? "" : "s"}${best ? ` · best ${best}/10` : ""}${f.current ? " · in view" : ""}`}
                    className="tactile inline-flex max-w-full items-center gap-1 rounded-md px-1.5 text-[11px] font-semibold"
                    style={{ height: 24, color: INK, background: on ? "rgba(128,112,255,.3)" : "rgba(255,255,255,.05)", border: `1px solid ${on ? "rgba(190,175,255,.8)" : "rgba(255,255,255,.12)"}` }}>
                    <span className="min-w-0 truncate" style={{ maxWidth: 120 }}>{f.label}</span>
                    <span style={{ color: DIM }}>{f.versions.length}</span>
                    {f.current ? <span aria-hidden style={{ width: 6, height: 6, borderRadius: 3, background: "#8fd0ff" }} /> : null}
                  </button>
                );
              })}
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-1">
            <b className="min-w-0 truncate text-[11px] uppercase tracking-wide" style={{ color: DIM }}>{families.length > 1 && family ? `${family.label} · ` : ""}Versions ({mine.length})</b>
            {mine.length > 1 ? (
              <span className="flex shrink-0 items-center gap-0.5">
                <button type="button" data-rate-drawer-ver="-1" aria-label="The version before" title="The version before" onClick={() => stepIn(1)} className="tactile inline-flex size-6 items-center justify-center rounded-md" style={{ border: `1px solid ${EDGE}` }}><ChevronLeft className="size-3.5" /></button>
                <button type="button" data-rate-drawer-ver="1" aria-label="The next version" title="The next version" onClick={() => stepIn(-1)} className="tactile inline-flex size-6 items-center justify-center rounded-md" style={{ border: `1px solid ${EDGE}` }}><ChevronRight className="size-3.5" /></button>
              </span>
            ) : <span className="text-[10px]" style={{ color: DIM }}>newest first</span>}
          </div>
          {mine.length > kept.length && <button type="button" data-versions-low={mine.length - kept.length} aria-pressed={reveal} onClick={() => setReveal(v => !v)}
            style={{ color: "#ffc39f", textAlign: "left", fontSize: 12 }}>{reveal ? "Hide low ratings" : "Show " + (mine.length - kept.length) + " rated 1–3"}</button>}
          {shown.map((v) => {
            const sc = scoreOf(v), n = numberOf.get(v);
            return (
              <button key={v.round + ":" + v.key} type="button" data-rate-drawer-row={`${v.round}:${v.key}`} data-version-n={n ?? ""} aria-current={v.current ? "true" : undefined}
                onClick={() => { if (!v.current) pickVersion(v); }} title={`${v.title || v.round}${v.current ? " · in view" : " · press to see it here"}`}
                className="tactile flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors"
                style={{ minHeight: 34, background: v.current ? "rgba(128,112,255,.24)" : "rgba(255,255,255,.04)", border: `1px solid ${v.current ? "rgba(190,175,255,.65)" : "rgba(255,255,255,.1)"}` }}>
                <b className="shrink-0 text-[12px]">{n != null ? `v${n}` : v.label}</b>
                <span className="min-w-0 flex-1 truncate text-[11px]" style={{ color: DIM }}>{n != null ? `${v.label} · ` : ""}{v.title}</span>
                <span className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold" style={{ color: sc ? "#10081c" : DIM, background: sc ? scoreColour(sc) : "rgba(255,255,255,.06)" }}>{sc ? `${sc}/10` : "—"}</span>
              </button>
            );
          })}
          {hidden ? <button type="button" data-rate-drawer-older={hidden} onClick={() => setOlder(true)} className="tactile mt-0.5 rounded-lg text-[11px]" style={{ height: 28, color: DIM, border: `1px dashed ${EDGE}` }}>Show {hidden} older (kept, not shown)</button> : null}
          {older && mine.length > 5 ? <button type="button" data-rate-drawer-prune="" onClick={() => setOlder(false)} className="tactile mt-0.5 rounded-lg text-[11px]" style={{ height: 28, color: DIM, border: `1px dashed ${EDGE}` }}>Hide the older ones</button> : null}
        </section>
      ) : null}
    </aside>
  </>);
}

/** The thing in hand is no sandbox actor: it is what the panel rates once no model is picked over it. */
const pickHand = () => useOneFocus.setState({ pickedOver: null });

// The Play kit changes slots outside React. Its held object is stable between changes.
function watchHand(read: () => void) {
  const timer = viewInterval(read, 50);
  return () => window.clearInterval(timer);
}

interface Focus { url: string; id: string; name: string; guest: string | null; held: HeldItem | null; inSandbox: boolean; members: { id: string; name: string; url?: string }[] }
function useFocus(name: string, viewId?: string): Focus {
  const inSandbox = useSandbox((s) => !!viewId && s.view === viewId);
  useSandbox(s => s.guests);
  useOneFocus(s => s.view === viewId ? s : null);
  useFloatModels(s => s.models.find(m => m.id === viewId));
  const hand = React.useSyncExternalStore(watchHand, () => heldInView(viewId ?? null), () => null);
  // FloatModels passes the focused name, which may already be a guest. Read the
  // real main and all the other actors together from the OneView selection.
  const { actors, focus, held = null } = selection(viewId ?? null, hand);
  const inventory = hand && !(hand.url && actors.some(a => sameFile(a.url, hand.url!)))
    ? { id: "held", name: hand.label, url: hand.url } : null;
  const members = inventory ? [...actors, inventory] : actors;
  const id = focus?.id ?? "main";
  return { url: focus?.url ?? "", id, name: focus?.name ?? targetName(name), guest: id === "main" || held ? null : id, held, inSandbox, members };
}

/** The models in this sandbox, one chip each: a press focuses it (it is then what the panel rates), × takes a guest out. */
function ModelsHere({ stage, focus, onAll }: { stage: () => ModelStage | null; focus: Focus; onAll: () => void }) {
  const sb = useSandbox.getState;
  const select = (id: string) => {
    if (id === "held") { pickHand(); return; }
    if (focusActor(id)) void stage()?.anvil?.show(id).catch(() => {});
  };
  return (
    <section data-one-panel-models={focus.members.length} aria-label="Models here" className="flex flex-col gap-1 rounded-xl p-2" style={{ background: GLASS, color: INK, border: `1px solid ${EDGE}` }}>
      <div className="flex items-center gap-1.5">
        <b className="min-w-0 truncate text-[11px] uppercase tracking-wide" title={`Models here (${focus.members.length})`} style={{ color: DIM }}>Models here ({focus.members.length})</b>
        <button type="button" data-one-panel-all="" onClick={onAll} title="Every model with its pictures, clone and settings (opens the full picker)"
          className="tactile ml-auto inline-flex shrink-0 items-center whitespace-nowrap gap-1 rounded-md px-1.5 text-[10.5px]" style={{ height: 22, color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}` }}><LayoutGrid className="size-3" />All / add</button>
      </div>
      <div role="radiogroup" aria-label="Which model this panel rates" className="flex flex-wrap gap-1"
        onKeyDown={(e) => { if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return; e.preventDefault(); const i = focus.members.findIndex((m) => m.id === focus.id), n = focus.members[(i + (e.key === "ArrowRight" ? 1 : focus.members.length - 1)) % focus.members.length]!; select(n.id); }}>
        {focus.members.map((m) => {
          const on = m.id === focus.id, shown = an94Name(m.name, m.url) ?? m.name;
          return (
            <span key={m.id} className="inline-flex max-w-full items-center rounded-md" style={{ background: on ? "rgba(128,112,255,.3)" : "rgba(255,255,255,.05)", border: `1px solid ${on ? "rgba(190,175,255,.8)" : "rgba(255,255,255,.12)"}` }}>
              <button type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} data-one-panel-model={m.id} onClick={() => select(m.id)} title={`${shown}: ${on ? "this panel rates it" : "rate this one instead"}`}
                className="tactile min-w-0 break-normal truncate px-1.5 text-left text-[11px] font-semibold" style={{ height: 24, maxWidth: 200, color: INK }}>{shown}</button>
              {m.id !== "main" && m.id !== "held" ? <button type="button" data-one-panel-remove={m.id} aria-label={`Take ${shown} out of the sandbox`} title="Take it out of the sandbox" onClick={() => sb().remove(m.id)}
                className="tactile inline-flex size-5 items-center justify-center rounded" style={{ color: DIM }}><X className="size-3" /></button> : null}
            </span>
          );
        })}
      </div>
    </section>
  );
}

/** The question and option a take is rated under (the same as the sandbox's own verdict buttons). */
function useTarget(name: string, review?: HeldItem["review"]): { question: string; option: string; chosen: boolean } {
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  return React.useMemo(() => {
    const hit = roundOfTake((rounds ?? []) as unknown as DeskRound[], name);
    const r = hit?.round as unknown as PictureRound | undefined, set = r && hit ? setOf(r, hit.option.key) : undefined;
    const question = hit ? (r && isMultiSet(r) && set ? `${r.id}/${set.key}` : hit.round.id) : takeKey(name);
    if (review && (question !== review.question || hit?.option.key !== review.option)) return { ...review, chosen: false };
    return { question, option: hit ? hit.option.key : "take", chosen: !!(hit && set && chosenKeys(set).includes(hit.option.key)) };
  }, [rounds, name, review]);
}

/** Down the left, 10 at the top to 1 at the foot; beside it Concept details (the only thing that folds out), his words and tags. */
function FocusRating({ name, target: t, begin }: { name: string; target: ReturnType<typeof useTarget>; begin: () => void }) {
  const went = useVerdicts((s) => s.all[t.question]?.[t.option]), draft = useDrafts((s) => s.all[t.question]?.[t.option]);
  // Keep the whole draft through a transient store clear, including words and an explicitly cleared score.
  React.useLayoutEffect(() => recoverDraftOnClear(t.question, t.option, () => {
    const busy = useSentRounds.getState().busy;
    return !!busy && belongsToRound(t.question, busy);
  }), [t.question, t.option]);
  const score = draft?.score ?? went?.score;
  const [details, setDetails] = React.useState(false);
  React.useEffect(() => setDetails(false), [t.question, t.option]);
  const scored = useRates((s) => hasRates(ratesOf(s.all, t.question, t.option)));
  const col = React.useRef<HTMLDivElement>(null);
  const rate = (n: number) => {
    setDraft(t.question, t.option, score === n ? { score: undefined } : { score: n, at: Date.now() });
  };
  const UP = [...SCORES].reverse();
  return (
    <section onPointerDownCapture={begin} onClickCapture={begin} onKeyDownCapture={begin} onInputCapture={begin} data-one-panel-rating={t.question} data-score={score ?? ""} className="flex gap-2 rounded-xl p-2" style={{ background: CARD_BG, border: `1px solid ${EDGE}` }}>
      <div ref={col} role="radiogroup" aria-label={`Rate ${name}, 1 to 10`} data-one-panel-scores="" className="flex shrink-0 flex-col gap-[3px]" style={{ width: 38 }}
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          const cur = score ?? 5, n = Math.max(1, Math.min(10, cur + (e.key === "ArrowUp" ? 1 : -1)));
          setDraft(t.question, t.option, { score: n, at: Date.now() });
          col.current?.querySelector<HTMLElement>(`[data-one-panel-score="${n}"]`)?.focus();
        }}>
        {UP.map((n) => {
          const on = score === n;
          return (
            <button key={n} type="button" role="radio" aria-checked={on} tabIndex={on || (!score && n === 10) ? 0 : -1} data-one-panel-score={n}
              title={`${n}/10 ${SCORE_FACE[n]?.face ?? ""}${on ? " (press again to clear)" : ""}: kept as a draft until Send`} onClick={() => rate(n)}
              className="tactile flex items-center justify-center rounded-md text-[12px] font-extrabold"
              style={{ height: 25, color: on ? "#0b0616" : INK, background: on ? scoreColour(n) : "rgba(255,255,255,.05)", border: `1.5px solid ${on ? scoreColour(n) : score && n < score ? `${scoreColour(score)}66` : "rgba(255,255,255,.14)"}` }}>{n}</button>
          );
        })}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {t.chosen ? <span style={{ color: "#3dffae", fontWeight: 800, fontSize: 11.5 }}>✓ Picked in the round</span> : null}
        <button type="button" data-one-panel-details="" aria-expanded={details} onClick={() => setDetails((d) => !d)}
          title="Concept, execution, detail, a checklist of reasons, and each part on its own"
          className="tactile flex items-center gap-1.5 rounded-lg px-2 text-left text-[11.5px] font-bold" style={{ minHeight: 28, color: scored ? "#04121c" : "#cfd6ff", background: scored ? "#8fd0ff" : "rgba(143,208,255,.1)", border: "1px solid #8fd0ff88" }}>
          {details ? <ChevronDown className="size-3.5 shrink-0" /> : <ChevronRight className="size-3.5 shrink-0" />}Concept details{scored ? " ✓" : ""}
        </button>
        {details ? <div data-one-panel-scales="" className="min-w-0"><RateScales question={t.question} option={t.option} label={name} kind={kindOf({ id: t.question, title: name, options: [{ picture: "x" }] })} /></div> : null}
        <VerdictButtons question={t.question} option={t.option} size="tiny" subject={name} bare send={{ id: t.question, title: name }} />
      </div>
    </section>
  );
}

// A scale is relative to the size loaded by the sandbox (including the size chart).
const originalSizes = new WeakMap<THREE.Object3D, number>();
function ratingModel(st: ModelStage | null, focus: Focus) {
  if (!st || st.disposed) return null;
  const pass = focus.held ? st.playKit()?.passNow(st.camera) : null;
  const guest = focus.guest ? st.guests.find(g => g.id === focus.guest && g.url === focus.url) : null;
  const item = st.anvil?.now;
  const root = focus.held ? pass?.roots.find(r => r.kind !== "arm")?.root
    : focus.guest ? guest?.root ?? (item?.id === focus.id ? item.root : null) : st.root;
  if (!root) return null;
  const base = originalSizes.get(root) ?? (root === st.root ? st.sized : guest?.size ?? root.scale.x);
  originalSizes.set(root, base);
  return {
    st, root, scene: pass?.scene ?? st.scene,
    resize(scale: number) {
      if (root === st.root) st.setSize(base * scale);
      else if (guest) guest.setSize(base * scale);
      else root.scale.setScalar(base * scale);
      st.dirty = true;
    },
  };
}

// Guests and first-person copies finish loading independently of the main model.
export function useRatingModel(stage: () => ModelStage | null, focus: Focus, scale: number, enabled: boolean, part: string | null) {
  const [model, setModel] = React.useState<ReturnType<typeof ratingModel>>(null);
  React.useEffect(() => {
    const read = () => {
      const next = ratingModel(stage(), focus);
      setModel(old => old?.root === next?.root ? old : next);
    };
    read();
    const timer = viewInterval(read, 300);
    return () => window.clearInterval(timer);
  }, [stage, focus.id, focus.url, focus.held]);
  React.useEffect(() => { model?.resize(scale); }, [model, scale]);
  const meshes = React.useMemo(() => {
    const list: { mesh: THREE.Mesh; label: string; names: string[] }[] = [];
    if (enabled && model) model.root.traverse(o => {
      if (!(o as THREE.Mesh).isMesh || o.name.startsWith("__")) return;
      const names: string[] = [];
      for (let node: THREE.Object3D | null = o; node; node = node.parent) {
        if (node.name) names.push(node.name);
        if (node === model.root) break;
      }
      list.push({ mesh: o as THREE.Mesh, label: o.name || "Mesh " + (list.length + 1), names });
    });
    return list;
  }, [model, enabled]);
  const selected = React.useMemo(() => {
    if (!part) return [];
    const exact = meshes.filter(m => m.label === part || m.names.includes(part));
    if (exact.length) return exact;
    const best = new Set(partsFor(part, meshes.map(m => m.names.join(" "))));
    return meshes.filter(m => best.has(m.names.join(" ")));
  }, [meshes, part]);
  React.useEffect(() => {
    if (!model || !selected.length) return;
    // Keep this marker separate from the round diff and draw held parts in the hand pass.
    const box = new THREE.Box3();
    const marker = new THREE.Box3Helper(box, 0xffa23a);
    model.scene.add(marker);
    let frame = 0;
    const follow = () => {
      box.makeEmpty();
      for (const { mesh } of selected) box.expandByObject(mesh);
      frame = requestAnimationFrame(follow);
    };
    follow();
    model.st.dirty = true;
    return () => {
      cancelAnimationFrame(frame);
      marker.removeFromParent();
      marker.dispose();
      model.st.dirty = true;
    };
  }, [model, selected]);
  return { meshes, matched: !!selected.length, ready: !!model };
}

/** The meshes of the model, each with its name and its parents' names (a glTF mesh is often "Mesh_12" under "barrel"). */
function meshNames(st: ModelStage): { mesh: THREE.Mesh; name: string }[] {
  return st.meshes().map((mesh) => {
    const bits: string[] = [];
    for (let o: THREE.Object3D | null = mesh; o && bits.length < 4; o = o.parent) if (o.name) bits.push(o.name);
    return { mesh, name: bits.join(" ") };
  });
}

/** Lights every mesh in `list` with one orange box round them all. */
function light(st: ModelStage, list: THREE.Mesh[]) {
  if (list.length === 1) { st.mark(list[0]!); return; }
  st.clearMark();
  const box = new THREE.Box3();
  for (const m of list) box.expandByObject(m);
  const helper = new THREE.Box3Helper(box, 0xffa23a);
  st.scene.add(helper);
  (st as unknown as { marker: THREE.Object3D | null }).marker = helper;
  st.dirty = true;
}

export function ChangeBoxes({ name, stage, left, top }: { name: string; stage: () => ModelStage | null; left: number; top: number }) {
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  const changes = React.useMemo(() => { const hit = findTake((rounds ?? []) as unknown as DrawerRound[], name); return changesOf(hit?.round, hit?.option); }, [rounds, name]);
  const [on, setOn] = React.useState<number | null>(null);
  const [lit, setLit] = React.useState("");
  React.useEffect(() => { setOn(null); setLit(""); }, [name]);
  React.useEffect(() => () => { stage()?.clearMark(); }, [stage]);
  const diffUp = useDiffShown();
  if (!changes.length || diffUp) return null;
  const press = (i: number) => {
    const st = stage();
    if (on === i) { setOn(null); setLit(""); st?.clearMark(); return; }
    setOn(i);
    if (!st) { setLit(""); return; }
    const named = meshNames(st), c = changes[i]!;
    const best = new Set(partsFor(c.says, named.map((x) => x.name)));
    const list = named.filter((x) => best.has(x.name)).map((x) => x.mesh);
    if (list.length) { light(st, list); setLit(named.find((x) => x.mesh === list[0])!.name.split(" ")[0]!); return; }
    /* The words name no part: the box's place on the take's picture, when the chat gave one, read on the model. */
    if (c.box) {
      const r = st.renderer.domElement.getBoundingClientRect(), hit = st.pick(r.left + (c.box[0] + c.box[2] / 2) * r.width, r.top + (c.box[1] + c.box[3] / 2) * r.height);
      if (hit) { st.mark(hit.mesh); setLit(hit.name); return; }
    }
    st.clearMark(); setLit("");
  };
  return (
    <div data-change-boxes={changes.length} aria-label="What is new on this take" className="absolute flex flex-col gap-1.5 overflow-y-auto"
      style={{ left: Math.max(96, left), top, width: 210, maxWidth: 'calc(100% - 104px)', maxHeight: `calc(100% - ${top + 120}px)`, zIndex: 4 }}
      onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <b className="flex items-center gap-1 text-[11px] uppercase tracking-wide" style={{ color: "#ffd166", textShadow: "0 1px 2px #000" }}><Sparkles className="size-3.5" />New on this take</b>
      {changes.map((c, i) => (
        <button key={i} type="button" data-change-box={i} aria-pressed={on === i} onClick={() => press(i)}
          title={on === i ? "Press again to put the light out" : "Press to light this on the model"}
          className="tactile rounded-lg px-2.5 py-1.5 text-left text-[12px] leading-snug"
          style={{ color: INK, background: on === i ? "rgba(255,162,58,.24)" : "rgba(12,8,24,.86)", border: `1.5px solid ${on === i ? "#ffa23a" : EDGE}`, boxShadow: on === i ? "0 0 0 2px rgba(255,162,58,.35)" : "0 2px 6px rgba(0,0,0,.35)" }}>
          {c.says}
          {on === i ? <span data-change-lit={lit} className="mt-1 block text-[11px] font-semibold" style={{ color: lit ? "#ffb866" : DIM }}>{lit ? `Lit on the model: ${lit}` : "No part by that name on this model"}</span> : null}
        </button>
      ))}
    </div>
  );
}
