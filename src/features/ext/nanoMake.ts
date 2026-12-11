/**
 * 🤖 GEMINIMAKE (J, 11 Dec 2026, markup on /home: "i need the option to add a model design we have for a polish design,
 * new variations, or new designs for completely new ideas as well, and i need it to use the same chat for it or allow me
 * to select chats for the browser because im not sure what its going to do when i press make").
 *
 * Plain and import-free, so tests/geminimake.mjs reads it with no page:
 *   - the four kinds of Make (your words only, Polish, Variations, New ideas) and the words each puts before J's own;
 *   - the chats J can send into (new, the one the window shows, every earlier chat a run made), each in plain words;
 *   - the one line that says what Make will do before J presses it.
 */

export type MakeKind = "words" | "polish" | "variations" | "new";
export const KINDS: { id: MakeKind; word: string; tip: string }[] = [
  { id: "words", word: "Just my words", tip: "Only what you type goes to Gemini" },
  { id: "polish", word: "Polish", tip: "Keep the design, make it cleaner and finer" },
  { id: "variations", word: "Variations", tip: "The same creature, several different takes" },
  { id: "new", word: "New ideas", tip: "Use the design only as a start for completely new ones" },
];

/** The words a kind puts before J's own; `models` are the model designs in the prompt, by name. */
export function kindLead(kind: MakeKind, models: readonly string[]): string {
  const which = models.length ? `our model design${models.length > 1 ? "s" : ""} (${models.join(", ")})` : "the design in the picture";
  const style = "Keep it a blocky model made of cubes with pixel textures, like the picture.";
  if (kind === "polish") return `Polish ${which}: the same creature, shape and colours, cleaner and with finer detail. ${style} One finished picture.`;
  if (kind === "variations") return `Make 4 new variations of ${which}: the same creature, each a clearly different take (pose, colours, parts). ${style} One picture with all 4 side by side.`;
  if (kind === "new") return `Use ${which} only as a starting point for completely new designs: 4 new creature ideas that are not this one. Same blocky cube style with pixel textures. One picture with all 4 side by side.`;
  return "";
}

/** What goes to Gemini: the kind's lead, then J's words. */
export function fullPrompt(kind: MakeKind, words: string, models: readonly string[]): string {
  const lead = kindLead(kind, models), w = words.trim();
  return lead && w ? `${lead}\n\n${w}` : lead || w;
}

/** Make can go when there are words, or a kind with a picture to work from. */
export const canMake = (kind: MakeKind, words: string, pictures: number) => !!words.trim() || (kind !== "words" && pictures > 0);

/* ---- which chat ---- */

export type RunLite = { id: string; at: string; prompt: string; state: string; chatUrl?: string; pictures: string[] };
/** "new": a fresh chat. "here": the chat the Gemini window shows now. Else a chat's own Gemini link. */
export type ChatPick = "new" | "here" | string;
export type ChatOption = { value: ChatPick; word: string; url?: string };

const short = (s: string, n = 46) => { const t = s.replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const hhmm = (iso: string) => { const d = new Date(iso); return Number.isNaN(+d) ? "" : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

/** Every chat J can send into: new, the one the window shows (when it is one), then each earlier chat once, newest first. */
export function chatOptions(runs: readonly RunLite[], chatNow: string | null | undefined): ChatOption[] {
  const seen = new Map<string, RunLite[]>();
  for (const r of runs) if (r.chatUrl && /\/app\/[A-Za-z0-9_-]{4,}/.test(r.chatUrl)) { const k = r.chatUrl; if (!seen.has(k)) seen.set(k, []); seen.get(k)!.push(r); }
  const out: ChatOption[] = [{ value: "new", word: "New chat" }];
  const nowRuns = chatNow ? seen.get(chatNow) : undefined;
  if (chatNow) out.push({ value: "here", url: chatNow, word: `Same chat as last time${nowRuns?.length ? `: “${short(nowRuns[nowRuns.length - 1]!.prompt, 34)}”` : ""}` });
  for (const [url, rs] of seen) {
    if (url === chatNow) continue;
    const first = rs[rs.length - 1]!, made = rs.reduce((n, r) => n + r.pictures.length, 0);
    out.push({ value: url, url, word: `“${short(first.prompt)}” · ${hhmm(first.at)} · ${rs.length} ask${rs.length > 1 ? "s" : ""}, ${made} picture${made === 1 ? "" : "s"}` });
  }
  return out;
}

/** The chat link Make sends with (none for a new chat, or for "here" on a Helper too old to take one). */
export function chatUrlFor(pick: ChatPick, opts: readonly ChatOption[], helperPicks: boolean): string | undefined {
  if (pick === "new" || !helperPicks) return undefined;
  return opts.find((o) => o.value === pick)?.url;
}

/** The line under Make: what pressing it does, in plain words. */
export function makeWill(o: { kind: MakeKind; pick: ChatPick; opts: readonly ChatOption[]; pictures: number; models: number; helperPicks: boolean; words: string }): string {
  const what = o.kind === "polish" ? "a polished version" : o.kind === "variations" ? "4 variations" : o.kind === "new" ? "4 new designs" : "what you typed";
  const pics = o.pictures ? ` with ${o.pictures} picture${o.pictures > 1 ? "s" : ""}${o.models ? ` (${o.models} of them our model${o.models > 1 ? "s" : ""})` : ""}` : "";
  if (o.pick === "new") return `Make will open a new Gemini chat and ask for ${what}${pics}. Nothing before it is seen.`;
  const opt = o.opts.find((x) => x.value === o.pick);
  if (!opt) return `Make will open a new Gemini chat and ask for ${what}${pics}.`;
  if (!o.helperPicks && o.pick !== "here") return "This Helper can only use the chat Gemini shows now: update the Polio Helper to pick an earlier chat.";
  const where = o.pick === "here" ? "the same chat as last time" : `the chat ${opt.word.split(" · ")[0]}`;
  return `Make will send into ${where} and ask for ${what}${pics}. Gemini sees everything said in that chat before.`;
}
