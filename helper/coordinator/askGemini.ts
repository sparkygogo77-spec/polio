/**
 * ♊ GEMREVIEW2 (J, 16 Dec: "build the gemini everything"): Gemini as the coordinator's Lead.
 *
 * The same `Ask` contract as `claudeAsk` (ask.ts), sent through `nanolink.ts` to J's signed-in Gemini window in his
 * Brave: his own Gemini plan, no API key, so no API fees and no Claude tokens for planning. From J's Gemini pack
 * (handovers/open/gemini-pack), changed where the code review found trouble:
 *   · each plan opens a new Gemini chat (one long chat grew without end, and a deleted chat broke every plan after it);
 *   · a prompt over Gemini's road's limit keeps its head and its answer format and cuts the middle (the open-lanes list),
 *     instead of being cut at the end, which dropped the JSON shape the plan must come back in;
 *   · Gemini cannot open the repo the way Claude's lead can, so it is handed a map of the repo's folders;
 *   · a prompt that looks like it holds a key is refused before it leaves.
 * `leadAsk` picks on every plan from J's Lead switch (Builder settings → Coordinator, saved by the Helper in
 * agents/ext/nano/settings.json) or POLIO_LEAD: claude, gemini, or auto (Claude, and Gemini when Claude's call fails
 * for a limit). Flipping it needs no Helper restart.
 *
 * J's 11 Dec rule ("DO NOT prompt gemini until we have setup a proper permissory state"): the switch is his press.
 * While it says Gemini (or Auto, when Claude is out) every coordinator plan goes to Gemini with no Send each time.
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { hasKey } from "../server/ext.ts";
import { NANO_PROMPT_MAX, nanoLead, queueNano, type NanoDeps } from "../server/nanolink.ts";
import type { Ask } from "./lead.ts";

export type GeminiAskOptions = {
  /** The Pleo folder (holds agents/ext/nano/). */
  pleo: string;
  /** The checkout whose folders Gemini is shown (the Helper's repo). */
  repo?: string;
  /** A test's stand-in page. */
  deps?: NanoDeps;
};

export const COORDINATOR_PREAMBLE = [
  "You are acting as the Polio Lead Coordinator.",
  "Follow the JSON / planning schema in the prompt below strictly.",
  "Return ONLY the requested plan/JSON response (no Canvas, no extra chatter).",
  "",
].join("\n");

const SKIP = new Set(["node_modules", ".git", ".next", "public", "capture", "site", "world"]);
/** The repo's folders, two levels under src/, helper/ and tests/ (names only, a few KB): what Gemini plans files in. */
export function repoMap(repo: string, max = 6000): string {
  const out: string[] = [];
  const dirs = (d: string) => { try { return readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory() && !SKIP.has(e.name) && !e.name.startsWith(".")).map((e) => e.name).sort(); } catch { return []; } };
  for (const top of ["src", "helper", "tests"]) {
    for (const a of dirs(join(repo, top))) {
      const kids = dirs(join(repo, top, a));
      out.push(`${top}/${a}/${kids.length ? ` (${kids.slice(0, 30).join(", ")}${kids.length > 30 ? ", …" : ""})` : ""}`);
    }
  }
  let text = out.join("\n");
  if (text.length > max) text = `${text.slice(0, max)}\n…`;
  return text;
}

/** Fits a prompt in `max` characters: its head and its tail (the answer's shape) are kept, the middle is cut. */
export function fitPrompt(text: string, max = NANO_PROMPT_MAX): string {
  if (text.length <= max) return text;
  const note = `\n[… ${text.length - max + 80} characters of the list cut here to fit …]\n`;
  const tail = Math.min(Math.floor(max * 0.4), 9000);
  const head = max - tail - note.length;
  return text.slice(0, head) + note + text.slice(text.length - tail);
}

export function geminiAsk({ pleo, repo, deps = {} }: GeminiAskOptions): Ask {
  return async (prompt) => {
    if (hasKey(prompt)) throw new Error("that plan's words look like they hold a key: keys never go to Gemini");
    const map = repo ? repoMap(repo) : "";
    const lead = `${COORDINATOR_PREAMBLE}${map ? `You cannot open the repo's files. Its folders are below: name files inside them (new files are fine), never invent other top folders.\n${map}\n\n` : ""}`;
    const { done } = queueNano(pleo, { prompt: fitPrompt(lead + prompt), pictures: [], fresh: true, from: "coordinator", title: "Coordinator lead plan" }, deps);
    const r = await done;
    if (r.state !== "done") throw new Error(`Gemini (the Lead) failed: ${r.error ?? "unknown error"}`);
    return (r.text ?? "").trim();
  };
}

/** A Claude call that failed because a limit ran out (usage, rate, quota, credit), not because of the plan. */
export const claudeOut = (e: unknown) => /usage limit|rate limit|hit your limit|limit reached|\b429\b|quota|credit balance|overloaded/i.test(String((e as Error)?.message ?? e));

/** Claude, Gemini, or auto (Claude, then Gemini when Claude is out), looked up on every plan. */
export function leadAsk({ pleo, claude, gemini, env = process.env, said = () => {} }: { pleo: string; claude: Ask; gemini: Ask; env?: NodeJS.ProcessEnv; said?: (line: string) => void }): Ask {
  return async (prompt, opts) => {
    const lead = nanoLead(pleo, env);
    if (lead === "gemini") return gemini(prompt, opts);
    if (lead === "claude") return claude(prompt, opts);
    try { return await claude(prompt, opts); } catch (e) {
      if (!claudeOut(e)) throw e;
      said(`Claude's lead is out (${String((e as Error).message ?? e).slice(0, 120)}): this plan goes to Gemini (Lead: Auto).`);
      return gemini(prompt, opts);
    }
  };
}
