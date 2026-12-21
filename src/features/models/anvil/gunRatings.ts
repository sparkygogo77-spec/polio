import type { Verdict } from "../../verdict/verdictRules";

/** Multi-set rounds use a distinct question per set, just like the rating drawer. */
export function gunTarget(hit: { round: { id: string; sets?: readonly { key: string; options: readonly string[] }[] }; option: { key: string } } | null, fallback: string) {
  if (!hit) return { question: fallback, option: "take" };
  const { round, option } = hit;
  const set = round.sets && round.sets.length > 1 ? round.sets.find(s => s.options.includes(option.key)) : undefined;
  return { question: set ? round.id + "/" + set.key : round.id, option: option.key };
}

/** The shared poll merge accepts only times newer than the stored verdict.
 * Keep that floor through clock rollback, rapid presses and delayed acknowledgements. */
export function stampRating(rating: Verdict, previous: Verdict | undefined, now: number): Verdict {
  const floor = previous ? Date.parse(previous.at) || 0 : 0;
  const at = Math.max(now, Date.parse(rating.at) || 0, floor + 1);
  return { ...rating, at: new Date(at).toISOString() };
}
