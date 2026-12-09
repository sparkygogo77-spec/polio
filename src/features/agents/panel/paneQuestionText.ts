/**
 * ❓ PANEQ2 (J, 8 Dec 2026): the words a pane's question box shows, with no imports so a Node test reads it directly.
 *
 *   ageWords        each question's age, short ("now", "4m", "2h", "3d"). J 20:30: "i should be able to see the age of
 *                   the question".
 *   bareQuestion    the question without its chat's icon and code word in front (J 02:33: "it doesnt need the initial
 *                   part where it mentions its chat name and icon which is already obvious").
 *   picturesNamed   the pictures a question's words name (J 02:28: "i kinda want to see pictures that its mentioning"),
 *                   and its words with those names taken out, so the pictures sit inline at the right instead.
 *   Q_LOOKS         the round of six box looks, from close to today's to bold (J 17:44 / 20:38 "give me iterations of
 *                   the format", "from close to bold"); pink kept, less blue (J 02:28: "i like the pink color, theres too
 *                   much blue in my panes").
 */

/** "now" under a minute, then minutes, hours, days. */
export function ageWords(at: number, now: number): string {
  if (!Number.isFinite(at) || at <= 0) return "";
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 60) return "now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

/** The question's words without a leading icon(s) and the chat's code word ("❓ PANEQ: is this…" → "is this…"). */
/** 🧩 CPANELQ (J, 9 Dec: "the choices are poorly explained"; the boxes read "A A · Right"): an option's label without
    its own letter repeated in front ("A · Right" or "A - Right" under the key A reads "Right"). */
export function optionLabel(key: string, label: string): string {
  const k = (key ?? "").trim();
  const t = (label ?? "").trim();
  if (!k) return t;
  const m = new RegExp(`^\\(?${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)?\\s*[·:.\\-–—)]\\s*`, "i").exec(t);
  return m && t.length > m[0].length ? t.slice(m[0].length) : t;
}

export function bareQuestion(title: string, code = ""): string {
  let t = (title ?? "").trim();
  /* icons first (emoji, their joiners and variation marks, symbols) */
  t = t.replace(/^(?:[\p{Extended_Pictographic}\p{So}‍️]+\s*)+/u, "");
  const m = /^([A-Za-z][A-Za-z0-9_-]{1,23})\s*[:·—–]\s+/.exec(t);
  if (m) {
    const w = m[1]!;
    const isCode = (code && w.toLowerCase() === code.toLowerCase()) || (w.length >= 3 && w === w.toUpperCase() && /[A-Z]/.test(w));
    if (isCode) t = t.slice(m[0].length);
  }
  if (!t) return (title ?? "").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const PIC = /(?:^|[\s(["'`])((?:[\w.-]+\/)*[\w.-]+\.(?:png|jpe?g|webp|gif|svg))(?=$|[\s)\]"'`,.;:!?])/gi;

/** The picture files a question's words name, in order, once each; and the words with them taken out. */
export function picturesNamed(text: string): { pictures: string[]; words: string } {
  const pictures: string[] = [];
  const src = text ?? "";
  for (const m of src.matchAll(PIC)) { const p = m[1]!; if (!pictures.includes(p)) pictures.push(p); }
  const words = pictures.length
    ? pictures.reduce((w, p) => w.split(p).join(""), src).replace(/\(\s*\)|\[\s*\]|`\s*`/g, "").replace(/\s{2,}/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim()
    : src;
  return { pictures, words };
}

/** One box look: everything the box, its lines and its terminal line take from it. */
export type QLook = { id: string; name: string; why: string; box: string; edge: string; edgeHot: string; radius: number; pad: string; option: string; picked: string; pickedBg: string; term: string; termEdge: string; caret: string; age: string; words: string; weight: number };

const PINK = "#ff6fd8", PINK_SOFT = "rgba(255,111,216,.16)";
/** Close (1) to bold (6). The first is today's box, its blue gone and the box folded into the status lines. */
export const Q_LOOKS: QLook[] = [
  { id: "q1", name: "Close", why: "Today's box, no own frame: a pink rule on its left joins it to the status lines.", box: "transparent", edge: "transparent", edgeHot: "rgba(255,111,216,.45)", radius: 6, pad: "2px 0 2px 9px", option: "#e9e2f5", picked: "#3dffae", pickedBg: "rgba(61,255,174,.14)", term: "rgba(0,0,0,.42)", termEdge: "rgba(255,255,255,.18)", caret: PINK, age: "#c9b8dc", words: "#fff", weight: 700 },
  { id: "q2", name: "Ink", why: "A dark ink well under the lines, thin pink left rule, plain white words.", box: "rgba(6,3,10,.5)", edge: "transparent", edgeHot: "rgba(255,111,216,.5)", radius: 6, pad: "5px 7px 5px 9px", option: "#efe9f8", picked: "#3dffae", pickedBg: "rgba(61,255,174,.14)", term: "rgba(0,0,0,.6)", termEdge: "rgba(255,111,216,.35)", caret: PINK, age: "#d7c5e8", words: "#fff", weight: 700 },
  { id: "q3", name: "Pink line", why: "The terminal line glows pink; the options are a plain list with pink ticks.", box: "transparent", edge: "transparent", edgeHot: "rgba(255,111,216,.6)", radius: 6, pad: "2px 0 2px 9px", option: "#f2ecfa", picked: PINK, pickedBg: PINK_SOFT, term: "rgba(30,6,24,.7)", termEdge: PINK, caret: PINK, age: "#ffb8ec", words: "#fff", weight: 800 },
  { id: "q4", name: "Card", why: "A soft violet card, rounded, pink when you point at it.", box: "rgba(40,16,48,.55)", edge: "rgba(255,255,255,.12)", edgeHot: PINK, radius: 10, pad: "7px 8px", option: "#f4eefb", picked: "#3dffae", pickedBg: "rgba(61,255,174,.16)", term: "rgba(0,0,0,.55)", termEdge: "rgba(255,255,255,.22)", caret: PINK, age: "#e0c9f0", words: "#fff", weight: 800 },
  { id: "q5", name: "Neon", why: "Black glass, pink neon edge and glow, big option letters.", box: "rgba(0,0,0,.62)", edge: "rgba(255,111,216,.55)", edgeHot: PINK, radius: 9, pad: "8px 9px", option: "#fff", picked: PINK, pickedBg: "rgba(255,111,216,.2)", term: "rgba(0,0,0,.75)", termEdge: PINK, caret: PINK, age: "#ffc4f0", words: "#fff", weight: 900 },
  { id: "q6", name: "Bold", why: "A full pink slab with black words: the question shouts from the pane.", box: "linear-gradient(135deg,#ff6fd8,#c24bff)", edge: "#fff", edgeHot: "#fff", radius: 12, pad: "9px 10px", option: "#1a0418", picked: "#0b0310", pickedBg: "rgba(255,255,255,.55)", term: "rgba(20,0,18,.8)", termEdge: "#fff", caret: "#fff", age: "#2a0626", words: "#140310", weight: 900 },
];
export const lookOf = (id: string | null | undefined): QLook => Q_LOOKS.find((l) => l.id === id) ?? Q_LOOKS[0]!;
