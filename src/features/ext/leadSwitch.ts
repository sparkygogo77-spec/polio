/**
 * ♊ GEMREVIEW2 (J, 16 Dec: "build the gemini everything"): the coordinator's Lead switch, Claude or Gemini.
 *
 * Its truth lives in the Helper (agents/ext/nano/settings.json), not in this browser: the Helper is what plans.
 * Claude is the default. Gemini means every coordinator plan goes to Gemini in J's Brave with no Send each time
 * (his 11 Dec rule: the switch itself is his press). Read once when the settings row first shows, saved on change.
 */
import type { SettingDef } from "@/core/types";
import { HELPER_ORIGIN } from "../agents/context";

export type Lead = "claude" | "gemini";
export const LEAD_SETTING = "coordinator.lead";

let lead: Lead = "claude";
let fromEnv = false;
let asked = false;
const fns = new Set<() => void>();
const tell = () => fns.forEach((f) => f());

async function talk(body?: { lead: Lead }) {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/ext/nano/lead`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" } : { cache: "no-store" });
    const j = (await r.json()) as { ok?: boolean; lead?: unknown; fromEnv?: unknown };
    if (j.ok && (j.lead === "claude" || j.lead === "gemini")) { lead = j.lead; fromEnv = j.fromEnv === true; tell(); }
  } catch { /* no Helper: the switch shows Claude, as the Helper would */ }
}

export const LEAD_WORDS =
  "Claude plans by default. Gemini: every coordinator plan goes to Gemini in your Brave, signed in as you, with no Send each time. No API key, no API fees. Keys are never sent.";

export const leadSetting: SettingDef = {
  id: LEAD_SETTING,
  group: "coordinator",
  label: "Lead",
  description: LEAD_WORDS,
  type: "segmented",
  default: "claude",
  options: [
    { value: "claude", label: "Claude" },
    { value: "gemini", label: "Gemini", description: "Every plan goes to Gemini in your Brave, no Send each time" },
  ],
  order: 1,
  tags: ["gemini", "claude", "coordinator", "lead", "plan", "brave"],
  read: () => lead,
  write: (v) => {
    if ((v !== "claude" && v !== "gemini") || fromEnv) return; // POLIO_LEAD=gemini holds it until the Helper restarts without it
    lead = v; tell();
    void talk({ lead: v });
  },
  subscribe: (fn) => {
    fns.add(fn);
    if (!asked) { asked = true; void talk(); }
    return () => { fns.delete(fn); };
  },
};
