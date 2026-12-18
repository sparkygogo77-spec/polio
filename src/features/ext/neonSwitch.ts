/** The Helper owns the automatic round switch. Manual requests use the separate Neon inbox. */
import type { SettingDef } from "@/core/types";
import { HELPER_ORIGIN } from "../agents/context";

let on = false;
let trouble = "";
const fns = new Set<() => void>();
const tell = () => fns.forEach((f) => f());

async function talk(body?: { on: boolean }) {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/ext/nano/neon`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" } : { cache: "no-store" });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; settings?: { on?: unknown }; error?: unknown } | null;
    if (j?.ok && j.settings) { on = j.settings.on === true; trouble = ""; }
    else trouble = r.status === 404 ? "the Helper is older than this Builder: press Update Polio Helper" : typeof j?.error === "string" ? j.error : "the Helper said no";
  } catch { trouble = body ? "the Helper is not running, so nothing was saved" : "the Helper is not running"; }
  tell();
}

export const NEON_WORDS = "Automatic rounds can process older notes. Keep this off for individual requests. Use Start to queue one brief for Neon in Antigravity and check for an Opus session ID in the worker report.";

export const neonSetting: SettingDef = {
  id: "coordinator.neon",
  group: "coordinator",
  label: "Neon runs the chats",
  get description() { return trouble ? `${NEON_WORDS} Not changed: ${trouble}.` : NEON_WORDS; },
  type: "toggle",
  default: false,
  order: 2,
  tags: ["neon", "gemini", "coordinator", "notes", "prompts", "chats", "brave"],
  read: () => on,
  write: (v) => void talk({ on: v === true }),
  subscribe: (fn) => {
    if (!fns.size) void talk();
    fns.add(fn);
    return () => { fns.delete(fn); };
  },
};
