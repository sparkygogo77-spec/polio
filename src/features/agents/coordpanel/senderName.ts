/**
 * 🏷 C131 (J, 23 Dec 2026: "the chats are just named opus instead of what it actually is"): who sent a group message, by
 * its own name. The model's family ("Opus", "Neon") is only said when nothing else is known; the model itself goes in
 * the small `meta` beside the name ("C130 · O5.6L"). Pure; tests/c131-sender-names.mjs runs it in node.
 */
import { MODEL_INFO, modelKeyOf, modelKeyOfWords, type ChatMessage, type ChatProfile, type ModelKey } from "./groupChatModel";
import { shown as drawable } from "@/core/lib/oldEmoji";
import { exactDesktopTitle, hasLeadingIcon, isRawChatId, withSingleEmoji } from "../desktopTitle";

/** A chat of the lanes feed, as far as its name goes. `namedAt`: J renamed it, and its code is then the name he typed. */
export type NamedChat = { id: string; name?: string; desktopTitle?: string; deskTitle?: string; appTitle?: string; code?: string; emoji?: string; model?: string; namedAt?: string };
export type SenderInput = {
  fromId?: string; from?: string; text?: string; title?: unknown; task?: string; model?: string; effort?: string;
  profile?: ChatProfile | null; chat?: NamedChat | null;
};
export type SenderName = { icon: string; name: string; meta: string; family: ModelKey };

const FAMILY = "Neon|Gemini|Opus|Fable|Astra|Sonnet|Haiku|Helium|Claude|Codex|Dot";
const BARE = new RegExp(`^(?:${FAMILY}|Agent|Coordinator)$`, "i");
const C_CODE = /^C\d{2,3}$/i;
const LANE_CODE = /^[A-Z][A-Z0-9]*(?:[_-][A-Z0-9]+)+$/;
/** A raw chat id: bare, or "local_35258ff4-…" as this feed writes most of them. */
const UUID = /^(?:local_)?[0-9a-f]{8}-[0-9a-f-]{27}$/i;
/** "Opus 5.6 Low · " in front of a title: the meta says it, and it would push the real name off a narrow line. */
const TITLE_MODEL = new RegExp(`^(?:${FAMILY})\\s+\\d+(?:\\.\\d+)?(?:\\s+(?:low|med|medium|high|x-?high|max))?(?:\\s*[·:—–-]+\\s*|\\s+)(?=\\S+\\s+\\S)`, "i");
/** Words after "C109" that say what happened, not who speaks. */
const NOT_A_NAME = /^(?:Wave|Sprint|Full|Final|Turn|Shipped|Pushed|Live|Builder|Update|Status|Sync|Complete|Completed|Done|Started|Report|Half|Track|Coord|Coordinator|High|Low|Med|Medium|Max)$/;

/** True when the words are only a model's family ("Opus", "⚡ Neon"), which is no name. */
export const isBareFamily = (words: string) => BARE.test(plainLabel(words));
const plainLabel = (s: string) => s.replace(/^[^\p{L}\p{N}@#("'[]+/u, "").trim();

export function familyIcon(family: ModelKey): string {
  if (family === "opus" || family === "fable") return "👑";
  return family === "j" || family === "other" ? "" : MODEL_INFO[family].icon;
}

/** A code or id as words, the way `plainLines` reads one: C126_W1_NM_REPAIR is "C126 nm repair", fable-c131 "Fable C131". */
export function idWords(id: string): string {
  if (UUID.test(id)) return `Chat ${id.replace(/^local_/i, "").slice(0, 6)}`;
  const all = id.trim().split(/[_\-:\s]+/).filter(Boolean), kept = all.filter((w) => !/^W\d+[A-Z]?$/.test(w));
  const words = (kept.length ? kept : all).map((w) => (C_CODE.test(w) ? w.toUpperCase() : w.toLowerCase())).join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** What to show for a sender nothing else names: an id or code as words, a label somebody wrote ("🏷 ICONS3", "Astra A1") as it is. */
function idOrLabel(id: string): string {
  const s = id.trim();
  return UUID.test(s) || (!/\s/.test(s) && (/[_:-]/.test(s) || s === s.toLowerCase())) ? idWords(s) : s;
}

/** Looks a chat up by id or code, also from a label with its icon in front ("🏷 ICONS3"). Build it once per feed, not per message. */
export function chatFinder<T extends NamedChat>(chats: readonly (T | null | undefined)[]): (id?: string | null) => T | undefined {
  const by = new Map<string, T>();
  for (const c of chats) if (c?.id) by.set(c.id, c);
  for (const c of chats) {
    const code = c?.id ? c.code?.trim().toLowerCase() : "";
    if (c && code && !by.has(code)) by.set(code, c);
  }
  return (id) => (id ? by.get(id) ?? by.get(id.toLowerCase()) ?? by.get(plainLabel(id).toLowerCase()) : undefined);
}

/** The maker in front of a model's own name: "Gemini Helium" is Helium, "Gemini 4 Neon" Neon. */
const HOSTED = /^(?:Gemini|Codex|Claude|GPT)\b.*?\b(Neon|Opus|Fable|Astra|Sonnet|Haiku|Helium)\b/i;

/** "Opus 5.6" + "low" is "O5.6L": the rule of `shortModel` in panel/PanePolish.tsx, but a hosted model goes by its own name ("HeM"). */
export function shortRun(model = "", effort = ""): string {
  const m = model.trim(), e = effort.trim().toLowerCase();
  if (!m) return "";
  const word = HOSTED.exec(m)?.[1] ?? /[A-Za-z]+/.exec(m)?.[0] ?? "", n = /\d+(?:\.\d+)?/.exec(m)?.[0] ?? "";
  const letter = /^helium$/i.test(word) ? "He" : word.charAt(0).toUpperCase();
  return `${letter}${n}${e === "xhigh" ? "XH" : e === "max" ? "MAX" : e.charAt(0).toUpperCase()}` || m;
}

const withCode = (name: string, code = "") => (C_CODE.test(code) && !name.toUpperCase().includes(code.toUpperCase()) ? `${name} (${code.toUpperCase()})` : name);

/** A feed chat's own name: the one J typed, else its exact desktop title, else its code word / name; "" when it has none but an id or a family. */
export function chatName(chat: NamedChat | null | undefined): string {
  if (!chat) return "";
  const code = (chat.code ?? "").trim(), name = plainLabel(chat.name ?? "");
  if (code && chat.namedAt) return code;
  const desktop = exactDesktopTitle(chat);
  if (desktop) return desktop;
  const own = name && name !== chat.id && !UUID.test(name) && !isBareFamily(name) ? name : "";
  if (C_CODE.test(code)) return own ? withCode(own, code) : code.toUpperCase();
  if (code && !isBareFamily(code)) return LANE_CODE.test(code) ? idWords(code) : code;
  return own;
}

/** What a private screen calls a chat: the name J typed, else its code word, else its model. Never its desktop title, never an id. */
export function privateName(who: { id: string; code?: string | null; model?: string | null }, chat?: NamedChat | null, profile?: ChatProfile | null): string {
  const typed = chat?.namedAt ? chatName(chat) : "";
  const code = [who.code, chat?.code].map((c) => c?.trim() ?? "").find((c) => c && c !== who.id && !isRawChatId(c));
  return typed || code || MODEL_INFO[modelKeyOf({ fromId: who.id, model: who.model || chat?.model }, profile)].name;
}

/** The chat a message goes to, as the recipient list names it (`profiles` as drawn, so already private when the screen is); words, never a raw id. */
export function recipientName(profiles: readonly { id: string; name?: string; desktopTitle?: string; code?: string }[], id: string): string {
  if (id === "all") return "all coordinators";
  const p = profiles.find((x) => x.id === id);
  const said = [p?.desktopTitle, p?.name, p?.code].map((w) => w?.trim() ?? "");
  return said.find((w) => w && !isRawChatId(w) && (w !== id || CODE_WORD.test(w))) ?? "this chat";
}

/** Who asks a question or a picture round: its chat when the feed knows it, else only the words it came with. */
export type Asker = { who: string; chat?: NamedChat | null };
const CODE_WORD = /^[A-Z][A-Z0-9]+(?:[_-][A-Z0-9]+)*$/;

/** The code in an asker's words ("HEARTH", "Neon Torch (C130)"); "" for a plain title, a family word or an id. */
function codeIn(words: string): string {
  const own = plainLabel(words);
  if (isRawChatId(own)) return "";
  return CODE_WORD.test(own) && !isBareFamily(own) ? own : /\bC\d{2,3}\b/.exec(own)?.[0] ?? "";
}

/** The asker's name as it is drawn. A private screen (`priv`) never gets the words it came with: they can be a chat's title. */
export function askerName({ who, chat }: Asker, priv = false): string {
  if (!priv) return who;
  return chat ? privateName({ id: chat.id }, chat) : codeIn(who) || privateName({ id: who });
}

/** The asker with its icon. `open` is what the place shows when the screen is not private. */
export function askerLabel(s: Asker, priv: boolean, open: string): string {
  if (!priv) return open;
  return withSingleEmoji(s.chat?.emoji || familyIcon(modelKeyOf({ fromId: s.chat?.id ?? s.who, model: s.chat?.model })), askerName(s, true));
}

/**
 * The group chat's profiles as they are drawn: the Helper writes the desktop title over a profile's name, so a chat J named
 * himself gets his name back, and a private screen (`priv`) gets its code word, else its model. Nothing to change: the same list.
 */
export function shownProfiles<P extends { id: string; name?: string; desktopTitle?: string }>(
  profiles: P[], find: (id?: string | null) => NamedChat | undefined, priv = false,
): P[] {
  let changed = false;
  const out = profiles.map((p): P => {
    const chat = find(p.id), typed = chat?.namedAt ? chatName(chat) : "";
    if (!typed && !priv) return p;
    changed = true;
    const { code, model } = p as { code?: string; model?: string };
    return { ...p, desktopTitle: undefined, name: priv ? privateName({ id: p.id, code, model }, chat, p) : typed };
  });
  return changed ? out : profiles;
}

function familyOf(fromId: string, model: string | undefined, profile?: ChatProfile | null): ModelKey {
  /* "Sonnet 5.6 (on Opus Low)" is Sonnet's run. */
  const ran = model?.replace(/\s*\(on\b[^)]*\)/i, "");
  if (ran && /\b(?:sonnet|haiku)\b/i.test(ran)) return "other";
  return modelKeyOf({ fromId: fromId.startsWith("neon:") ? fromId : fromId.replace(/_/g, " "), model: ran }, profile);
}

/** Who a shared seat's message says is speaking: "Neon Pulse (C126) …", "C130 Neon Torch online…", "@J & C122 Lynx — C125 Onyx …". */
function speakerIn(text: string, family: ModelKey): string {
  const word = MODEL_INFO[family].name;
  let t = text.slice(0, 260).trim();
  if (t.startsWith("@")) t = t.replace(/^@[^\n—]*?—\s+/, "").replace(/^@[^\n:—]*:\s+/, "");
  t = plainLabel(t).replace(/^[A-Z][A-Z -]+ from (?=C\d)/, "");
  const nick = "([A-Z][a-z]+)", code = "(C\\d{2,3})\\b";
  const say = (who: string | undefined, c: string) => (who && !NOT_A_NAME.test(who) && !BARE.test(who) ? `${word} ${who} (${c})` : `${word} ${c}`);
  let m = new RegExp(`^${word}\\s+${nick}\\s*\\(${code}`).exec(t);
  if (m) return say(m[1], m[2]!);
  m = new RegExp(`^${word}\\s+\\(?${code}`).exec(t);
  if (m) return `${word} ${m[1]}`;
  m = new RegExp(`^${code}\\s*\\(?${word}(?:\\s+${nick})?`).exec(t);
  if (m) return say(m[2], m[1]!);
  m = new RegExp(`^${code}(?:\\s+${nick})?`).exec(t);
  /* "C129 Opus …" said by Neon is about somebody else. */
  if (m && !(m[2] && BARE.test(m[2]))) return say(m[2], m[1]!);
  m = new RegExp(`^${word}\\s+${nick}\\b(?=\\s*(?:[:(,]|->|→|online|here|is\\b))`).exec(t);
  return m && !NOT_A_NAME.test(m[1]!) && !BARE.test(m[1]!) ? `${word} ${m[1]}` : "";
}

const ownMark = (label: string) => /^\p{Extended_Pictographic}[^\p{L}\p{N}\s]*(?=\s)/u.exec(label)?.[0] ?? "";

export function senderName(input: SenderInput): SenderName {
  const id = (input.fromId || input.from || "").trim(), { profile, chat } = input;
  if (/^(?:j|you)$/i.test(id)) return { icon: "", name: "You", meta: "", family: "j" };
  const family = familyOf(id, input.model || chat?.model, profile), icon = familyIcon(family);
  const out = (name: string, meta = ""): SenderName => ({ icon, name, meta, family });
  /* A name J typed himself wins over the message's title, its task code and the profile: one chat, one name on every message. */
  if (chat?.namedAt && chatName(chat)) return { ...out(chatName(chat), shortRun(input.model, input.effort)), icon: ownMark(id) || icon };
  const desktop = exactDesktopTitle(profile) || exactDesktopTitle(chat);
  if (desktop) return { icon: hasLeadingIcon(desktop) ? "" : icon, name: desktop, meta: shortRun(input.model, input.effort), family };
  const ownProfile = profile?.name && !isBareFamily(profile.name) && profile.name !== id ? withCode(plainLabel(profile.name), profile.code) : "";

  const title = typeof input.title === "string" ? input.title.trim() : "", task = (input.task ?? "").trim();
  /* Neon's shared seat files its updates under a code (C123_WAVE4_SHIPPED) while the words say who speaks. */
  const speaker = !title && task && /^neon$/i.test(id) ? speakerIn(input.text ?? "", "neon") : "";
  if (speaker && !ownProfile) return out(speaker, shortRun(input.model, input.effort));
  /* A coordinator with a name of its own may post about a lane's code; that does not make it the lane. */
  if (title || (LANE_CODE.test(task) && !ownProfile && !id.startsWith("neon:"))) {
    const name = title ? title.replace(TITLE_MODEL, "") : idWords(task);
    const coord = /^C\d{2,3}(?=[_-]|$)/.exec(task)?.[0] ?? "";
    return out(name, [name.includes(coord) ? "" : coord, shortRun(input.model, input.effort)].filter(Boolean).join(" · "));
  }
  if (id.startsWith("neon:")) return { icon: familyIcon("astra"), name: idWords(id.slice(5)) || "Astra", meta: "", family: "astra" };
  if (ownProfile) return out(ownProfile);
  if (/^(?:neon|opus|fable|astra)$/i.test(id)) {
    const key = id.toLowerCase() as ModelKey;
    return out(speakerIn(input.text ?? "", key) || chatName(chat) || MODEL_INFO[key].name);
  }
  /* A label that carries its chat's own icon ("🏷 ICONS3") keeps it: a crown on every Opus chat would tell them apart no better. */
  const mark = ownMark(id);
  return { ...out(chatName(chat) || idOrLabel(mark ? plainLabel(id) : id) || "Agent"), icon: mark || icon };
}

/** Who sent a group message, for the group chat's bubbles and cards. A private screen never shows the title it came with. */
export const messageSender = (m: ChatMessage, profile?: ChatProfile | null, chat?: NamedChat | null, priv = false): SenderName =>
  senderName({ ...m, title: priv ? undefined : m.title, profile,
    chat: priv && chat ? { id: chat.id, code: chat.code, model: chat.model, namedAt: chat.namedAt } : chat });

/** The icon in front of a bubble's name: its profile's, unless this PC could only draw a dot for it; then the first of `others` it can draw. */
export function bubbleIcon(own: string | undefined, ...others: (string | undefined)[]): string {
  const all = [own, ...others].filter((x): x is string => !!x);
  /* `shown` gives a dot for an icon that is too new and has no older one to stand in. */
  return drawable(all.find((x) => drawable(x) === x || drawable(x) !== NO_ICON) ?? all[0] ?? "");
}
const NO_ICON = "🔹";

/** "⚡ Neon C99 · Shipped in …": the speaker a reply names in front of its words, and the words after it. */
export function replySpeaker(words = ""): { speaker: string; rest: string } {
  const m = /^[✦⚡]?\s*((?:Neon|Astra)(?:\s+[^·\n]{1,30}?)?)\s+·\s+/iu.exec(words);
  return m ? { speaker: m[1]!, rest: words.slice(m[0].length) } : { speaker: "", rest: words };
}

/**
 * Who answered one of J's notes. A speaker named in the words comes first: the reply's `label` is then the lane the work
 * went to ("GROUPCHATV2"), not who speaks. A bare "Neon ·" goes by its chat's name; the family word is the last resort.
 */
export function replySender(label: string | undefined, words: string | undefined, find: (id?: string | null) => NamedChat | undefined): SenderName {
  const { speaker } = replySpeaker(words), id = label || speaker || "Coordinator";
  if (speaker && !isBareFamily(speaker)) {
    const chat = find(/\bC\d{2,3}\b/i.exec(speaker)?.[0]);
    return senderName({ fromId: speaker, chat: chat?.namedAt && !C_CODE.test(chatName(chat)) ? chat : undefined });
  }
  const said = senderName({ fromId: id, chat: find(id), model: speaker || undefined });
  return isBareFamily(said.name) && said.family !== "other" && said.family !== "j" ? { ...said, name: MODEL_INFO[said.family].name } : said;
}

/** An icon and a chat's real label; the family word only when there is no label of its own. */
export function labelWithIcon(id?: string | null, label?: string | null, model?: string | null): string {
  const safeId = String(id ?? "").trim(), said = String(label ?? "").trim(), own = plainLabel(said);
  const real = own && said !== safeId && !UUID.test(own) && !isBareFamily(own) ? said : "";
  if (safeId.startsWith("neon:")) return `✦ Astra · ${real || safeId.slice(5)}`;
  if (real && hasLeadingIcon(real)) return real;
  const family = (model ? modelKeyOfWords(model) : null) ?? modelKeyOfWords(`${safeId} ${said}`.replace(/_/g, " ")) ?? "other", icon = familyIcon(family);
  if (family === "other") return real || (UUID.test(own) ? idWords(own) : said) || (safeId ? idWords(safeId) : "Agent");
  const name = real ? own : /(?:^|[-_])c\d{2,3}(?:$|[-_])/i.test(safeId) && !C_CODE.test(safeId) ? idWords(safeId) : MODEL_INFO[family].name;
  return `${icon} ${name}`;
}
