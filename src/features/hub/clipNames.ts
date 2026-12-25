/**
 * 🏠 HOMEHUB (J, 10 Dec, on Home's creature card: "these buttons shouldnt be hidden the walk run death all these
 * animations are perfect ... make buttons icons/emojis the same as in our animations map ... (icon buttons over word
 * here) the word can pop up when you hover a button only").
 *
 * The move buttons show before the card is pressed, so the card needs its file's clip names without building the
 * model: a .glb's JSON chunk lists them (`animations[].name`). The file is the one the card's picture was drawn from,
 * so the browser usually has it already. Each address is read once; a read that failed is tried again
 * at the next view.
 */

/** The clip names in a .glb's bytes (its JSON chunk), in the file's order; [] when it is not a .glb or has none. */
export function clipNamesIn(buf: ArrayBuffer): string[] {
  if (buf.byteLength < 20) return [];
  const v = new DataView(buf);
  if (v.getUint32(0, true) !== 0x46546c67) return []; /* "glTF" */
  const len = v.getUint32(12, true), type = v.getUint32(16, true);
  if (type !== 0x4e4f534a || 20 + len > buf.byteLength) return []; /* "JSON" */
  try {
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, len))) as { animations?: { name?: string }[] };
    return (json.animations ?? []).map((a, i) => a.name || `clip ${i + 1}`);
  } catch { return []; }
}

const known = new Map<string, Promise<string[]>>();
/** The clip names of the .glb at `url` (read once per address, unless the read fails). */
export function clipNamesOf(url: string): Promise<string[]> {
  let p = known.get(url);
  if (!p) {
    p = fetch(url, { signal: AbortSignal.timeout(60_000) })
      .then((r) => { if (!r.ok) throw new Error(`answered ${r.status}`); return r.arrayBuffer(); })
      .then(clipNamesIn)
      .catch(() => { known.delete(url); return []; });
    known.set(url, p);
  }
  return p;
}

/**
 * A clip's icon key in the animation map's set (`animmap/icons.tsx`): the same motion has the same icon on every model.
 * Read from the clip's words ("croc_threat_rear" → "roar"); a clip that matches none gets "move".
 */
const WORDS: readonly [RegExp, string][] = [
  [/death|die|dead/i, "death"], [/hurt|hit|flinch|stagger/i, "hurt"], [/sleep|rest_lie|nap/i, "sleep"], [/idle|rest|breath/i, "idle"],
  [/swim/i, "swim"], [/run|sprint|gallop/i, "run"], [/charge|ram/i, "charge"], [/walk|crawl|step|stalk/i, "walk"],
  [/roar|threat|rear|trumpet|hiss|display/i, "roar"], [/bite|lunge|snap|jaw/i, "bite"], [/swipe|claw|slash|strike|attack|tusk|stomp|slam/i, "attack"],
  [/grab|squeeze|strangle|coil|constrict/i, "grab"], [/eat|feed|drink/i, "eat"], [/throw|spit/i, "throw"],
  [/jump|leap|pounce|bound/i, "bound"], [/turn/i, "turn"], [/web|silk|swing/i, "web"],
];
export function clipIcon(name: string): string {
  for (const [re, icon] of WORDS) if (re.test(name)) return icon;
  return "move";
}
