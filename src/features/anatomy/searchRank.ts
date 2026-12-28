/**
 * How well a body part answers a typed word. Pure text work: no catalog, DOM or three imports.
 *
 * Words match from their start only, so "shin" finds "shinbone" and never "pushing".
 */

/** Smaller is better. Parts with the same rank keep catalog order. */
export const RANK = {
  exact: 0,
  everyday: 1,
  nameStart: 2,
  nameWord: 3,
  nameWordStart: 4,
  latinOrSubsystem: 5,
  descriptionWord: 6,
  other: 7,
  none: 99,
} as const;

/**
 * Everyday words and the parts they mean. Only words whose part is in the catalog: there is no navel, so no
 * "belly button". `tests/anatomy-learning.mjs` checks every id.
 */
export const EVERYDAY_WORDS: Readonly<Record<string, readonly string[]>> = {
  shin: ["bone-tibia-left", "bone-tibia-right"],
  kneecap: ["bone-patella-left", "bone-patella-right"],
  collarbone: ["bone-clavicle-left", "bone-clavicle-right"],
  "shoulder blade": ["bone-scapula-left", "bone-scapula-right"],
  breastbone: ["bone-sternum-manubrium", "bone-sternum-body", "bone-sternum-xiphoid"],
  tailbone: ["bone-coccyx"],
  cheekbone: ["bone-zygomatic-left", "bone-zygomatic-right"],
  jaw: ["bone-mandible"],
  jawbone: ["bone-mandible"],
  skull: ["bone-frontal", "bone-parietal-left", "bone-parietal-right", "bone-occipital"],
  acl: ["lig-knee-acl-left", "lig-knee-acl-right"],
  "voice box": ["resp-larynx"],
  "adams apple": ["resp-thyroid-cartilage"],
  windpipe: ["resp-trachea"],
  gullet: ["dig-esophagus"],
  "food pipe": ["dig-esophagus"],
  calf: ["musc-gastrocnemius-left", "musc-gastrocnemius-right"],
  butt: ["musc-gluteus-maximus-left", "musc-gluteus-maximus-right"],
  eye: ["cns-eye-cornea-left", "cns-eye-cornea-right", "cns-eye-iris-pupil-left", "cns-eye-iris-pupil-right"],
  abs: ["musc-rectus-abdominis"],
  "funny bone": ["pns-ulnar-left", "pns-ulnar-right"],
};

/** Lower case, no accents or apostrophes, every other mark a space. */
export function searchWords(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** One part's text, prepared once. Each text has a space at both ends, so " word" is a word start. */
export interface SearchEntry {
  id: string;
  name: string;
  latin: string;
  /** The name without Left/Right or a "CN X" number in front. */
  shortName: string;
  names: string;
  described: string;
  all: string;
  side: "left" | "right" | null;
}

export function searchEntry(part: {
  id: string;
  name: string;
  latinName: string;
  subsystem: string;
  descriptions: string;
  extra: string;
}): SearchEntry {
  const name = searchWords(part.name);
  const latin = searchWords(part.latinName);
  const names = ` ${name} ${latin} ${searchWords(part.subsystem)} `;
  const described = `${names}${searchWords(part.descriptions)} `;
  return {
    id: part.id,
    name,
    latin,
    shortName: name.replace(/^(left|right) /, "").replace(/^cn [ivx]+ /, ""),
    names,
    described,
    all: `${described}${searchWords(part.id)} ${searchWords(part.extra)} `,
    side: name.startsWith("left ") ? "left" : name.startsWith("right ") ? "right" : null,
  };
}

export interface SearchQuery {
  text: string;
  tokens: string[];
  /** Parts an everyday word points at. */
  everyday: ReadonlySet<string>;
  /** "left" or "right" when asked for beside an everyday word. */
  side: "left" | "right" | null;
}

export function searchQuery(raw: string): SearchQuery {
  const text = searchWords(raw);
  const tokens = text ? text.split(" ") : [];
  const side = tokens.includes("left") ? "left" : tokens.includes("right") ? "right" : null;
  const plain = tokens.filter((t) => t !== "left" && t !== "right").join(" ");
  const ids = Object.hasOwn(EVERYDAY_WORDS, plain) ? EVERYDAY_WORDS[plain] : undefined;
  return { text, tokens, everyday: new Set(ids), side };
}

function rankOne(entry: SearchEntry, q: SearchQuery): number {
  if (!q.tokens.length) return RANK.none;
  if (q.text === entry.name || q.text === entry.latin || q.text === searchWords(entry.id)) return RANK.exact;
  if (q.everyday.has(entry.id) && (!q.side || q.side === entry.side)) return RANK.everyday;
  const starts = (text: string) => q.tokens.every((t) => text.includes(` ${t}`));
  const whole = (text: string) => q.tokens.every((t) => text.includes(` ${t} `));
  if (!starts(entry.all)) return RANK.none;
  const name = ` ${entry.name} `;
  if (entry.name.startsWith(q.text) || entry.shortName.startsWith(q.text)) return RANK.nameStart;
  if (whole(name)) return RANK.nameWord;
  if (starts(name)) return RANK.nameWordStart;
  if (starts(entry.names)) return RANK.latinOrSubsystem;
  return whole(entry.described) ? RANK.descriptionWord : RANK.other;
}

/** Ranks parts for what was typed. "kidneys" also finds the names that say "kidney". */
export function searchRanker(raw: string): (entry: SearchEntry) => number {
  const q = searchQuery(raw);
  const single = /[^s]s$/.test(q.text) && q.text.length > 3 ? searchQuery(q.text.slice(0, -1)) : null;
  return (entry) => {
    const rank = rankOne(entry, q);
    if (!single || rank <= RANK.nameWord) return rank;
    const other = rankOne(entry, single);
    return other <= RANK.nameWord ? Math.min(rank, other) : rank;
  };
}

/** True when one letter was added, dropped, changed, or swapped with its neighbour. */
export function isOneSlip(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}

/** What may have been meant: the query with misspelt words swapped for known words one letter away. */
export function slipCorrections(raw: string, knownWords: ReadonlySet<string>): string[] {
  let out = [""];
  for (const token of searchQuery(raw).tokens) {
    const options =
      knownWords.has(token) || token.length < 4 ? [token] : [...knownWords].filter((w) => isOneSlip(token, w));
    out = out.flatMap((head) => options.map((word) => `${head} ${word}`.trim())).slice(0, 24);
  }
  return out.filter(Boolean);
}
