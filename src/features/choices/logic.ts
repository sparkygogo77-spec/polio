/**
 * The choices lab's rules, with no imports, so `tests/fruitpick.mjs` runs
 * them in node as they are: the example options (fruits), the answer's
 * words, the duel ladder, the blend and the board.
 */
export interface Fruit {
  id: string;
  name: string;
  /** Hue of the fruit's own colour: the edge of its card when kept. */
  hue: number;
  /** What it gives, in one line. */
  gives: string;
  /** What it costs. */
  mins: number;
  risk: "low" | "some" | "high";
  /** The small print, read only when one is looked at closely. */
  note: string;
}

export const FRUITS: Fruit[] = [
  { id: "apple", name: "Apple", hue: 25, gives: "Crisp and plain: the safe one everybody knows.", mins: 10, risk: "low", note: "Keeps for weeks. Nothing new to learn." },
  { id: "banana", name: "Banana", hue: 98, gives: "Fast energy, no tools: peel and go.", mins: 5, risk: "low", note: "Bruises if it waits; best used today." },
  { id: "cherry", name: "Cherry", hue: 5, gives: "Small and bright: a lot of look for its size.", mins: 25, risk: "some", note: "Comes in pairs. Mind the stone." },
  { id: "grape", name: "Grape", hue: 305, gives: "A whole bunch at once: many small ones.", mins: 30, risk: "some", note: "Easy to share out, slow to finish." },
  { id: "mango", name: "Mango", hue: 62, gives: "The boldest taste here: rich and loud.", mins: 45, risk: "high", note: "Messy to cut. Worth it when it lands." },
  { id: "pear", name: "Pear", hue: 132, gives: "Soft and mellow: quiet, goes with anything.", mins: 15, risk: "low", note: "Ripe for one day only: timing matters." },
];

export const fruit = (id: string): Fruit => FRUITS.find((f) => f.id === id) ?? FRUITS[0]!;

export const costLine = (f: Fruit): string => `about ${f.mins} min · ${f.risk} risk`;

/** In or out, keeping the order they were picked in. */
export function toggle(picks: string[], id: string): string[] {
  return picks.includes(id) ? picks.filter((p) => p !== id) : [...picks, id];
}

/** "Apple", "Apple and Mango", "Apple, Mango and Pear". */
export function names(ids: string[]): string {
  const n = ids.map((id) => fruit(id).name);
  if (n.length < 2) return n[0] ?? "";
  return `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`;
}

/* ── Duel: two at a time ───────────────────────────────────────────────
 * Each new fruit is placed in the ladder by halving: it meets the middle
 * one, then the middle of the half it fell in. Six fruits take 8 to 11
 * presses and end as a full order, best first. */
export interface Duel { ranked: string[]; rest: string[]; lo: number; hi: number }

export function duelStart(ids: string[]): Duel {
  return { ranked: ids.slice(0, 1), rest: ids.slice(1), lo: 0, hi: 1 };
}

/** The two on show: the newcomer, and the one on the ladder it meets. */
export function duelPair(d: Duel): [string, string] | null {
  return d.rest.length ? [d.rest[0]!, d.ranked[(d.lo + d.hi) >> 1]!] : null;
}

export function duelPress(d: Duel, winner: string): Duel {
  const pair = duelPair(d);
  if (!pair || !pair.includes(winner)) return d;
  const cand = pair[0], mid = (d.lo + d.hi) >> 1;
  const lo = winner === cand ? d.lo : mid + 1, hi = winner === cand ? mid : d.hi;
  if (lo < hi) return { ...d, lo, hi };
  const ranked = [...d.ranked.slice(0, lo), cand, ...d.ranked.slice(lo)];
  return { ranked, rest: d.rest.slice(1), lo: 0, hi: ranked.length };
}

export function duelText(ranked: string[], keep: number): string {
  const ord = ["1st", "2nd", "3rd", "4th", "5th", "6th"];
  return ranked.slice(0, keep).map((id, i) => `${ord[i]} ${fruit(id).name}`).join(", ");
}

/* ── Blend: two, by how much ───────────────────────────────────────────── */
export function blend(a: string, b: string | undefined, share: number): { text: string; mins: number } {
  const A = fruit(a), t = Math.max(0, Math.min(100, Math.round(share)));
  if (!b || b === a || t === 0) return { text: `${A.name} as it is`, mins: A.mins };
  const B = fruit(b);
  if (t === 100) return { text: `${B.name} as it is`, mins: B.mins };
  return { text: `${100 - t}% ${A.name} with ${t}% ${B.name}`, mins: Math.round((A.mins * (100 - t) + B.mins * t) / 100) + 5 };
}

/* ── Board: Keep / Maybe / No ──────────────────────────────────────────── */
export type Column = "new" | "keep" | "maybe" | "no";
export const COLUMNS: Column[] = ["new", "keep", "maybe", "no"];

/** A press on a card moves it one column on, and round again. */
export function nextColumn(c: Column): Column {
  return COLUMNS[(COLUMNS.indexOf(c) + 1) % COLUMNS.length] ?? "new";
}

export function boardText(keep: string[], maybe: string[]): string {
  const k = keep.length ? `Keep ${names(keep)}` : "";
  const m = maybe.length ? `maybe ${names(maybe)}` : "";
  return [k, m].filter(Boolean).join("; ");
}

/** The nine ways, in tab order. `how` is the four things every way must show. */
export interface Way { id: string; n: number; name: string; idea: string; how: [string, string, string, string] }
export const WAYS: Way[] = [
  { id: "compare", n: 1, name: "Side by side", idea: "Every option is a column, every fact a row: read across to compare.", how: ["All six as columns", "Hover a column: it lights, the rest dim", "Press a column's head to keep it", "Press again to drop it"] },
  { id: "fan", n: 2, name: "Hand of cards", idea: "The options are a hand of cards: lift one to read it, push it up to keep it.", how: ["The whole hand, fanned", "Hover or arrow keys lift one card", "Press: the card rises out of the hand", "Press again: it drops back"] },
  { id: "focus", n: 3, name: "Big focus", idea: "One option big, the rest as small tiles beside it.", how: ["Tiles on the right", "Hover a tile: it fills the stage", "Keep is one big press on the stage", "Ticked tiles untick with a press"] },
  { id: "swipe", n: 4, name: "Swipe", idea: "One at a time: drag right to keep, left to pass. No list to read.", how: ["The pile shows how many are left", "The top card is the close look", "Drag right (or →) to keep", "Press a kept or passed one to see it again"] },
  { id: "duel", n: 5, name: "Two at a time", idea: "Never six things at once: only which of these two. The order builds itself.", how: ["The ladder on the right fills in", "Two big cards, nothing else", "Keep the top 1, 2 or 3 of the ladder", "Undo steps back one press"] },
  { id: "blend", n: 6, name: "Blend two", idea: "When the answer is a bit of both: pick two and slide between them.", how: ["Two rows of all six", "The mix in the middle changes as you slide", "A base and one to mix in", "Slide back, or press another fruit"] },
  { id: "board", n: 7, name: "Sorting board", idea: "Drag each option into Keep, Maybe or No: the board is the answer.", how: ["Everything starts in To sort", "Hover a card for its small print", "Drag to Keep (or press to move it on)", "Drag it anywhere else"] },
  { id: "shelf", n: 8, name: "Shelf", idea: "The options stand on a shelf in space; take what you want into the basket.", how: ["Six on two shelves", "Hover: the fruit comes forward, its plate opens", "Press: it drops into the basket", "Press it in the basket: back on the shelf"] },
  { id: "chat", n: 9, name: "In the chat", idea: "No panel at all: the options sit in the question's own line, the answer on your typing line.", how: ["A strip inside the message", "Hover a chip: its card", "Press chips, or keys 1 to 6", "Press again; Enter sends"] },
];

/* ── Question looks: the whole questions list, not one picker ──────────── */
export interface Question { id: string; chat: string; hue: number; text: string; opts: { key: string; id: string }[]; mine?: string }
const opts = (prefix: string, ids: string[]) => ids.map((id, i) => ({ key: prefix ? `${prefix}${i + 1}` : "ABCD"[i] ?? `${i + 1}`, id }));
export const QUESTIONS: Question[] = [
  { id: "home", chat: "FRUITBOWL", hue: 150, text: "Which fruit goes on the home page?", opts: opts("", ["apple", "banana", "cherry", "mango"]) },
  { id: "picnic", chat: "PICNIC", hue: 60, text: "Round 2: which fruits go in the picnic basket? Six real choices; G5 is mine.", opts: opts("G", ["apple", "banana", "cherry", "grape", "mango", "pear"]), mine: "mango" },
  { id: "cut", chat: "FRUITBOWL", hue: 150, text: "Soft or bold for the pudding?", opts: opts("L", ["pear", "mango"]) },
];

/** What the chat is told: "A Apple and D Mango". */
export function replyText(q: Question, picks: string[]): string {
  const parts = q.opts.filter((o) => picks.includes(o.id)).map((o) => `${o.key} ${fruit(o.id).name}`);
  if (parts.length < 2) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

export const LOOKS: Way[] = [
  { id: "q-cards", n: 10, name: "Question cards", idea: "Each question is a folded card: open one and its options are pictures you press; one Choose, on the card.", how: ["Every question is one folded line", "Open a card: options as picture tiles, hover for the facts", "Press tiles, then Choose", "An answered card keeps an Undo"] },
  { id: "q-one", n: 11, name: "One question at a time", idea: "The panel holds one question, big; the others wait as numbered steps along the top.", how: ["Steps along the top, coloured by state", "Each option is a full row: picture, gives, costs", "Tick rows, then the one big button", "Press a step to go back and change it"] },
  { id: "q-lines", n: 12, name: "Questions as chat lines", idea: "Questions read like messages with the options inside them; your one typing line answers whichever is lit.", how: ["All questions as short messages", "Hover a chip for its card", "Keys 1 to 6 or press chips; Enter sends", "↑ ↓ moves between questions; Undo on a sent one"] },
];
