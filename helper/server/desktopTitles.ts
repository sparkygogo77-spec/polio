/**
 * Unified read-only Desktop App Chat Title Resolver for Polio Helper across all 3 models:
 *   1. Antigravity Desktop: ~/.gemini/antigravity/annotations/<convId>.pbtxt (primary)
 *                           ~/.gemini/antigravity/conversation_summaries.db (secondary)
 *   2. Claude Desktop/Code: %APPDATA%/Claude/claude-code-sessions/<org>/<project>/local_*.json
 *                           (+ MSIX LocalCache/Roaming mirror)
 *   3. Codex / Astra:       ~/.codex/session_index.jsonl (lock-free primary)
 *                           ~/.codex/state_5.sqlite threads.name (read-only secondary)
 *
 * Also reads handovers/seats.json (when handoversDir is provided) so seat aliases like
 * `antigravity-neon-1..5` resolve to their real Antigravity conversationId desktop title,
 * and exposes seated conversation prefixes so usage.ts can deduplicate fake helium-* duplicates.
 *
 * Read-only, lock-free (uses SQLite immutable=1 when WAL is at rest), mtime+size cached,
 * UTF-8/emoji safe (never splits surrogate pairs), and key-masked.
 */
import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { isRealDesktopTitle, normalizeTitleText } from "../../src/features/agents/desktopTitle.ts";

export interface DesktopTitleDirs {
  antigravityAnnotations: string;
  antigravityDb: string;
  claudeDesktop: string[];
  codexIndex: string;
  codexDb: string;
}

export interface TitleEntry {
  title: string;
  source: "pbtxt" | "antigravity-db" | "claude-desktop" | "codex-index" | "codex-db";
  at: number;
  generic?: boolean;
}

export interface DesktopTitleMap {
  /** Exact lookup by chat id, session id, desktop id, prefixed id (`claude:`, `codex:`, `antigravity:`, `cli_`), or seat id. */
  byId: Map<string, TitleEntry>;
  /** Antigravity conversation UUID -> entry. */
  antigravity: Map<string, TitleEntry>;
  /** Claude sessionId (`local_*`) and cliSessionId (`<uuid>`) -> entry. */
  claude: Map<string, TitleEntry>;
  /** Codex thread UUID -> entry. */
  codex: Map<string, TitleEntry>;
  /** Seat id (e.g. `antigravity-neon-2`) -> conversationId UUID from seats.json. */
  seatConversationIds: Map<string, string>;
  /** Lowercase 8-hex prefix of a seated coordinator conversationId -> seat id. */
  seatedConvPrefixes: Map<string, string>;
  /** Every seat id and seated conversation id in seats.json (also seats that lack one of the two). */
  seatIds: ReadonlySet<string>;
  /** Lightweight stamp reflecting source files so downstream HTTP caches invalidate on live renames. */
  stamp: string;
  /** Resolve exact desktop title for a chat/session id and optional alternate identifiers. */
  resolve(
    id: string,
    extras?: { cli?: string; sessionId?: string; conversationId?: string; desktopId?: string; allowGeneric?: boolean },
  ): string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GENERIC_CODEX_RE = /^guardian review$/i;
const HID = "•••";
const KEYS = [
  /* With its END line, all of it; without one, the BEGIN line and the key-like lines under it, so a message that only names one keeps its words. */
  /-----BEGIN [A-Z ]{0,40}PRIVATE KEY(?: BLOCK)?-----(?:[\s\S]{0,8000}?-----END [A-Z ]{0,40}PRIVATE KEY(?: BLOCK)?-----|(?:(?:\r?\n|\\n)[ \t>]*(?:[A-Za-z0-9+/=]{16,}|[A-Za-z-]{1,40}: [^\n]*)?)*)/g,
  /\btskey-[\w-]{10,}/g,
  /\b(?:sk|pk|rk)[-_][A-Za-z0-9_-]{16,}/g,
  /\b(?:gh[pousr]_|github_pat_|glpat-|npm_|hf_|whsec_|vcp_|vck_|vercel_blob_rw_|xox[abeoprs]-|ya29\.|sbp_|dop_v1_)[A-Za-z0-9_.-]{10,}/g,
  /\bAIza[\w-]{30,}/g, /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,
  /\beyJ[\w-]{8,4000}\.[\w-]{8,4000}(?:\.[\w-]{0,4000})?/g,
  /\b[0-9a-f]{64,}\b/gi,
  /\b(?=[A-Za-z0-9]*[a-z])(?=[A-Za-z0-9]*[A-Z])(?=(?:[A-Za-z]*\d){3})[A-Za-z0-9]{32,}\b/g,
];
const SECRET = "(?:pass(?:word|wd|phrase|code)|pwd|secret|api[-_ ]?key|access[-_ ]?key|private[-_ ]?key|client[-_ ]?secret|auth[-_ ]?token|token|credential)";
/* Every open run below has a limit: without one, a long line of dashes or a pasted blob took seconds and held up every read. */
const MARKS = "(?:\\\\?[\"'`]|\\*{1,2}|_{1,2})?";
const VALUE = "(\\\\\"[^\"\\n]{3,}\"|\"[^\"\\n]{3,}\"|'[^'\\n]{3,}'|`[^`\\n]{3,}`|[^\\s\"'`,;)}\\]|]{3,})";
/** `password: x`, `"apiKey": "x"`, `MY_TOKEN=x`, `**Password:** x`, or the value in a code block under it: the name stays, the value goes. A plain number (a token count) stays. */
const NAMED = new RegExp(`(${SECRET}${MARKS}\\s{0,20}(?:=|:)(?:\\*{1,2}|_{1,2})?\\s{0,20}(?:\`\`\`[\\w-]{0,20}[ \\t]{0,20}\\r?\\n\\s{0,20})?(?:\\*{1,2})?)${VALUE}`, "gi");
/** A table row: `| Password | x |`. Passwords and secrets only: "Token" heads many a table of counts. */
const CELL = new RegExp(`(\\|[^|\\n]{0,60}(?:pass(?:word|wd|phrase|code)|pwd|secret|api[-_ ]?key)[^|\\n]{0,30}\\|\\s{0,20})([^|\\n]{3,300}?)(?=\\s{0,20}\\|)`, "gi");
const FLAG = new RegExp(`(--[\\w-]{0,40}?(?:${SECRET}|key)(?:\\s{1,20}|=))("[^"\\n]+"|'[^'\\n]+'|[^\\s"'-][^\\s"']*)`, "gi");
/** `STRIPE_KEY=x`, `DB_PASS=x`, `GITHUB_TOKEN_VALUE=x`: a setting in capitals. */
const SETTING = /(_(?:KEY|PASS|PASSWD|PW|SIG|SIGNATURE|TOKEN|SECRET)(?:_[A-Z0-9]{1,20}){0,3}\s{0,5}=\s{0,5})(\S{3,})/g;
export function maskKeys(s: string): string {
  let t = s;
  for (const k of KEYS) t = t.replace(k, HID);
  return t
    .replace(/(\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s:/@]{0,200}:)[^\s/@]{1,500}(?=@)/gi, `$1${HID}`)
    .replace(/(\b(?:Bearer|Basic)\s+)[A-Za-z0-9._~+/=-]{12,}/g, `$1${HID}`)
    .replace(NAMED, (all, name: string, v: string) => (/^["'`]?[\d.,]+["'`]?$/.test(v) && !/pass|pwd|secret/i.test(name) ? all : `${name}${HID}`))
    .replace(SETTING, (all, name: string, v: string) => (v.startsWith(HID) || (/^\d+$/.test(v) && !name.startsWith("_PASS")) ? all : `${name}${HID}`))
    .replace(/(\b(?:Set-)?Cookie:\s{0,5}[^\s=;]{1,100}=)[^\n]+/g, `$1${HID}`)
    .replace(/([?&](?:sig|signature|token|key)=)[^&\s"'<>)]{6,}/gi, `$1${HID}`)
    .replace(CELL, (all, name: string, v: string) => (/^[-: ]+$/.test(v) ? all : `${name}${HID}`))
    .replace(FLAG, `$1${HID}`);
}

const KEY_MASK_RE = /\b(?:sk-[a-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|vc[pk]_[A-Za-z0-9]{20,}|AIza[\w-]{30,}|(?:AKIA|ASIA)[A-Z0-9]{16})\b/gi;
const LONG_TOKEN_RE = /\b(?=[A-Za-z0-9_-]*[a-z])(?=[A-Za-z0-9_-]*[A-Z])(?=(?:[A-Za-z_-]*\d){3})[A-Za-z0-9_-]{36,}\b/g;

/** Surrogate-pair-safe code-point clipping (preserves full emojis/UTF-8, never produces broken UTF-16). */
export function clipCodePoints(s: string, maxCodePoints = 240): string {
  const chars = Array.from(s);
  if (chars.length <= maxCodePoints) return s;
  return chars.slice(0, Math.max(1, maxCodePoints - 1)).join("").trimEnd() + "…";
}

/** Clean and mask secret-shaped tokens while preserving exact UTF-8/emoji desktop titles verbatim. */
export function safeDesktopTitle(raw: unknown, maxCodePoints = 240): string {
  const norm = typeof raw === "string" ? normalizeTitleText(maskKeys(raw)) : "";
  if (!norm) return "";
  const masked = norm.replace(KEY_MASK_RE, "•••").replace(LONG_TOKEN_RE, "•••");
  if (!isRealDesktopTitle(masked)) return "";
  return clipCodePoints(masked, maxCodePoints);
}

/**
 * Unescape a protobuf text-format double-quoted string literal, properly decoding:
 *   - raw UTF-8 characters (preserved verbatim)
 *   - protobuf octal UTF-8 byte sequences (e.g. `\342\232\241` -> `⚡`)
 *   - hex byte escapes (`\xE2\x9A\xA1`)
 *   - unicode escapes (`\uXXXX`, `\UXXXXXXXX`)
 *   - standard escapes (`\"`, `\\`, `\'`, `\n`, `\r`, `\t`)
 */
export function unescapePbtxtString(escaped: string): string {
  const out: string[] = [];
  let bytes: number[] = [];
  const flushBytes = () => {
    if (!bytes.length) return;
    out.push(Buffer.from(bytes).toString("utf8"));
    bytes = [];
  };
  for (let i = 0; i < escaped.length; i++) {
    const ch = escaped[i]!;
    if (ch !== "\\" || i + 1 >= escaped.length) {
      flushBytes();
      out.push(ch);
      continue;
    }
    const next = escaped[i + 1]!;
    if (next >= "0" && next <= "7") {
      let oct = next;
      if (i + 2 < escaped.length && escaped[i + 2]! >= "0" && escaped[i + 2]! <= "7") {
        oct += escaped[i + 2]!;
        if (i + 3 < escaped.length && escaped[i + 3]! >= "0" && escaped[i + 3]! <= "7") oct += escaped[i + 3]!;
      }
      bytes.push(parseInt(oct, 8) & 0xff);
      i += oct.length;
      continue;
    }
    if (next === "x" || next === "X") {
      const hex = /^[0-9a-fA-F]{1,2}/.exec(escaped.slice(i + 2))?.[0];
      if (hex) {
        bytes.push(parseInt(hex, 16) & 0xff);
        i += 1 + hex.length;
        continue;
      }
    }
    flushBytes();
    if (next === "u" && /^[0-9a-fA-F]{4}/.test(escaped.slice(i + 2))) {
      out.push(String.fromCharCode(parseInt(escaped.slice(i + 2, i + 6), 16)));
      i += 5;
    } else if (next === "U" && /^[0-9a-fA-F]{8}/.test(escaped.slice(i + 2))) {
      const cp = parseInt(escaped.slice(i + 2, i + 10), 16);
      if (cp >= 0 && cp <= 0x10ffff) out.push(String.fromCodePoint(cp));
      i += 9;
    } else if (next === "n") {
      out.push(" ");
      i += 1;
    } else if (next === "r") {
      out.push(" ");
      i += 1;
    } else if (next === "t") {
      out.push(" ");
      i += 1;
    } else {
      out.push(next);
      i += 1;
    }
  }
  flushBytes();
  return out.join("");
}

/** Extract the top-level `title:"..."` field from an Antigravity `.pbtxt` annotation file. */
export function parsePbtxtTitle(raw: string): string {
  if (!raw) return "";
  const m = /(?:^|[\s\r\n])title\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(raw);
  if (!m?.[1]) return "";
  return safeDesktopTitle(unescapePbtxtString(m[1]));
}

/** Extract `last_user_view_time:{seconds:...}` from an Antigravity `.pbtxt` file, in ms. */
export function parsePbtxtViewTimeMs(raw: string): number {
  const m = /last_user_view_time\s*:\s*\{[^}]*seconds\s*:\s*(\d+)/.exec(raw);
  if (!m?.[1]) return 0;
  const sec = Number(m[1]);
  return Number.isFinite(sec) && sec > 0 ? sec * 1000 : 0;
}

const safeReaddir = (dir: string): string[] => { try { return readdirSync(dir); } catch { return []; } };
const safeStat = (file: string) => { try { return statSync(file); } catch { return null; } };

/** The Windows app folders hardly ever change, so their names are looked up once a minute. */
const DIRS_TTL_MS = 60_000;
let keptDirs: { at: number; dirs: DesktopTitleDirs } | null = null;

export function defaultDesktopTitleDirs(): DesktopTitleDirs {
  if (keptDirs && Date.now() - keptDirs.at < DIRS_TTL_MS) return keptDirs.dirs;
  const home = homedir();
  const local = process.env.LOCALAPPDATA || join(home, "AppData", "Local");
  const packages = join(local, "Packages");
  const roaming = [
    process.env.APPDATA || join(home, "AppData", "Roaming"),
    ...safeReaddir(packages)
      .filter((n) => /^(?:AnthropicPBC\.)?Claude_/i.test(n))
      .map((n) => join(packages, n, "LocalCache", "Roaming")),
  ];
  const codexHome = join(home, ".codex");
  const agyHome = join(home, ".gemini", "antigravity");
  const dirs: DesktopTitleDirs = {
    antigravityAnnotations: join(agyHome, "annotations"),
    antigravityDb: join(agyHome, "conversation_summaries.db"),
    claudeDesktop: roaming.map((r) => join(r, "Claude", "claude-code-sessions")),
    codexIndex: join(codexHome, "session_index.jsonl"),
    codexDb: join(codexHome, "state_5.sqlite"),
  };
  keptDirs = { at: Date.now(), dirs };
  return dirs;
}

/* ------------------------------------------------------------ Read-only SQLite helper (immutable when WAL at rest) */

function sqliteAtRest(file: string): boolean {
  if (safeStat(`${file}-wal`)) return false;
  let fd: number | null = null;
  try {
    fd = openSync(file, "r");
    const b = Buffer.alloc(20);
    return readSync(fd, b, 0, 20, 0) === 20 && b[18] === 2;
  } catch {
    return false;
  } finally {
    if (fd !== null) closeSync(fd);
  }
}

/** The rows, or `null` when the database could not be read just now (busy, locked): never the same as an empty table. */
function querySqlite(file: string, sql: string): Record<string, unknown>[] | null {
  if (!safeStat(file)?.isFile()) return null;
  let db: { close(): void } | null = null;
  try {
    const mod = process.getBuiltinModule?.("node:sqlite") as {
      DatabaseSync?: new (p: string, o?: Record<string, unknown>) => {
        prepare(s: string): { all(): Record<string, unknown>[] };
        close(): void;
      };
    } | undefined;
    if (!mod?.DatabaseSync) return [];
    const target = sqliteAtRest(file) ? `${pathToFileURL(file).href}?immutable=1` : file;
    const d = new mod.DatabaseSync(target, { readOnly: true, timeout: 150 });
    db = d;
    return d.prepare(sql).all();
  } catch {
    return null;
  } finally {
    try { db?.close(); } catch { /* already closed */ }
  }
}

/* ------------------------------------------------------------ Per-file mtime+size caches */

const pbtxtCache = new Map<string, { stamp: string; title: string; at: number }>();
const claudeFileCache = new Map<string, { stamp: string; id: string; cli: string; title: string; at: number }>();
const codexIndexCache = new Map<string, { stamp: string; rows: Map<string, TitleEntry> }>();
const sqliteCache = new Map<string, { stamp: string; rows: Map<string, TitleEntry> }>();
const seatsCache = new Map<string, { stamp: string; map: Map<string, string>; prefixes: Map<string, string>; ids: Set<string> }>();

/** Oldest out first, so a Helper that runs for weeks does not keep every file it ever saw. */
const CACHE_MAX = 6_000;
function keep<V>(cache: Map<string, V>, key: string, value: V): V {
  if (!cache.has(key) && cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, value);
  return value;
}

/** The live titles of this PC, kept for a moment: the group chat asks on the Helper's main thread every 2.5 s per open panel. */
const TITLES_TTL_MS = 1_500;
const keptTitles = new Map<string, { at: number; titles: DesktopTitleMap }>();

export function forgetDesktopTitleCaches(): void {
  pbtxtCache.clear();
  claudeFileCache.clear();
  codexIndexCache.clear();
  sqliteCache.clear();
  seatsCache.clear();
  keptTitles.clear();
  keptDirs = null;
}

function sqliteStamp(file: string): string {
  const st = safeStat(file);
  if (!st?.isFile()) return "";
  const wal = safeStat(`${file}-wal`);
  return `${st.size}:${Math.round(st.mtimeMs)}:${wal ? `${wal.size}:${Math.round(wal.mtimeMs)}` : "0"}`;
}

/** Read `~/.gemini/antigravity/annotations/*.pbtxt` (primary Antigravity title source). */
export function readAntigravityAnnotations(annotationsDir: string): Map<string, TitleEntry> {
  const out = new Map<string, TitleEntry>();
  if (!annotationsDir || !existsSync(annotationsDir)) return out;
  for (const name of safeReaddir(annotationsDir)) {
    if (!name.endsWith(".pbtxt")) continue;
    const id = name.slice(0, -6);
    if (!UUID_RE.test(id)) continue;
    const file = join(annotationsDir, name);
    const st = safeStat(file);
    if (!st?.isFile()) continue;
    const stamp = `${st.size}:${Math.round(st.mtimeMs)}`;
    let hit = pbtxtCache.get(file);
    if (!hit || hit.stamp !== stamp) {
      try {
        const raw = readFileSync(file, "utf8");
        const title = parsePbtxtTitle(raw);
        const viewAt = parsePbtxtViewTimeMs(raw);
        hit = keep(pbtxtCache, file, { stamp, title, at: Math.max(viewAt, Math.round(st.mtimeMs)) });
      } catch {
        /* Locked mid-write: its last title stands until the next read. */
        if (!hit) continue;
      }
    }
    if (hit.title) out.set(id, { title: hit.title, source: "pbtxt", at: hit.at });
  }
  return out;
}

/** Read `~/.gemini/antigravity/conversation_summaries.db` (secondary Antigravity title source). */
export function readAntigravityDbTitles(dbFile: string): Map<string, TitleEntry> {
  const stamp = sqliteStamp(dbFile);
  if (!stamp) return new Map();
  const hit = sqliteCache.get(dbFile);
  if (hit && hit.stamp === stamp) return hit.rows;
  const found = querySqlite(
    dbFile,
    "SELECT conversation_id, title, last_modified_time FROM conversation_summaries WHERE nesting_depth = 0 AND parent_conversation_id = '' AND title IS NOT NULL AND title != ''",
  );
  if (!found) return hit?.rows ?? new Map();
  const rows = new Map<string, TitleEntry>();
  for (const r of found) {
    const id = typeof r.conversation_id === "string" ? r.conversation_id.trim() : "";
    const title = safeDesktopTitle(r.title);
    if (!UUID_RE.test(id) || !title) continue;
    const rawTime = typeof r.last_modified_time === "string" ? r.last_modified_time.replace(" ", "T").replace(/(\.\d{3})\d+/, "$1") : "";
    const at = Number.isFinite(Date.parse(rawTime)) ? Date.parse(rawTime) : 0;
    rows.set(id, { title, source: "antigravity-db", at });
  }
  sqliteCache.set(dbFile, { stamp, rows });
  return rows;
}

/**
 * A Claude chat's file is up to 1 MB of connector settings, and its title sits in the first 2 KB. A thousand of them read
 * whole took 9 s of the Helper's first start, so only this much is read when it holds every field asked for.
 */
const HEAD_BYTES = 16_384;
const CLAUDE_FIELDS = ["sessionId", "cliSessionId", "title", "lastActivityAt"] as const;

/** The end of the JSON string that opens at `i` (just past its closing quote), or -1 when the text stops inside it. */
function stringEnd(text: string, i: number): number {
  for (let k = i + 1; k < text.length; k++) {
    if (text[k] === "\\") k++;
    else if (text[k] === '"') return k + 1;
  }
  return -1;
}

/**
 * The asked-for fields of the outermost object, from the start of its JSON text. Null unless every one is there whole: a
 * nested field of the same name (a tool's own "title") never counts, and the caller then reads the whole file.
 */
export function headFields(text: string, wanted: readonly string[]): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0, left = wanted.length, depth = 0, key: string | null = null;
  try {
    while (i < text.length) {
      const ch = text[i]!;
      if (ch === '"') {
        const end = stringEnd(text, i);
        if (end < 0) return null;
        if (depth === 1) {
          if (key === null) key = JSON.parse(text.slice(i, end)) as string;
          else if (wanted.includes(key) && !(key in out)) { out[key] = JSON.parse(text.slice(i, end)); left--; }
        }
        i = end;
      } else if (ch === "{" || ch === "[") {
        if (depth === 0 && ch === "[") return null;
        /* A wanted field that is an object or a list is no title or id: the whole read decides. */
        if (depth === 1 && key !== null && wanted.includes(key)) return null;
        depth++; i++;
      } else if (ch === "}" || ch === "]") {
        if (--depth === 0) return null;
        i++;
      } else if (ch === ",") {
        if (depth === 1) key = null;
        i++;
      } else if (depth === 1 && key !== null && /[-\dtfn]/.test(ch)) {
        const word = /^[-+.\w]+/.exec(text.slice(i, i + 64))![0];
        /* Cut off by the end of what was read: its last digits may be missing. */
        if (i + word.length >= text.length) return null;
        if (wanted.includes(key) && !(key in out)) { out[key] = JSON.parse(word); left--; }
        i += word.length;
      } else i++;
      if (!left) return out;
    }
  } catch { /* not JSON: the whole read says so */ }
  return null;
}

/** A Claude chat file's title fields: from its first bytes when they are all there, else from the whole file. */
function readClaudeFields(file: string, size: number): Record<string, unknown> {
  if (size > HEAD_BYTES) {
    const fd = openSync(file, "r");
    try {
      const b = Buffer.allocUnsafe(HEAD_BYTES), got = readSync(fd, b, 0, HEAD_BYTES, 0);
      const head = headFields(b.toString("utf8", 0, got), CLAUDE_FIELDS);
      if (head) return head;
    } finally { closeSync(fd); }
  }
  return JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")) as Record<string, unknown>;
}

/** Read `%APPDATA%/Claude/claude-code-sessions/<org>/<project>/local_*.json`. */
export function readClaudeDesktopTitles(roots: readonly string[]): Map<string, TitleEntry> {
  const out = new Map<string, TitleEntry>();
  const put = (key: string, entry: TitleEntry) => {
    if (!key) return;
    const prev = out.get(key);
    if (!prev || entry.at >= prev.at) out.set(key, entry);
  };
  for (const root of roots) {
    if (!root || !existsSync(root)) continue;
    for (const org of safeReaddir(root)) {
      const orgDir = join(root, org);
      for (const proj of safeReaddir(orgDir)) {
        const projDir = join(orgDir, proj);
        for (const file of safeReaddir(projDir)) {
          if (!/^local_[\w-]+\.json$/i.test(file)) continue;
          const full = join(projDir, file);
          const st = safeStat(full);
          if (!st?.isFile()) continue;
          const stamp = `${st.size}:${Math.round(st.mtimeMs)}`;
          let hit = claudeFileCache.get(full);
          if (!hit || hit.stamp !== stamp) {
            try {
              const j = readClaudeFields(full, st.size);
              const id = typeof j.sessionId === "string" ? j.sessionId.trim() : file.slice(0, -5);
              const cli = typeof j.cliSessionId === "string" ? j.cliSessionId.trim() : "";
              const title = safeDesktopTitle(j.title);
              const activity = typeof j.lastActivityAt === "number" && Number.isFinite(j.lastActivityAt) ? j.lastActivityAt : 0;
              /* A rename in the app writes the file but leaves lastActivityAt alone. */
              hit = keep(claudeFileCache, full, { stamp, id, cli, title, at: Math.max(activity, Math.round(st.mtimeMs)) });
            } catch {
              if (!hit) continue;
            }
          }
          if (!hit.title) continue;
          const entry: TitleEntry = { title: hit.title, source: "claude-desktop", at: hit.at };
          if (hit.id) put(hit.id, entry);
          if (hit.cli) {
            put(hit.cli, entry);
            put(`claude:${hit.cli}`, entry);
            put(`cli_${hit.cli}`, entry);
          }
        }
      }
    }
  }
  return out;
}

/** Read lock-free `~/.codex/session_index.jsonl` (`{id, thread_name, updated_at}`). */
export function readCodexSessionIndex(indexFile: string): Map<string, TitleEntry> {
  const st = safeStat(indexFile);
  if (!st?.isFile()) return new Map();
  const stamp = `${st.size}:${Math.round(st.mtimeMs)}`;
  const hit = codexIndexCache.get(indexFile);
  if (hit && hit.stamp === stamp) return hit.rows;
  const rows = new Map<string, TitleEntry>();
  try {
    const raw = readFileSync(indexFile, "utf8").replace(/^\uFEFF/, "");
    for (const line of raw.split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        const row = JSON.parse(line) as { id?: unknown; thread_name?: unknown; updated_at?: unknown };
        const id = typeof row.id === "string" ? row.id.trim() : "";
        const title = safeDesktopTitle(row.thread_name);
        if (!id || !title) continue;
        const at = typeof row.updated_at === "string" && Number.isFinite(Date.parse(row.updated_at)) ? Date.parse(row.updated_at) : 0;
        const generic = GENERIC_CODEX_RE.test(title);
        const prev = rows.get(id);
        // Prefer real user thread names over generic "Guardian review", else newest updated_at / latest line.
        if (!prev || (prev.generic && !generic) || (prev.generic === generic && at >= prev.at)) {
          rows.set(id, { title, source: "codex-index", at, generic });
        }
      } catch { /* skip malformed line */ }
    }
  } catch {
    return hit?.rows ?? new Map();
  }
  codexIndexCache.set(indexFile, { stamp, rows });
  return rows;
}

/** Read `~/.codex/state_5.sqlite` `threads.name` as secondary fallback when `session_index.jsonl` lacks an entry. */
export function readCodexDbTitles(dbFile: string): Map<string, TitleEntry> {
  const stamp = sqliteStamp(dbFile);
  if (!stamp) return new Map();
  const hit = sqliteCache.get(dbFile);
  if (hit && hit.stamp === stamp) return hit.rows;
  const found = querySqlite(
    dbFile,
    "SELECT id, name, updated_at, thread_source FROM threads WHERE name IS NOT NULL AND name != ''",
  );
  if (!found) return hit?.rows ?? new Map();
  const rows = new Map<string, TitleEntry>();
  for (const r of found) {
    const id = typeof r.id === "string" ? r.id.trim() : "";
    const threadSource = typeof r.thread_source === "string" ? r.thread_source : "";
    if (!id || (threadSource && threadSource !== "user")) continue;
    const title = safeDesktopTitle(r.name);
    if (!title) continue;
    const updated = typeof r.updated_at === "number" ? r.updated_at * 1000 : typeof r.updated_at === "bigint" ? Number(r.updated_at) * 1000 : 0;
    const generic = GENERIC_CODEX_RE.test(title);
    rows.set(id, { title, source: "codex-db", at: updated, generic });
  }
  sqliteCache.set(dbFile, { stamp, rows });
  return rows;
}

/** Combined Codex desktop title lookup (`session_index.jsonl` primary + `state_5.sqlite` secondary). */
export function readCodexDesktopTitles(dirs?: Partial<Pick<DesktopTitleDirs, "codexIndex" | "codexDb">>): Map<string, TitleEntry> {
  const defaults = defaultDesktopTitleDirs();
  const indexFile = dirs?.codexIndex ?? defaults.codexIndex;
  const dbFile = dirs?.codexDb ?? defaults.codexDb;
  const fromIndex = readCodexSessionIndex(indexFile);
  const fromDb = readCodexDbTitles(dbFile);
  const out = new Map<string, TitleEntry>(fromIndex);
  for (const [id, entry] of fromDb) {
    const prev = out.get(id);
    /* Its `updated_at` moves on every message, not on a rename, so it says nothing about whose name is newer. */
    if (!prev || (prev.generic && !entry.generic)) out.set(id, entry);
  }
  return out;
}

function readSeatConversationIds(handoversDir?: string): { map: Map<string, string>; prefixes: Map<string, string>; ids: Set<string>; stamp: string } {
  const empty = { map: new Map<string, string>(), prefixes: new Map<string, string>(), ids: new Set<string>(), stamp: "" };
  if (!handoversDir) return empty;
  const file = join(handoversDir, "seats.json");
  const st = safeStat(file);
  if (!st?.isFile()) return empty;
  const stamp = `${st.size}:${Math.round(st.mtimeMs)}`;
  const hit = seatsCache.get(file);
  if (hit && hit.stamp === stamp) return hit;
  const map = new Map<string, string>();
  const prefixes = new Map<string, string>();
  const ids = new Set<string>();
  try {
    const raw = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")) as {
      seats?: { id?: unknown; conversationId?: unknown }[];
    };
    for (const s of raw.seats ?? []) {
      const id = typeof s?.id === "string" ? s.id.trim() : "";
      const conv = typeof s?.conversationId === "string" ? s.conversationId.trim() : "";
      if (id) ids.add(id);
      if (conv) ids.add(conv);
      if (!id || !conv) continue;
      map.set(id, conv);
      if (UUID_RE.test(conv)) prefixes.set(conv.slice(0, 8).toLowerCase(), id);
    }
  } catch {
    return hit ?? empty;
  }
  const read = { stamp, map, prefixes, ids };
  seatsCache.set(file, read);
  return read;
}

/** A 32-bit FNV-1a over every id and its title: any rename changes it, also one that moves no count and no newest time. */
function titlesHash(byId: ReadonlyMap<string, TitleEntry>): string {
  let h = 0x811c9dc5;
  const add = (s: string) => {
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    h = Math.imul(h ^ 0xffff, 0x01000193);
  };
  for (const [key, entry] of byId) { add(key); add(entry.title); }
  return (h >>> 0).toString(16);
}

/**
 * Load and merge live desktop titles across Antigravity, Claude Desktop/Code, and Codex/Astra.
 * Pass `dirs` in tests to isolate completely from the host user profile.
 */
export function readAllDesktopTitles(handoversDir?: string, dirs?: Partial<DesktopTitleDirs>): DesktopTitleMap {
  if (dirs !== undefined) return readTitlesNow(handoversDir, dirs);
  const key = handoversDir ?? "", was = keptTitles.get(key);
  if (was && Date.now() - was.at < TITLES_TTL_MS) return was.titles;
  const titles = readTitlesNow(handoversDir);
  keptTitles.set(key, { at: Date.now(), titles });
  return titles;
}

function readTitlesNow(handoversDir?: string, dirs?: Partial<DesktopTitleDirs>): DesktopTitleMap {
  const d = { ...defaultDesktopTitleDirs(), ...dirs };
  const agyPb = readAntigravityAnnotations(d.antigravityAnnotations);
  const agyDb = readAntigravityDbTitles(d.antigravityDb);
  const antigravity = new Map<string, TitleEntry>(agyPb);
  for (const [id, entry] of agyDb) {
    if (!antigravity.has(id)) antigravity.set(id, entry);
  }

  const claude = readClaudeDesktopTitles(d.claudeDesktop);
  const codex = readCodexDesktopTitles({ codexIndex: d.codexIndex, codexDb: d.codexDb });
  const seats = readSeatConversationIds(handoversDir);

  const byId = new Map<string, TitleEntry>();
  const put = (key: string, entry: TitleEntry) => {
    if (!key) return;
    const prev = byId.get(key);
    if (!prev || (prev.generic && !entry.generic)) byId.set(key, entry);
  };

  const agyPrefixCounts = new Map<string, number>();
  // Count each conversation once, including seats whose annotations have not arrived.
  for (const id of new Set([...antigravity.keys(), ...seats.map.values()])) {
    if (UUID_RE.test(id)) {
      const pfx = id.slice(0, 8).toLowerCase();
      agyPrefixCounts.set(pfx, (agyPrefixCounts.get(pfx) ?? 0) + 1);
    }
  }
  // A seat without an annotation can still collide with another conversation.
  const seatedConvPrefixes = new Map(seats.prefixes);
  for (const prefix of seatedConvPrefixes.keys()) {
    if (agyPrefixCounts.get(prefix) !== 1) seatedConvPrefixes.delete(prefix);
  }
  for (const [id, entry] of antigravity) {
    put(id, entry);
    put(`antigravity:${id}`, entry);
    if (UUID_RE.test(id)) {
      const pfx = id.slice(0, 8).toLowerCase();
      // Map unambiguous 8-hex prefixes used by usage.json (`helium-<8hex>`, `neon-worker-<8hex>`) to exact Antigravity titles.
      if (agyPrefixCounts.get(pfx) === 1) {
        put(`helium-${pfx}`, entry);
        put(`neon-worker-${pfx}`, entry);
      }
    }
  }
  for (const [id, entry] of claude) {
    put(id, entry);
  }
  for (const [id, entry] of codex) {
    put(id, entry);
    put(`codex:${id}`, entry);
  }
  // Map seated coordinator aliases (e.g. antigravity-neon-1..5) to their exact Desktop conversation title.
  for (const [seatId, convId] of seats.map) {
    const hit = antigravity.get(convId) ?? codex.get(convId) ?? claude.get(convId);
    if (hit) put(seatId, hit);
  }

  const stamp = [
    `agy:${antigravity.size}:${[...antigravity.values()].reduce((m, e) => Math.max(m, e.at), 0)}`,
    `cl:${claude.size}:${[...claude.values()].reduce((m, e) => Math.max(m, e.at), 0)}`,
    `cdx:${codex.size}:${[...codex.values()].reduce((m, e) => Math.max(m, e.at), 0)}`,
    `s:${seats.stamp}`,
    `h:${titlesHash(byId)}`,
  ].join("|");

  const resolve = (
    id: string,
    extras?: { cli?: string; sessionId?: string; conversationId?: string; desktopId?: string; allowGeneric?: boolean },
  ): string => {
    if (typeof id !== "string") return "";
    const allowGeneric = extras?.allowGeneric === true;
    const candidates: string[] = [];
    const push = (v?: string) => { if (v && typeof v === "string" && v.trim()) candidates.push(v.trim()); };
    push(extras?.conversationId);
    push(extras?.desktopId);
    push(id);
    if (/^(?:helium|neon-worker)-[0-9a-f]{8}$/i.test(id)) push(id.toLowerCase());
    if (id.startsWith("antigravity:") || id.startsWith("claude:") || id.startsWith("codex:")) {
      push(id.slice(id.indexOf(":") + 1));
    }
    if (id.startsWith("cli_")) push(id.slice(4));
    push(extras?.cli);
    push(extras?.sessionId);
    const mappedSeat = seats.map.get(id);
    if (mappedSeat) push(mappedSeat);

    let fallbackGeneric = "";
    for (const key of candidates) {
      const hit = byId.get(key);
      if (!hit) continue;
      if (!hit.generic) return hit.title;
      if (!fallbackGeneric) fallbackGeneric = hit.title;
    }
    return allowGeneric ? fallbackGeneric : "";
  };

  return {
    byId,
    antigravity,
    claude,
    codex,
    seatConversationIds: seats.map,
    seatedConvPrefixes,
    seatIds: seats.ids,
    stamp,
    resolve,
  };
}
