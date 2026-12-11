"use client";
/**
 * 📺 TESTBOX: whether the test box is open, where it sits and how big it is (kept between visits), full screen or not,
 * and the list of tests (the Helper's, else the samples). J (6 Dec): "it doesnt have to restart everytime": the list is
 * asked for again every few seconds while the box is open, so a test whose file changed shows up without a reload.
 */
import { create } from "zustand";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { SAMPLE_TESTS as TESTVIEW_SAMPLES } from "./samples";
import { ZOMBIE_TESTS } from "./zombieSamples";
import type { TestEntry } from "./types";

/** The box's own list: 🎥 TESTVIEW's three, then 🧟 ZOMBIEMOD's 15 zombies tests. */
const SAMPLE_TESTS: TestEntry[] = [...TESTVIEW_SAMPLES, ...ZOMBIE_TESTS];

export type Rect = { x: number; y: number; w: number; h: number };
type State = {
  open: boolean; full: boolean; rect: Rect | null; picked: string;
  tests: TestEntry[]; from: "helper" | "samples"; stamp: string;
};

const KEY = "polio.testbox";
const saved = (): Partial<State> => {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<State>; return { rect: s.rect ?? null, picked: s.picked ?? "" }; } catch { return {}; }
};

export const useTestBox = create<State>(() => ({ open: false, full: false, rect: null, picked: "", tests: SAMPLE_TESTS, from: "samples", stamp: "" }));

const keep = () => { const { rect, picked } = useTestBox.getState(); try { localStorage.setItem(KEY, JSON.stringify({ rect, picked })); } catch { /* private window */ } };
export const openTestBox = (picked?: string) => { useTestBox.setState({ ...saved(), open: true, ...(picked ? { picked } : {}) }); };
export const closeTestBox = () => useTestBox.setState({ open: false, full: false });
export const setRect = (rect: Rect) => { useTestBox.setState({ rect }); keep(); };
export const setFull = (full: boolean) => useTestBox.setState({ full });
export const pickTest = (picked: string) => { useTestBox.setState({ picked }); keep(); };

/**
 * The Helper's tests: `GET /testview/tests` answers `{ stamp, tests: TestEntry[] }` (each script read from the mod's
 * `livetests/` folder, its newest row of `testview-results.json`, its try lines, its recorded ticks). `stamp` changes when
 * any of those files changes. No Helper, or one without the route: the samples stay, and the box says so.
 */
export async function refreshTests(): Promise<void> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/testview/tests`, { cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as { stamp?: string; tests?: TestEntry[] };
    if (!Array.isArray(j.tests) || !j.tests.length) throw new Error("empty");
    if (j.stamp && j.stamp === useTestBox.getState().stamp) return;
    useTestBox.setState({ tests: j.tests.filter((t) => t && typeof t.name === "string" && t.script && Array.isArray(t.script.steps)), from: "helper", stamp: j.stamp ?? String(Date.now()) });
  } catch {
    if (useTestBox.getState().from !== "samples") useTestBox.setState({ tests: SAMPLE_TESTS, from: "samples", stamp: "" });
  }
}

/** A recorded frame's address: served by the Helper's picture route from handovers/. */
export const frameUrl = (test: string, tick: number) => `${HELPER_ORIGIN}/lanes/file/open/testview/rec/${encodeURIComponent(test)}/t${String(tick).padStart(4, "0")}.jpg`;
