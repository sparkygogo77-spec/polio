/**
 * ♊ GEMREVIEW2 (J, 16 Dec: "build the gemini everything"): Gemini as the coordinator's Lead.
 *
 * The same `Ask` contract as `claudeAsk` (ask.ts), sent through `nanolink.ts` to J's signed-in Gemini window in his
 * Brave: his own Gemini plan, no API key, so no API fees and no Claude tokens for planning. From J's Gemini pack
 * (handovers/open/gemini-pack), with two changes: a prompt that looks like a key is refused before it leaves, and
 * `leadAsk` picks Claude or Gemini on every plan from J's Lead switch (Builder settings → Coordinator, saved by the
 * Helper in agents/ext/nano/settings.json) or POLIO_LEAD=gemini, so flipping it needs no Helper restart.
 *
 * J's 11 Dec rule ("DO NOT prompt gemini until we have setup a proper permissory state"): the switch is his press.
 * While it says Gemini every coordinator plan goes to Gemini with no Send each time; Claude is the default.
 */
import { hasKey } from "../server/ext.ts";
import { nanoLead, queueNano, type NanoDeps } from "../server/nanolink.ts";
import type { Ask } from "./lead.ts";

export type GeminiAskOptions = {
  /** The Pleo folder (holds agents/ext/nano/). */
  pleo: string;
  /** A Gemini chat (`/app/<id>`) to keep planning in; otherwise the first plan's chat is kept. */
  chatUrl?: string;
  /** A test's stand-in page. */
  deps?: NanoDeps;
};

export const COORDINATOR_PREAMBLE = [
  "You are acting as the Polio Lead Coordinator.",
  "Follow the JSON / planning schema in the prompt below strictly.",
  "Return ONLY the requested plan/JSON response (no Canvas, no extra chatter).",
  "",
].join("\n");

export function geminiAsk({ pleo, chatUrl, deps = {} }: GeminiAskOptions): Ask {
  let chat = chatUrl;
  return async (prompt) => {
    if (hasKey(prompt)) throw new Error("that plan's words look like they hold a key: keys never go to Gemini");
    const { done } = queueNano(pleo, { prompt: `${COORDINATOR_PREAMBLE}${prompt}`, pictures: [], fresh: !chat, from: "coordinator", chatUrl: chat, title: "Coordinator lead plan" }, deps);
    const r = await done;
    if (r.state !== "done") throw new Error(`Gemini (the Lead) failed: ${r.error ?? "unknown error"}`);
    if (r.chatUrl && !chat) chat = r.chatUrl;
    return (r.text ?? "").trim();
  };
}

/** Claude or Gemini, looked up on every plan. */
export function leadAsk({ pleo, claude, gemini, env = process.env }: { pleo: string; claude: Ask; gemini: Ask; env?: NodeJS.ProcessEnv }): Ask {
  return (prompt, opts) => (nanoLead(pleo, env) === "gemini" ? gemini(prompt, opts) : claude(prompt, opts));
}
