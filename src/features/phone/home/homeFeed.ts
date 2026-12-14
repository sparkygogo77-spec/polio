/**
 * 📱 PHONEBUILD (J, 14 Dec 2026, from his phone: "i need the coordinator panel though and how will i start the new
 * chats? … i can only see the pictures but i want my rotatable models and sandbox"): what the phone's home shows, cut
 * from the whole lanes feed (6 MB) to what five pages need (about 100 KB). Pure and import-light: the Helper runs it
 * for a phone on Tailscale (helper/server/phone.ts), the page runs it itself when it is open on the PC.
 */
import { codeOf, preparedOf, type QueueChat, type QueueFeed } from "../../agents/queue/queue.ts";

export type HomeState = "need" | "work" | "rest" | "park";
export interface HomeLine { at: string; text: string }
export interface HomeChat { id: string; badge: string; code: string; state: HomeState; title: string; lead: boolean; colour: string; lines: HomeLine[] }
export interface HomeNote { at: string; to: string; text: string; read: boolean }
export interface HomeStart { id: string; code: string; emoji: string; title: string; model: string; effort: string }
/** `path` is the model inside the PC's Lanterns project; "" when the option has only a picture. */
export interface HomeOption { key: string; label: string; why: string; picture: string; model: string; path: string; clip: string }
export interface HomeRound { id: string; title: string; several: boolean; by: string; options: HomeOption[] }
export interface HomeAsk { id: string; title: string; why: string; several: boolean; by: string; options: { key: string; label: string; why: string }[] }
export interface HomeFeed { chats: HomeChat[]; notes: HomeNote[]; starts: HomeStart[]; rounds: HomeRound[]; asks: HomeAsk[] }

type Raw = Record<string, unknown>;
const words = (v: unknown, max = 600) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const rows = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((x): x is Raw => !!x && typeof x === "object") : []);
const ORDER: Record<string, number> = { need: 0, work: 1, rest: 2, park: 3 };
const isPicture = (p: string) => /\.(png|jpe?g|gif|webp)$/i.test(p) && !/^\/|\.\.|:|\\/.test(p);
/** The file inside Documents/LanternLive, the Helper's Lanterns project (the same rule as `agents/shownOption.ts`). */
export function lanternPath(glb: unknown): string {
  const f = words(glb, 400).replace(/\\/g, "/"), at = f.toLowerCase().indexOf("/documents/lanternlive/");
  return at >= 0 && /\.(glb|gltf)$/i.test(f) && !f.includes("..") ? f.slice(at + "/documents/lanternlive/".length) : "";
}

/** The last things a chat said, oldest first: what it told J, its log, then its one live line. */
function linesOf(x: Raw): HomeLine[] {
  const all = [...rows(x.messages), ...rows(x.log)].map((m) => ({ at: words(m.at, 40), text: words(m.text) })).filter((m) => m.text);
  all.sort((a, b) => (Date.parse(a.at) || 0) - (Date.parse(b.at) || 0));
  for (const t of [words(x.note), words(x.last)]) if (t && !all.some((m) => m.text === t)) all.push({ at: words(x.lastSeen, 40), text: t });
  return all.slice(-6);
}

export function homeOf(feed: unknown, presses: readonly unknown[] = []): HomeFeed {
  const f = (feed && typeof feed === "object" ? feed : {}) as Raw, sent = rows(presses);
  const coords = rows(f.coordinators).map((c) => ({ ...c, id: words(c.id), chats: rows(c.chats).filter((x) => typeof x.id === "string") }));
  const all = coords.flatMap((c) => c.chats);
  const badgeOf = (x: Raw) => [words(x.emoji, 12), words(x.code, 24) || words(x.name, 40)].filter(Boolean).join(" ");
  const byId = new Map(all.map((x) => [String(x.id), x]));
  const who = (v: unknown) => { const id = words(v, 120), x = byId.get(id); return x ? badgeOf(x) : id.startsWith("local_") ? "" : id; };
  const chats = all.filter((x) => !x.hidden && !x.archived && words(x.state) in ORDER && !String(x.id).startsWith("pending:"))
    .map((x): HomeChat => ({ id: String(x.id), badge: badgeOf(x), code: words(x.code, 24), state: words(x.state) as HomeState, title: words(x.title, 160), lead: words(x.kind).includes("coordinator"), colour: words(x.colour, 24), lines: linesOf(x) }))
    .sort((a, b) => Number(b.lead) - Number(a.lead) || ORDER[a.state]! - ORDER[b.state]!);
  const notes = sent.filter((p) => ["say", "note", "new-chat"].includes(words(p.kind)) && words(p.text)).slice(-30).reverse()
    .map((p): HomeNote => ({ at: words(p.at, 40), to: who(p.target), text: words(p.text), read: !!p.readAt }));
  const starting = new Set(sent.filter((p) => p.kind === "continue").map((p) => words(p.target, 60)));
  const starts = preparedOf({ coordinators: coords } as unknown as QueueFeed).filter((x: QueueChat) => !starting.has(`pending:${codeOf(x)}`))
    .map((x: QueueChat): HomeStart => ({ id: x.id, code: codeOf(x), emoji: x.emoji ?? "", title: words((x as unknown as Raw).title, 200) || words(x.name, 200), model: words(x.model, 40), effort: words(x.effort, 20) }));
  /* A pick closes a round here; "Took back:" (🎚 RATESEND) opens it again. */
  const picked = new Set<string>();
  for (const p of sent) { const t = words(p.target, 120); if (p.kind === "choose" || p.kind === "answer") picked.add(t); else if (p.kind === "note" && words(p.text).startsWith("Took back:")) picked.delete(t); }
  const empty = (v: unknown) => v === undefined || v === null || v === "";
  const rounds = rows(f.iterations).flatMap((r): HomeRound[] => {
    const id = words(r.id, 120);
    if (!id || r.closed === true || picked.has(id) || !empty(r.chosen)) return [];
    const options = rows(r.options).flatMap((o): HomeOption[] => {
      const key = words(o.key, 40), picture = words(o.picture, 300).replace(/^handovers[/]/, ""), path = lanternPath(o.glb);
      return key ? [{ key, label: words(o.label, 160) || key, why: words(o.why, 500) || words(o.desc, 500), picture: isPicture(picture) ? picture : "", model: words(o.model, 80), path, clip: words(o.clip, 80) }] : [];
    });
    return options.some((o) => o.path || o.picture) ? [{ id, title: words(r.title, 240) || words(r.question, 240) || id, several: r.multi !== false, by: who(r.lane), options }] : [];
  }).reverse();
  const roundIds = new Set(rows(f.iterations).map((r) => words(r.id, 120)));
  const asks = rows(f.decisions).flatMap((d): HomeAsk[] => {
    const id = words(d.id, 120);
    if (!id || d.closed === true || !empty(d.answer) || picked.has(id) || roundIds.has(words(d.iteration, 120))) return [];
    const options = rows(d.options).flatMap((o) => (words(o.key, 40) ? [{ key: words(o.key, 40), label: words(o.label, 200) || words(o.key, 40), why: words(o.desc, 400) }] : []));
    return [{ id, title: words(d.question, 400) || id, why: words(d.why, 500) || words(d.what, 500), several: d.multi !== false, by: who(d.owner) || words(d.about, 60), options }];
  }).reverse();
  return { chats, notes, starts, rounds, asks };
}
