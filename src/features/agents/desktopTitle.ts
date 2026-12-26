/**
 * Single canonical C-Panel display-title resolution across all 3 desktop apps:
 * Antigravity, Claude Desktop/Code, and Codex/Astra.
 *
 * Pure and import-free so both browser UI components and Node headless tests import it directly.
 */

export type TitleCarrier = {
  id?: string | null;
  desktopTitle?: string | null;
  deskTitle?: string | null;
  appTitle?: string | null;
  sessionName?: string | null;
  name?: string | null;
  title?: string | null;
  code?: string | null;
  namedAt?: string | null;
  realName?: string | null;
};

/** Raw session/chat IDs that should never be treated as a human-readable desktop title. */
const RAW_ID_RE = /^(?:(?:claude|codex|antigravity):)?(?:local_[\w-]*|cli_[\w-]*|pending:[\w:-]*|(?:helium|neon-worker)-[\da-f]{6,12}|[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i;

/** Synthetic fallback names generated when a real desktop title was missing. */
const SYNTHETIC_RE = /^(?:new chat|new conversation|untitled chat|a chat with no name|\(unnamed\)|agent|coordinator(?:\s+\d+)?|chat\s+[\da-f]{4,8}|(?:astra worker|codex)\s*[·-]\s*[\da-f]{4,12}|cdx-[\da-f]{4,12}|(?:(?:🎈|⚡)\s*)?(?:⚡\s*neon\s*\/\s*🎈\s*)?(?:helium|neon)\s*\([^)]+\)\s*[·-]\s*[\da-f]{4,12}|helium_[\da-f]{4,12}|neon_worker_[\da-f]{4,12})$/iu;

/** Bare model family names with no identifying detail. */
const BARE_FAMILY_RE = /^(?:[^\p{L}\p{N}]*)(?:neon|gemini|opus|fable|astra|sonnet|haiku|helium|claude|codex|dot)(?:\s+\d+(?:\.\d+)?)?$/iu;

/** A leading emoji/pictograph grapheme (e.g. ⚡, 🚪, 🧭, ✦, 👑). */
const LEADING_ICON_RE = /^(?:\p{RI}{2}|[\p{Extended_Pictographic}✦✸●](?:\uFE0F|\p{EMod})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{EMod})?)*)/u;

/** Normalize control characters without corrupting UTF-8/emoji or stripping meaningful punctuation. */
export function normalizeTitleText(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}

/** True when `s` is a raw internal ID (e.g. `local_<uuid>`, bare UUID, `claude:<uuid>`). */
export function isRawChatId(s: string): boolean {
  const t = normalizeTitleText(s);
  return !t || RAW_ID_RE.test(t);
}

/** True when `s` is a synthetic fallback label (e.g. `Astra Worker · abc123`, `Codex · abc123`, `New Chat`). */
export function isSyntheticChatTitle(s: string): boolean {
  const t = normalizeTitleText(s);
  return !t || RAW_ID_RE.test(t) || SYNTHETIC_RE.test(t) || BARE_FAMILY_RE.test(t);
}

/** True when `s` is a valid non-synthetic desktop title (preserves UTF-8/emoji verbatim). */
export function isRealDesktopTitle(s: unknown): s is string {
  const t = normalizeTitleText(s);
  return !!t && !RAW_ID_RE.test(t) && !SYNTHETIC_RE.test(t) && !BARE_FAMILY_RE.test(t);
}

/** True when `title` already begins with an emoji/icon (so UI badges don't double-prefix one). */
export function hasLeadingIcon(title: string): boolean {
  return LEADING_ICON_RE.test(normalizeTitleText(title));
}

/**
 * Returns the exact desktop title on a chat/session/profile if present (unless J manually renamed
 * it via `namedAt` and `respectManualRename` is true).
 */
export function exactDesktopTitle(x: TitleCarrier | null | undefined, respectManualRename = true): string {
  if (!x) return "";
  if (respectManualRename && x.namedAt) return "";
  for (const candidate of [x.desktopTitle, x.deskTitle, x.appTitle]) {
    const t = normalizeTitleText(candidate);
    if (isRealDesktopTitle(t)) return t;
  }
  return "";
}

/**
 * Canonical C-Panel display name rule across all 3 models:
 *   1. Manual rename typed by J (`namedAt` + `code`/`name`)
 *   2. Exact desktop-app title (`desktopTitle || deskTitle || appTitle`) — verbatim, never stripped
 *   3. Real non-synthetic `sessionName` / `name` / `title` (preferring non-bare-family over bare family)
 *   4. `code` (when not a raw ID)
 *   5. Synthetic fallback `name` / `title` (only when nothing real exists)
 *   6. `id` or `fallback`
 */
export function displayChatTitle(x: TitleCarrier | null | undefined, fallback = "Chat"): string {
  if (!x) return fallback;
  const code = normalizeTitleText(x.code);
  const name = normalizeTitleText(x.name);
  const title = normalizeTitleText(x.title);
  const sessionName = normalizeTitleText(x.sessionName);

  if (x.namedAt) {
    if (code && !isRawChatId(code)) return code;
    if (name && !isRawChatId(name)) return name;
  }

  const desktop = exactDesktopTitle(x, false);
  if (desktop) return desktop;

  const realCandidates = [sessionName, name, title].filter((v) => isRealDesktopTitle(v));
  const specific = realCandidates.find((v) => !BARE_FAMILY_RE.test(v));
  if (specific) return specific;
  if (realCandidates[0]) return realCandidates[0];

  if (code && !isRawChatId(code)) return code;

  for (const synth of [sessionName, name, title]) {
    if (synth && !isRawChatId(synth)) return synth;
  }

  const id = normalizeTitleText(x.id);
  return id || fallback;
}

/**
 * Combines an optional UI emoji with a display title without duplicating an emoji
 * the desktop title already begins with (e.g. `⚡` + `⚡ Neon Bolt` -> `⚡ Neon Bolt`).
 */
export function withSingleEmoji(emoji: string | null | undefined, title: string): string {
  const e = normalizeTitleText(emoji);
  const t = normalizeTitleText(title);
  if (!e) return t;
  if (!t) return e;
  const bare = (s: string) => s.replace(/\uFE0F/g, "");
  if (bare(t).startsWith(bare(e))) return t;
  if (hasLeadingIcon(t)) return t;
  return `${e} ${t}`;
}

/** The emoji a title opens with, whole (skin tone, joined parts and variation mark included); "" when it opens with words. */
export function leadingIcon(title: string): string {
  return LEADING_ICON_RE.exec(title.trim())?.[0] ?? "";
}

/**
 * The title without `emoji` in front, or null when it does not open with it or is nothing else. The variation mark may be
 * there on one side only (`⚔` and `⚔️`); the rest of the title stays exactly as written, its own marks too.
 */
export function withoutLeadingEmoji(title: string, emoji: string | null | undefined): string | null {
  const e = Array.from((emoji ?? "").replace(/\uFE0F/g, "").trim());
  if (!e.length) return null;
  const t = title.trim();
  let i = 0;
  for (const ch of e) {
    if (!t.startsWith(ch, i)) return null;
    i += ch.length;
    while (t[i] === "\uFE0F") i++;
  }
  const rest = t.slice(i);
  /* 👩 is not the front of 👩‍💻, nor 👍 of 👍🏽. */
  if (/^(?:\u200D|\p{EMod})/u.test(rest)) return null;
  return rest.replace(/^[\s·:|-]+/, "") || null;
}

/**
 * Secondary short code pill to show beside a full desktop title only when it adds new info
 * (e.g. `C187` is hidden if the title already contains `(C187)` or equals `C187`).
 */
export function secondaryCodeBadge(title: string, code: string | null | undefined): string {
  const c = normalizeTitleText(code);
  if (!c || isRawChatId(c) || isSyntheticChatTitle(c)) return "";
  const t = normalizeTitleText(title);
  if (!t) return c;
  if (t.toLowerCase() === c.toLowerCase()) return "";
  if (c.length >= 2 && t.toLowerCase().includes(c.toLowerCase())) return "";
  return c;
}
