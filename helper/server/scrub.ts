/**
 * 🛡 SCRUB (J, 5 Dec 2026: nothing about my devices in the Helper or in what it sends). One place every
 * text answer and log line passes through, so a new route or error message is covered without remembering to.
 *
 * Paths under a known root go out relative to it, any other home folder as `~`, the machine's name as
 * "This PC", the Windows user name as "user"; emails and hardware (MAC) addresses are blanked.
 * Nothing about this machine is typed in here: it is all read when the Helper runs.
 */
import { homedir, hostname, userInfo } from "node:os";
import type { ServerResponse } from "node:http";

export type Who = { home: string; user: string; host: string; roots: string[] };

const here = (): Who => {
  let user = "";
  try { user = userInfo().username; } catch { /* no user record: nothing to hide */ }
  return { home: homedir(), user, host: hostname(), roots: [] };
};

let who: Who = here();
/** The Helper's own folders (project, state, install): paths under them go out relative. */
export function scrubRoots(...roots: (string | null | undefined)[]) {
  who = { ...who, roots: [...new Set([...who.roots, ...roots.filter((r): r is string => !!r && r.length > 3)])] };
}

/** Account names that are also ordinary words: replacing them everywhere would mangle sentences. Paths still lose them. */
const ORDINARY = new Set(["admin", "administrator", "user", "owner", "root", "runner", "test", "guest", "home"]);
const quoted = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A separator as it may be written: `\`, `/`, or `\` escaped once or twice inside JSON. */
const SEP = String.raw`(?:\\{1,4}|/)`;
/** One spelling of a folder as a pattern: C:\a\b, C:/a/b, /c/a/b and /mnt/c/a/b. */
function pathPattern(path: string): string {
  const parts = path.split(/[\\/]+/).filter(Boolean).map(quoted);
  const drive = /^([A-Za-z]):$/.exec(path.split(/[\\/]+/)[0] ?? "")?.[1];
  if (drive) return `(?:${drive}:|(?:/mnt)?/${drive})${SEP}${parts.slice(1).join(SEP)}`;
  return `${SEP}${parts.join(SEP)}`;
}
const ANY_HOME = new RegExp(String.raw`(?:\b[A-Za-z]:|(?:/mnt)?/[a-z](?=/))${SEP}Users${SEP}(?!Public\b)[^\\/"'<>|:*?\r\n]+`, "gi");
const UNIX_HOME = /(?<![\w.])\/(?:home|Users)\/[^/\s"'\\]+(?=\/)/g;
const EMAIL = /[A-Za-z0-9._%+-]+@(?!(?:2x|3x)\.)[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const MAC = /\b(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}\b/g;

export function scrub(text: string, w: Who = who): string {
  let out = text;
  // Longest first, so an install inside the project is not half-replaced by the project.
  for (const root of [...w.roots].sort((a, b) => b.length - a.length)) {
    out = out.replace(new RegExp(`${pathPattern(root)}(?![\\w.-])(${SEP})?`, "gi"), (_m, sep) => (sep ? "" : "."));
  }
  if (w.home.length > 3) out = out.replace(new RegExp(`${pathPattern(w.home)}(?![\\w.-])`, "gi"), "~");
  out = out.replace(ANY_HOME, "~").replace(UNIX_HOME, "~");
  const word = (s: string) => new RegExp(`(?<![A-Za-z0-9])${quoted(s)}(?![A-Za-z0-9])`, "gi");
  if (w.host.length >= 4) out = out.replace(word(w.host), "This PC");
  // The home folder can be named differently from the account: both are the person.
  for (const name of new Set([w.user, w.home.split(/[\\/]/).filter(Boolean).pop() ?? ""])) {
    if (name.length >= 3 && !ORDINARY.has(name.toLowerCase())) out = out.replace(word(name), "user");
  }
  return out.replace(EMAIL, "(email)").replace(MAC, "(hardware address)");
}

/** The kinds of answer that are words. Pictures, models, zips and the dock's own code pass as they are. */
const WORDS = /^(?:application\/(?:json|x-ndjson)|text\/(?:plain|markdown|csv))/i;

/** The strings inside a JSON answer, cleaned one by one: cleaning the raw text could break an escape beside a match. */
function scrubAnswer(text: string): string {
  const deep = (v: unknown): unknown =>
    typeof v === "string" ? scrub(v)
    : Array.isArray(v) ? v.map(deep)
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [scrub(k), deep(x)]))
    : v;
  const one = (s: string) => {
    if (!s.trim()) return s;
    try { return JSON.stringify(deep(JSON.parse(s))); } catch { return scrub(s); }
  };
  // A JSON file spread over lines parses whole; a stream (ndjson) parses line by line.
  try { return JSON.stringify(deep(JSON.parse(text))) + (text.endsWith("\n") ? "\n" : ""); } catch { return text.split("\n").map(one).join("\n"); }
}

/** Puts `scrub` between a response and the wire. Call it before anything is written. */
export function scrubbed(res: ServerResponse): ServerResponse {
  let words = false;
  const head = res.writeHead.bind(res) as (...a: unknown[]) => ServerResponse;
  const write = res.write.bind(res) as (...a: unknown[]) => boolean;
  const end = res.end.bind(res) as (...a: unknown[]) => ServerResponse;
  const clean = (chunk: unknown) =>
    words && (typeof chunk === "string" || Buffer.isBuffer(chunk)) ? scrubAnswer(chunk.toString()) : chunk;
  res.writeHead = ((status: number, ...rest: unknown[]) => {
    const headers = rest.find((r) => r && typeof r === "object") as Record<string, string> | undefined;
    words = !!headers && WORDS.test(headers["content-type"] ?? "") && !headers["content-disposition"];
    if (words) delete headers!["content-length"]; // the scrubbed text may be shorter
    return head(status, ...rest);
  }) as ServerResponse["writeHead"];
  res.write = ((chunk: unknown, ...rest: unknown[]) => write(clean(chunk), ...rest)) as ServerResponse["write"];
  res.end = ((chunk?: unknown, ...rest: unknown[]) => end(clean(chunk), ...rest)) as ServerResponse["end"];
  return res;
}

/** The Helper's own log (the tray writes what it prints to logs\helper.log). */
export function scrubConsole(c: Console = console) {
  for (const name of ["log", "warn", "error"] as const) {
    const say = c[name].bind(c);
    c[name] = (...a: unknown[]) => say(...a.map((x) => (typeof x === "string" ? scrub(x) : x instanceof Error ? scrub(x.message) : x)));
  }
}
