/**
 * ♊ GEMREVIEW2 (J, 16 Dec: "build the gemini everything"): the coordinator's Lead switch: Claude, Gemini or Auto.
 *
 * Its truth lives in the Helper (agents/ext/nano/settings.json), not in this browser: the Helper is what plans.
 * Claude is the default. Gemini means every coordinator plan goes to Gemini in J's Brave with no Send each time (his
 * 11 Dec rule: the switch itself is his press); Auto means Claude, and Gemini only when Claude's limit has run out.
 * The row shows only what the Helper said: read again each time Settings opens, and after each press its answer (a
 * press the Helper did not save puts the old value back and says why).
 */
import type { SettingDef } from "@/core/types";
import { HELPER_ORIGIN } from "../agents/context";

export type Lead = "claude" | "gemini" | "auto";
export const LEAD_SETTING = "coordinator.lead";
const LEADS: Lead[] = ["claude", "gemini", "auto"];

let lead: Lead = "claude";
let fromEnv = false;
let trouble = "";
const fns = new Set<() => void>();
const tell = () => fns.forEach((f) => f());

/** Counts the asks, so a slow older answer never writes over a newer one. */
let talkSeq = 0;

async function talk(body?: { lead: Lead }) {
  const mySeq = ++talkSeq;
  try {
    const r = await fetch(`${HELPER_ORIGIN}/ext/nano/lead`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" } : { cache: "no-store" });
    if (mySeq !== talkSeq) return;
    const j = (await r.json().catch(() => null)) as { ok?: boolean; lead?: unknown; fromEnv?: unknown; error?: unknown } | null;
    if (mySeq !== talkSeq) return;
    if (!r.ok || !j) trouble = typeof j?.error === "string" ? j.error : `the Helper answered ${r.status}`;
    else if (j.ok && LEADS.includes(j.lead as Lead)) { lead = j.lead as Lead; fromEnv = j.fromEnv === true; trouble = body && body.lead !== lead ? "the Helper kept its own setting" : ""; }
    else trouble = typeof j.error === "string" ? j.error : "the Helper said no";
  } catch {
    if (mySeq !== talkSeq) return;
    trouble = body ? "the Helper is not running, so nothing was saved" : "the Helper is not running: this shows the last setting it gave";
  }
  tell();
}

export const LEAD_WORDS =
  "Claude plans by default. Gemini: every coordinator plan goes to Gemini in your Brave, signed in as you, with no Send each time. Auto: Claude, and Gemini only when Claude's limit runs out. No API key, no API fees. Keys are never sent.";

export const leadSetting: SettingDef = {
  id: LEAD_SETTING,
  group: "coordinator",
  label: "Lead",
  get description() {
    if (fromEnv) return `${LEAD_WORDS} Held at ${lead === "auto" ? "Auto" : "Gemini"} by POLIO_LEAD when the Helper started: start it without that to change it here.`;
    return trouble ? `${LEAD_WORDS} Not changed: ${trouble}.` : LEAD_WORDS;
  },
  type: "segmented",
  default: "claude",
  options: [
    { value: "claude", label: "Claude" },
    { value: "gemini", label: "Gemini", description: "Every plan goes to Gemini in your Brave, no Send each time" },
    { value: "auto", label: "Auto", description: "Claude; Gemini when Claude's limit runs out" },
  ],
  order: 1,
  tags: ["gemini", "claude", "coordinator", "lead", "plan", "brave", "auto", "limit"],
  read: () => lead,
  write: (v) => {
    if (!LEADS.includes(v as Lead)) return;
    if (fromEnv) { trouble = "POLIO_LEAD holds it"; tell(); return; }
    void talk({ lead: v as Lead });
  },
  subscribe: (fn) => {
    if (!fns.size) void talk(); // each time the row first shows (Settings opened): what the Helper says now
    fns.add(fn);
    return () => { fns.delete(fn); };
  },
};
