/**
 * 🔤 PANELFONT (J, 10 Dec 19:46: "use variations and create or find new font variations of the ones i chose here …
 * try and match the name of the font to the icon … i need better fonts these are too similar and close in style for
 * this amount, i picked the ones i liked and sized and colored them appropriately, make them the default and new
 * iterations of the fonts").
 *
 * The four faces J put on chat names (read off his picture: GODZILLA3, NIGHTBEASTS, FEEL, WASP) each lead a family of
 * look-alikes, and two new families sit beside them. The families are far apart from each other on purpose, so a
 * scroll through the reel moves between clearly different faces. A chat whose name has no look of J's own wears one
 * of these by its icon (a beast a poster face, a bug the script, a tool the tech face, a game the pixel face).
 *
 * Import-free, so node runs it straight in tests/panelfont.mjs.
 */
export type PickKind = "sans" | "serif" | "display" | "hand" | "mono";
export type FontFamilyGroup = { id: string; label: string; from: string; kind: PickKind; names: string[] };

export const PICK_GROUPS: FontFamilyGroup[] = [
  { id: "tech", label: "Blocky tech", from: "J's GODZILLA3", kind: "display", names: ["Goldman", "Audiowide", "Russo One", "Black Ops One", "Michroma", "Orbitron", "Saira Stencil One"] },
  { id: "poster", label: "Poster heavy", from: "J's NIGHTBEASTS", kind: "display", names: ["Changa One", "Lilita One", "Luckiest Guy", "Titan One", "Bungee", "Passion One", "Bangers"] },
  { id: "wide", label: "Wide chunky", from: "J's FEEL", kind: "display", names: ["Bowlby One", "Dela Gothic One", "Rammetto One", "Chango", "Rubik Mono One", "Sigmar One", "Bowlby One SC"] },
  { id: "script", label: "Script", from: "J's WASP", kind: "hand", names: ["Sacramento", "Satisfy", "Kaushan Script", "Yellowtail", "Pacifico", "Marck Script", "Rock Salt"] },
  { id: "beast", label: "Creature", from: "new", kind: "display", names: ["Creepster", "Nosifer", "Metal Mania", "Pirata One", "UnifrakturMaguntia"] },
  { id: "pixel", label: "Pixel", from: "new", kind: "display", names: ["Press Start 2P", "Silkscreen", "VT323", "Monoton", "Bungee Shade"] },
];

/** J's own four, as he sized them: names stand at 18 px. */
export const J_PICKS = ["Goldman", "Changa One", "Bowlby One", "Sacramento"] as const;
export const NAME_SIZE = 18;

/** Every face of the reel, family after family (J's pick first in each). */
export const REEL: { name: string; kind: PickKind; group: string }[] = PICK_GROUPS.flatMap((g) => g.names.map((name) => ({ name, kind: g.kind, group: g.id })));

const BACK: Record<PickKind, string> = {
  sans: "ui-sans-serif, system-ui, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  display: "Impact, 'Arial Black', ui-sans-serif, sans-serif",
  hand: "'Segoe Print', 'Comic Sans MS', cursive",
  mono: "ui-monospace, Consolas, monospace",
};
export const reelStack = (f: { name: string; kind: PickKind }) => `'${f.name}', ${BACK[f.kind]}`;

/** The reel place of a CSS stack (its first family), or -1. */
export function reelIndex(stack: string | undefined): number {
  const m = /^\s*['"]?([^'",]+)['"]?/.exec(stack ?? "");
  return m ? REEL.findIndex((f) => f.name === m[1]!.trim()) : -1;
}
/** One step of the scroll: the next (or previous) face, round the reel. From no face, a step down starts at the first. */
export function reelStep(stack: string | undefined, by: number): (typeof REEL)[number] {
  const at = reelIndex(stack);
  const n = REEL.length;
  const i = at < 0 ? (by > 0 ? 0 : n - 1) : (((at + by) % n) + n) % n;
  return REEL[i]!;
}

/* The icon's mood → the family that suits it ("match the name of the font to the icon"). */
const MOODS: [string, string][] = [
  ["beast", "💀👻🧟🧛🕷🕸🦇🩸⚰🪦🎃😈👹👺☠"],
  ["poster", "🦖🦕🐊🦈🐉🐲🦍🐻🐺🦁🐯🐗🦏🦛🐘🐂🐃🦬🐍🦂🐙🦑🐋🐳🦅🦉🐓🐔🦆🦃🐄🐖🐑🐐🦌🐎🐾🔥💥⚡🌋🏔"],
  ["script", "🐝🦋🐞🪲🦗🪳🦟🪰🐜🌸🌺🌷🌹🌼🌻💐🍃🌿🌱🍀🎀💌💗💖🪶🧚🦄🌙🌈🎵🎶"],
  ["pixel", "🎮🕹👾🎲🧩🏁🎯🪙💾📟🕶"],
  ["tech", "🛠🔧🔨⚙🧰🔩🖥💻⌨🖱📡🔌🔋🧪🔬🧭🗺📐📏🛰🚀🤖🧱🏗⛏🪛🛡🗜📦🔍🔎🧮🧲"],
  ["wide", "🎨🖌🖍✏📝🔤🔠🅰💠🔷🔶🟣🟢🔴🧊🌀✨💫⭐🌟📣📢🎛🎚🎙🪐🌊🍬🍭🧁"],
];
const bare = (e: string) => e.replace(/[️‍]|\p{Emoji_Modifier}/gu, "");
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)!) >>> 0; return h; };

/** The family a chat's icon calls for, else one by its name (so every chat keeps the same face). */
export function groupFor(emoji: string | undefined, code: string): FontFamilyGroup {
  const e = bare(emoji ?? "");
  if (e) for (const [id, set] of MOODS) if ([...bare(set)].some((c) => c.length && e.includes(c) && c.trim())) return PICK_GROUPS.find((g) => g.id === id)!;
  return PICK_GROUPS.slice(0, 4)[hash(code || "chat") % 4]!;
}
/** The face a chat's name wears when J gave it none: J's pick of its family, or (half the time, by name) a look-alike. */
export function nameFontFor(emoji: string | undefined, code: string): { fontFamily: string; fontSize: number } {
  const g = groupFor(emoji, code);
  const h = hash(code.toUpperCase());
  const name = h % 2 === 0 ? g.names[0]! : g.names[1 + (h >> 1) % (g.names.length - 1)]!;
  return { fontFamily: reelStack({ name, kind: g.kind }), fontSize: NAME_SIZE };
}

/**
 * 🔤 PANELFONT (J, 10 Dec: "I need to be able to control the thickness of fonts"): ONE Thickness, 1 to 12. Steps 1-9
 * are the font's weights 100 to 900; 10-12 are its heaviest with an outline of its own colour, so even a face with a
 * single weight gets thicker.
 */
export const THICK_MAX = 12;
export function thicknessOf(l: { weight?: number; stroke?: number } | undefined): number {
  if (l?.stroke) return Math.min(THICK_MAX, 9 + Math.round(l.stroke / 0.4));
  return l?.weight ? Math.max(1, Math.min(9, Math.round(l.weight / 100))) : 4;
}
export function thicknessLook(t: number): { weight: number; stroke: number | undefined } {
  const v = Math.max(1, Math.min(THICK_MAX, Math.round(t)));
  return v <= 9 ? { weight: v * 100, stroke: undefined } : { weight: 900, stroke: Math.round((v - 9) * 0.4 * 10) / 10 };
}
