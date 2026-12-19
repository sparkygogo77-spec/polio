/**
 * 🎯 PANELPICKS (CARDLINE part 5, J's Mark up 29 Nov): the option of an open question or round that is on screen now,
 * so Tweak and a line typed to the chat carry it (and the question) as context. Set by the swap view; null when none.
 */
import { create } from "zustand";

export type Shown = { id: string; key: string; label: string } | null;
export const useShownOption = create<{ shown: Shown }>(() => ({ shown: null }));
export const setShownOption = (shown: Shown) => useShownOption.setState({ shown });

/** The context line a typed prompt carries: the question, and the option on screen when it belongs to that question. */
export function questionContext(about: { id: string; title: string }, shown: Shown): string {
  const opt = shown && shown.id === about.id ? `, looking at ${shown.key.toUpperCase()} (${shown.label})` : "";
  return `about "${about.title}" (${about.id})${opt}`;
}

/**
 * 📋 QHUB2 (J, 29 Nov: "when questions come up i want them routed here into the chat with my main coordinator"): the
 * option the coordinator chat's question card asked the board to show. The swap view follows it (and starts on it);
 * `n` changes on every press, so pressing the same letter again still lands.
 */
export type Want = { id: string; key: string; n: number } | null;
export const useWantOption = create<{ want: Want }>(() => ({ want: null }));
export const wantOption = (id: string, key: string) => useWantOption.setState((s) => ({ want: { id, key, n: (s.want?.n ?? 0) + 1 } }));

/**
 * 💬 QHUB4 (J, 29 Nov ~06:15: "questions still small?"): the option a question opens big on, filling the board with no
 * press first: the chat's pick, else the first. Null when it opens as it always did (a round's grid, or no pictures).
 */
export function bigOnOpen(kind: string, options: { key: string; picture?: string; pick?: boolean }[]): string | null {
  if (kind !== "question" || !options.some((o) => !!o.picture)) return null;
  return (options.find((o) => o.pick) ?? options[0])?.key ?? null;
}

/** 💬 QHUB4 Part 2 (J, 29 Nov: "make it multi selectable"): a press adds an option to J's picks, or takes it off again. */
export const togglePick = (picks: string[], key: string): string[] => (picks.includes(key) ? picks.filter((k) => k !== key) : [...picks, key]);
/** The answer every pick makes, in the options' order ("a, c"); one pick is a plain answer ("b"). */
export const picksAnswer = (picks: string[], keys: string[]): string => keys.filter((k) => picks.includes(k)).join(", ");
/** J's picks on the question open now, shared by the board's big view and the chat card (one question at a time). */
export const usePicks = create<{ id: string; keys: string[] }>(() => ({ id: "", keys: [] }));
export const flipPick = (id: string, key: string) => usePicks.setState((s) => ({ id, keys: togglePick(s.id === id ? s.keys : [], key) }));
export const clearPicks = () => usePicks.setState({ id: "", keys: [] });

/**
 * 💬 QHUB4 Part 3 (J, 29 Nov ~06:55: "it should stay in the chat when it was last asked by a chat in the coordinator chat
 * section"): where a question's card sits: the coordinator's own (or no chat's) in its typing box, a lane's at the
 * bottom of that lane's pane.
 */
export const questionHome = (askedBy: string | undefined, coordId: string | undefined): "box" | "pane" => (!askedBy || askedBy === coordId ? "box" : "pane");
/** A Helper older than Skip's field refuses it with this; Skip then still tells the coordinator through a press. */
export const oldHelperSkip = (says: string) => /\{id, answer\}, both words/.test(says);

/**
 * 💬 QHUB4 (J, 29 Nov 06:54: "i prefer the consoleview with the pause and slider"): a round option's model take, read
 * through the Helper's Lanterns project (Documents/LanternLive); null when it has none or the file is elsewhere.
 */
export function modelTake(o: { glb?: string; model?: string }, origin: string): { name: string; url: string } | null {
  const f = (o.glb ?? "").replace(/\\/g, "/").trim();
  if (!f || !/\.(glb|gltf)$/i.test(f)) return null;
  const at = f.toLowerCase().indexOf("/documents/lanternlive/");
  let path = "";
  if (at >= 0) {
    path = f.slice(at + "/documents/lanternlive/".length);
  } else if (!/^(?:[a-z]:|\/|https?:)/i.test(f) && !f.includes("..")) {
    path = f.replace(/^\/+/, "");
  } else {
    return null;
  }
  if (!path) return null;
  const name = o.model || path.split("/").pop()!.replace(/\.(glb|gltf)$/i, "");
  return { name, url: `${origin}/projects/model?project=lanterns&path=${encodeURIComponent(path)}` };
}

/**
 * 💬 QHUB5 (J, 29 Nov: "on hover displays the options in the workspace with a console above or below explaining the
 * exactly what the coordinator wants to know from me"): the console strip's lines, in plain words: who asks and what,
 * the question's What / Why / How, and the option under the pointer with what it gives.
 */
export type AskWords = { who: string; question: string; what?: string; why?: string; how?: string };
export type AskOption = { key: string; label: string; desc?: string; model?: boolean } | null;
export function askLines(a: AskWords, o: AskOption, multi: boolean | null): string[] {
  const q = a.question.trim();
  const out = [`${a.who.trim() || "A chat"} wants to know: ${q}`];
  for (const [k, v] of [["What", a.what], ["Why", a.why], ["How", a.how]] as const) {
    const w = (v ?? "").trim();
    if (w && w !== q) out.push(`${k}: ${w}`);
  }
  if (o) {
    const name = o.label && o.label !== o.key ? ` · ${o.label}` : "";
    const gives = (o.desc ?? "").trim();
    out.push(`${o.key.toUpperCase()}${name}${gives ? ` gives: ${gives}` : ""}${o.model ? " (a model take: ▶ Model view opens it)" : ""}`);
  } else out.push("Point at an option to see it here.");
  if (multi !== null) out.push(multi ? "Pick as many as you like; Choose sends them all." : "Choose sends the one in view.");
  return out;
}

/**
 * 💬 QHUB5 Part 2 (J, 29 Nov: "i just want them in one place at the bottom of the most recent message of the coordinator
 * right below its text"): every open question for that one card: the picture ones as they are (slides), then each
 * word-only question once, as a question slide of its own (it opens no big view; the card answers it).
 */
type Asked = { id: string; question: string; about: string };
type Chatty = { name: string };
export function withWordQuestions<S extends { id: string }, D extends Asked, C extends Chatty>(slides: S[], questions: D[], chatOf: (d: D) => C | undefined): (S | { kind: "question"; id: string; title: string; who: string; chat?: C; d: D })[] {
  const seen = new Set(slides.map((s) => s.id));
  const out: (S | { kind: "question"; id: string; title: string; who: string; chat?: C; d: D })[] = [...slides];
  for (const d of questions) {
    if (seen.has(d.id)) continue;
    seen.add(d.id);
    const chat = chatOf(d);
    out.push({ kind: "question", id: d.id, title: d.question, who: chat?.name ?? d.about, ...(chat ? { chat } : {}), d });
  }
  return out;
}
