/** The Helper owns the automatic round switch. Manual requests use the separate Neon inbox. */
import type { SettingDef } from "@/core/types";
import { HELPER_ORIGIN } from "../agents/context";

let on = false;
let trouble = "";
const fns = new Set<() => void>();
const tell = () => fns.forEach((f) => f());

/** How long to wait on the Helper before giving up. */
const TIMEOUT_MS = 10_000;
/** Counts requests, so only the newest one's answer is used. */
let reqSeq = 0;

async function talk(body?: { on: boolean }) {
  const mine = ++reqSeq;
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/ext/nano/neon`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: ac.signal } : { cache: "no-store", signal: ac.signal });
    const j = (await r.json().catch((e) => { if (ac.signal.aborted) throw e; return null; })) as { ok?: boolean; settings?: { on?: unknown }; error?: unknown } | null;
    if (mine !== reqSeq) return;
    if (r.ok && j?.ok && j.settings) { on = j.settings.on === true; trouble = ""; }
    else trouble = r.status === 404 ? "the Helper is older than this Builder: press Update Polio Helper" : typeof j?.error === "string" ? j.error : "the Helper said no";
  } catch {
    if (mine !== reqSeq) return;
    trouble = ac.signal.aborted ? "the Helper took over 10 seconds to answer" : body ? "the Helper is not running, so nothing was saved" : "the Helper is not running";
  } finally { clearTimeout(timer); }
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
