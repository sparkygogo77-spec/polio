/**
 * 🚀 STARTPAGE on a phone (J, 14 Dec 2026: "I cant start task cards most importantly"): the app's new-chat link opens
 * on the PC only, so there the Start key copies one short message, "start PARTWHEEL", and opens the coordinator's chat in the
 * Claude app, where J pastes it. Measured 14 Dec: one message from his phone started seven chats that way; a press left for
 * "the coordinator's next turn" needed a message from him anyway (`handovers/open/startpage-phone.md`).
 *
 * The address is the green coordinator's own (`agents/queue/deck.mjs` writes it, the Helper serves it); with none, the
 * Claude app's list of chats. Import-free, so tests/startpage-phone.mjs reads it with no server.
 */
export const ALL_CHATS = "https://claude.ai/code";
export const onPhone = () => typeof navigator !== "undefined" && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

/** The message: "start PARTWHEEL", what J adds to it, then how any chat carries it out (so it works pasted anywhere). */
export function phoneWords(codes: readonly string[], note = ""): string {
  const which = codes.join(" ");
  return [`start ${which}`, ...(note.trim() ? [note.trim()] : []), `(run: node agents/queue/cards.mjs --start ${which} < /dev/null, and do what it prints)`].join("\n");
}
/** Only an address of one chat on claude.ai is opened; anything else in the file is the list of chats. */
export const doorOf = (raw: unknown): string => { const u = (raw as { url?: unknown } | null)?.url; return typeof u === "string" && /^https:\/\/claude\.ai\/code\/session_\w{8,80}$/.test(u) ? u : ALL_CHATS; };

let door: Promise<string> | null = null, doorNow = ALL_CHATS;
/** Reads the address before the press: a phone opens an app only straight from a finger's press. */
export function readDoor(helper: string): Promise<string> {
  return (door ??= fetch(`${helper}/lanes/file/open/research/phone-start.json`, { cache: "no-store", signal: AbortSignal.timeout(8_000) }).then((r) => (r.ok ? r.json() : null)).then((j) => (doorNow = doorOf(j)), () => { door = null; return ALL_CHATS; }));
}

async function copy(words: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(words); return true; } catch { /* no clipboard on a plain http address: the old way */ }
  const a = document.createElement("textarea");
  a.value = words; a.style.position = "fixed"; a.style.opacity = "0";
  document.body.append(a); a.select();
  try { return document.execCommand("copy"); } catch { return false; } finally { a.remove(); }
}

/** One press on a phone. Returns what the pressed card says. */
export async function startOnPhone(codes: readonly string[], note = ""): Promise<string> {
  const copied = await copy(phoneWords(codes, note));
  window.location.href = doorNow;
  return copied ? "Copied. Paste it in the coordinator's chat" : `Write in the coordinator's chat: start ${codes.join(" ")}`;
}
