"use client";
/**
 * 📏 SIZECHART: the chart while it is open: every change J makes, undo and redo, and where it is kept: this browser
 * (every part of the Builder reads it there at once) and, through the Helper, `handovers/mobs/mobs.json` on his PC.
 */
import { create } from "zustand";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { SIZES_KEY, sizeKey } from "@/features/creatures/sizes";
import { CHART_EVENT, CHART_KEY, EMPTY, changesOf, exportFile, mobOf, noteCame, readChart, savedChart, withHeight, withPick, type Cell, type Change, type Chart, type Dims } from "./chart";

type Sizes = Record<string, number>;
type Snap = { chart: Chart; sizes: Sizes };
type Kept = "idle" | "saving" | "pc" | "browser";
type State = {
  chart: Chart; past: Snap[]; next: Snap[];
  /** what the last new size changed on the apex chart */
  changes: Change[];
  /** where the last save reached: the PC too, or this browser only */
  kept: Kept;
  /** the two he asked to see standing together (the sandbox takes it, `live.ts`) */
  pair: { a: string; b: string; at: number } | null;
};
export const useChart = create<State>()(() => ({ chart: EMPTY, past: [], next: [], changes: [], kept: "idle", pair: null }));

const readSizes = (): Sizes => { try { return (JSON.parse(localStorage.getItem(SIZES_KEY) ?? "{}") ?? {}) as Sizes; } catch { return {}; } };
const now = (): Snap => ({ chart: useChart.getState().chart, sizes: readSizes() });

let timer = 0;
/** To the PC a moment after the last change (no Helper, or an older one: it stays in this browser and the page says so). */
function toPc() {
  window.clearTimeout(timer);
  useChart.setState({ kept: "saving" });
  timer = window.setTimeout(() => {
    void fetch(`${HELPER_ORIGIN}/lanes/mobs`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(exportFile(useChart.getState().chart)), cache: "no-store", signal: AbortSignal.timeout(8000) })
      .then((r) => useChart.setState({ kept: r.ok ? "pc" : "browser" }), () => useChart.setState({ kept: "browser" }));
  }, 500);
}
/** Writes the chart (and the sandbox sliders' own sizes) and tells every open view. */
function write(chart: Chart, sizes?: Sizes) {
  const c = { ...chart, at: Date.now() };
  try { localStorage.setItem(CHART_KEY, JSON.stringify(c)); if (sizes) localStorage.setItem(SIZES_KEY, JSON.stringify(sizes)); } catch { /* this visit only */ }
  useChart.setState({ chart: c });
  window.dispatchEvent(new Event(CHART_EVENT));
  toPc();
}
function change(chart: Chart, sizes: Sizes | undefined, was: Snap) {
  useChart.setState((s) => ({ past: [...s.past, was].slice(-80), next: [], changes: changesOf(was.chart, chart) }));
  write(chart, sizes);
}

/** The mob's own file was measured (or another take is shown): its natural size goes in, no step to undo. */
export function learn(id: string, name: string, file: string, came: Dims) {
  noteCame(file, came);
  const { chart } = useChart.getState(), had = chart.mobs[id];
  if (had && had.file === file && had.name === name && Math.abs(had.came.h - came.h) < 0.005 && Math.abs(had.came.l - came.l) < 0.005) return;
  /* a size he gave this very file in a sandbox, before there was a chart, is the size he wants */
  const own = had?.height === undefined ? readSizes()[sizeKey(file)] : undefined;
  const height = had?.height ?? (own ? Math.round(came.h * own * 100) / 100 : undefined);
  const next: Chart = { ...chart, mobs: { ...chart.mobs, [id]: { name, file, came, ...(height ? { height } : {}) } } };
  useChart.setState({ chart: next });
  try { localStorage.setItem(CHART_KEY, JSON.stringify(next)); } catch { /* this visit only */ }
  window.dispatchEvent(new Event(CHART_EVENT));
}
/** Mobs that left the library go from the chart (their picks stay, for when they come back). */
export function keepOnly(ids: readonly string[]) {
  const { chart } = useChart.getState();
  if (Object.keys(chart.mobs).every((id) => ids.includes(id))) return;
  useChart.setState({ chart: { ...chart, mobs: Object.fromEntries(Object.entries(chart.mobs).filter(([id]) => ids.includes(id))) } });
}

/** J's height for a mob (null: as it came). Every take of it follows, so a slider one of them had on its own lets go. */
export function setHeight(id: string, h: number | null) {
  const was = now(), next = withHeight(was.chart, id, h);
  if (next.mobs[id]?.height === was.chart.mobs[id]?.height) return;
  const mine = new Set([sizeKey(was.chart.mobs[id]!.file), ...takesOf(id).map(sizeKey)]);
  change(next, Object.fromEntries(Object.entries(was.sizes).filter(([k]) => !mine.has(k))), was);
}
export function resetAll() {
  const was = now();
  let next = was.chart;
  for (const id of Object.keys(next.mobs)) next = withHeight(next, id, null);
  const mine = new Set(Object.keys(next.mobs).flatMap((id) => [next.mobs[id]!.file, ...takesOf(id)]).map(sizeKey));
  change(next, Object.fromEntries(Object.entries(was.sizes).filter(([k]) => !mine.has(k))), was);
}
export function setPick(a: string, b: string, p: { is: Cell; why: string } | null) {
  const was = now();
  change(withPick(was.chart, a, b, p), undefined, was);
  useChart.setState({ changes: [] });
}
function step(from: "past" | "next", to: "past" | "next") {
  const s = useChart.getState(), snap = s[from].at(-1);
  if (!snap) return;
  const here = now();
  useChart.setState({ [from]: s[from].slice(0, -1), [to]: [...s[to], here], changes: changesOf(here.chart, snap.chart) } as Partial<State>);
  /* what was measured since is kept: only J's own answers go back */
  let chart: Chart = { ...here.chart, picks: snap.chart.picks };
  for (const id of Object.keys(chart.mobs)) chart = withHeight(chart, id, snap.chart.mobs[id]?.height ?? null);
  write(chart, snap.sizes);
}
export const undo = () => step("past", "next");
export const redo = () => step("next", "past");

/** Every take of each mob in the library (the page fills it from the Helper's list). */
let takes: Record<string, string[]> = {};
export const setTakes = (t: Record<string, string[]>) => { takes = t; };
const takesOf = (id: string) => takes[id] ?? [];

/** Opening the chart: this browser's, else (a browser that lost its own) the one on the PC. */
export async function openChart() {
  const mine = savedChart();
  useChart.setState({ chart: mine });
  if (mine.at) return;
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/mobs`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    const j = (await r.json()) as { ok?: boolean; file?: unknown };
    const c = j.ok && j.file ? readChart(j.file) : null;
    if (!c?.at || useChart.getState().chart.at) return;
    const here = useChart.getState().chart;
    const chart: Chart = { ...c, mobs: { ...c.mobs, ...Object.fromEntries(Object.entries(here.mobs).map(([id, m]) => [id, { ...m, ...(c.mobs[id]?.height ? { height: c.mobs[id]!.height } : {}) }])) } };
    localStorage.setItem(CHART_KEY, JSON.stringify(chart));
    useChart.setState({ chart, kept: "pc" });
    window.dispatchEvent(new Event(CHART_EVENT));
  } catch { /* no Helper: a fresh chart */ }
}
/** Another tab, or a sandbox's own slider, changed it. */
export const reread = () => useChart.setState({ chart: savedChart() });

export const askPair = (a: string, b: string) => useChart.setState({ pair: { a, b, at: Date.now() } });
export const sameMob = (a: string, b: string) => { const x = mobOf(a), y = mobOf(b); return !!x && x.id === y?.id; };
