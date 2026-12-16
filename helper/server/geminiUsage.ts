/**
 * ♊ NEONLEAD (J, 16 Dec: "you should have realized neon is out of usage right now"):
 * Gemini's out-of-usage answer is read, said plainly with the time it comes back, and written to
 * `agents/ext/nano/usage.json` ({state, until, checkedAt, said, queued}) for turn-start and the Builder.
 * While out, nothing is sent; what J pressed waits in ONE queue that goes out by itself when usage returns.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export type GeminiUsage = {
  state: "ok" | "out";
  /** ISO time usage comes back (state "out"). */
  until?: string;
  checkedAt: string;
  /** Gemini's own words, cut short. */
  said?: string;
  /** J pressed Send all (or a send) while out: Send all goes out by itself at `until`. */
  queued?: { at: string; chatUrl?: string };
  /** The last time the queue went out by itself. */
  sentAt?: string;
};

export const usageFile = (pleo: string) => join(pleo, "agents", "ext", "nano", "usage.json");

export function readUsage(pleo: string): GeminiUsage {
  try { const j = JSON.parse(readFileSync(usageFile(pleo), "utf8")) as GeminiUsage; if (j && (j.state === "ok" || j.state === "out")) return j; } catch { /* none yet */ }
  return { state: "ok", checkedAt: new Date(0).toISOString() };
}

export function writeUsage(pleo: string, u: GeminiUsage): GeminiUsage {
  const f = usageFile(pleo);
  mkdirSync(join(pleo, "agents", "ext", "nano"), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(u, null, 1) + "\n");
  try { renameSync(tmp, f); } catch { writeFileSync(f, JSON.stringify(u, null, 1) + "\n"); }
  return u;
}

/** Out right now (until still ahead)? */
export function isOut(u: GeminiUsage, now = new Date()): boolean {
  return u.state === "out" && !!u.until && Date.parse(u.until) > now.getTime();
}

/** The words Gemini uses when J's usage has run out (models, pictures, or the day's quota). */
const OUT_WORDS = /(?:you(?:'|’)ve |you have )?(?:reached|hit|used up) (?:your|the) (?:daily |usage |image(?: generation)? |picture |request |message )?limit|limit (?:resets|will reset|is reset)|can(?:'|’)?t (?:create|generate|make) (?:any )?more (?:images|pictures)|out of (?:usage|quota)|quota (?:exceeded|reached)|usage limit|upgrade (?:to google ai|for (?:higher|more))/i;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** When usage comes back, from Gemini's words; else an hour from now (said as a guess). */
export function untilFrom(text: string, now = new Date()): { until: Date; guessed: boolean } {
  const t = text.replace(/\s+/g, " ");
  const clock = (s: string) => { const m = /(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m\.?/i.exec(s) ?? /\b(\d{1,2}):(\d{2})\b/.exec(s); if (!m) return null; let h = +m[1]! % (m[3] ? 12 : 24); if (m[3] && /p/i.test(m[3])) h += 12; return { h, min: +(m[2] ?? 0) }; };
  // "until Dec 17, 2:30 AM" / "on December 17 at 2:30 AM"
  const dm = new RegExp(`\\b(${MONTHS.join("|")})[a-z]*\\.? (\\d{1,2})(?:,? (\\d{4}))?[, ]*(?:at )?([^.;!]{0,12})`, "i").exec(t);
  if (dm) {
    const c = clock(dm[4] ?? "") ?? { h: 0, min: 0 };
    const d = new Date(dm[3] ? +dm[3] : now.getFullYear(), MONTHS.indexOf(dm[1]!.slice(0, 3).toLowerCase()), +dm[2]!, c.h, c.min);
    if (d.getTime() < now.getTime() - 86_400_000) d.setFullYear(d.getFullYear() + 1);
    return { until: d, guessed: false };
  }
  // "in 3 hours" / "in 45 minutes"
  const rel = /\bin (\d+) (hour|hr|minute|min)s?\b/i.exec(t);
  if (rel) return { until: new Date(now.getTime() + +rel[1]! * (/^h/i.test(rel[2]!) ? 3_600_000 : 60_000)), guessed: false };
  // "tomorrow at 9 AM" / "at 3:45 PM" / "after 3:45 PM"
  const at = /\b(?:at|after|until|by)\s+(\d{1,2}(?::\d{2})?\s*[ap]\.?\s*m\.?|\d{1,2}:\d{2})/i.exec(t);
  const c = at ? clock(at[1]!) : null;
  if (c) {
    const d = new Date(now); d.setHours(c.h, c.min, 0, 0);
    if (/\btomorrow\b/i.test(t) || d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
    return { until: d, guessed: false };
  }
  if (/\btomorrow\b/i.test(t)) { const d = new Date(now); d.setDate(d.getDate() + 1); d.setHours(0, 5, 0, 0); return { until: d, guessed: false }; }
  return { until: new Date(now.getTime() + 60 * 60_000), guessed: true };
}

/** Gemini's words say usage ran out? Then when it comes back. */
export function outOfUsage(text: string, now = new Date()): { until: Date; guessed: boolean; said: string } | null {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  const m = OUT_WORDS.exec(t);
  if (!m) return null;
  const from = Math.max(0, m.index - 80);
  const said = t.slice(from, from + 260).trim();
  return { ...untilFrom(t.slice(from, from + 400), now), said };
}

/** The error the driver throws when Gemini is out: the run fails at once, never a 15-minute wait. */
export class GeminiOutError extends Error {
  until: Date; guessed: boolean; said: string;
  constructor(o: { until: Date; guessed: boolean; said: string }) {
    super(`Gemini is out of usage until ${plainTime(o.until)}${o.guessed ? " (Gemini gave no time: trying again then)" : ""}; what you pressed goes out by itself then`);
    this.until = o.until; this.guessed = o.guessed; this.said = o.said;
  }
}

/** "7:30 PM" today, "Thu 2:30 AM" another day. */
export function plainTime(d: Date, now = new Date()): string {
  const hm = d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s/g, " ").toUpperCase();
  return d.toDateString() === now.toDateString() ? hm : `${d.toLocaleDateString("en-GB", { weekday: "short" })} ${hm}`;
}

/** Marks Gemini out (keeps a queued Send all). */
export function markOut(pleo: string, o: { until: Date; guessed: boolean; said: string }, now = new Date()): GeminiUsage {
  const was = readUsage(pleo);
  return writeUsage(pleo, { state: "out", until: o.until.toISOString(), checkedAt: now.toISOString(), said: o.said.slice(0, 300), ...(was.queued ? { queued: was.queued } : {}), ...(was.sentAt ? { sentAt: was.sentAt } : {}) });
}

/** A send went through: usage is back. */
export function markOk(pleo: string, now = new Date()): GeminiUsage {
  const was = readUsage(pleo);
  if (was.state === "ok" && !was.queued) return writeUsage(pleo, { ...was, checkedAt: now.toISOString() });
  return writeUsage(pleo, { state: "ok", checkedAt: now.toISOString(), ...(was.sentAt ? { sentAt: was.sentAt } : {}) });
}

/** J pressed while out: one queued Send all, never one by one. */
export function queueForReturn(pleo: string, chatUrl?: string, now = new Date()): GeminiUsage {
  const was = readUsage(pleo);
  return writeUsage(pleo, { ...was, queued: { at: was.queued?.at ?? now.toISOString(), ...(chatUrl ?? was.queued?.chatUrl ? { chatUrl: chatUrl ?? was.queued?.chatUrl } : {}) } });
}

export function clearQueued(pleo: string, now = new Date()): GeminiUsage {
  const { queued, ...rest } = readUsage(pleo); void queued;
  return writeUsage(pleo, { ...rest, sentAt: now.toISOString() });
}

export const hasUsageFile = (pleo: string) => existsSync(usageFile(pleo));
