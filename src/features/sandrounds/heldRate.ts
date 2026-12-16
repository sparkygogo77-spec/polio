/**
 * 🔦 LABFIX (J, 16 Dec 2026: "its still on the rating for the 1911 instead of whatever im doing right now"): while he plays,
 * the rating follows what is in his hand. When that is the round's own model the round keeps the rating; anything else
 * (a Doom power, another gun, a lantern) is rated as itself, under its own key, saved like any other score.
 */
export type HeldLike = { kind: string; label: string; id?: string; url?: string; take?: string };
export type RoundItemLike = { name: string; url: string } | null;
export interface HeldTarget { question: string; option: string; label: string; kind: string }

/** A file's own name: no origin, query, folders or extension, lower case. */
const fileOf = (u: string | undefined) => (u ?? "").split(/[?#]/)[0]!.split("/").pop()!.replace(/\.[a-z0-9]+$/i, "").toLowerCase();
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const slug = (s: string) => words(s).replace(/ /g, "-") || "thing";

/** What the rating should be on: null while the bare hand (or the round's own model) is held. */
export function heldTarget(held: HeldLike | null | undefined, round: RoundItemLike): HeldTarget | null {
  if (!held || held.kind === "hand") return null;
  if (round) {
    const a = fileOf(held.url), b = fileOf(round.url);
    if ((a && a === b) || (words(held.label) && words(held.label) === words(round.name))) return null;
  }
  return { question: `held:${held.kind}`, option: slug(held.take ?? held.id ?? (fileOf(held.url) || held.label)), label: held.label, kind: held.kind };
}
