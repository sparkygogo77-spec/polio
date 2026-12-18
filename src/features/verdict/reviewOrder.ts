/** The original rating and option stay available in history. */
export const lowScore = (n?: number) => n != null && n >= 1 && n <= 3;
export function nextReview<T>(items: readonly T[], from: number, by: number, score: (x: T) => number | undefined) {
  for (let i = 1; i <= items.length; i++) {
    const x = items[(from + (by < 0 ? -i : i) + items.length) % items.length]!;
    if (!lowScore(score(x))) return x;
  }
  return undefined;
}
