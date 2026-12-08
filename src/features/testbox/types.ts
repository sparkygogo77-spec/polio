import type { TestScript } from "./sim";

/** The game's own last result of a test (`testview-results.json`: a gametest or a run in J's world). */
export type LastResult = { result: "pass" | "fail" | string; ran?: string; at?: string; notes?: string[] };

/** One test the box lists: its script (what the replay plays), its last game result, its try lines. */
export type TestEntry = {
  name: string;
  script: TestScript;
  last?: LastResult | null;
  tries?: { try: string; expect: string }[];
  /** Ticks with a recorded frame (way C): the box loads `open/testview/rec/<name>/t<tick 4 digits>.jpg` through the Helper. */
  recorded?: number[];
  /** "game" when the frames came from J's own game (his shaders), "client" from the off-screen recorder. */
  recordedIn?: "game" | "client";
};
