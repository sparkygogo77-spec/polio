export const scrapReasons = {
  low_score: "Low score",
  wrong_ref: "Wrong reference",
  retry_new_inspo: "New inspiration",
} as const;

export type ScrapReason = keyof typeof scrapReasons;

// Mirrors AgentsManager.onScrap. /lanes/archive only accepts chat IDs.
export function buildRoundScrapAction(roundId: string, reason: ScrapReason, referenceNote: string) {
  if (!roundId.trim() || roundId.trim() !== roundId || roundId.length > 120 || /[\r\n\0]/.test(roundId))
    throw new Error("Invalid round ID");
  if (!Object.hasOwn(scrapReasons, reason)) throw new Error("Unknown scrap reason");
  if (referenceNote.includes("\0")) throw new Error("Invalid reference note");
  // Frame the note so Helper's trim preserves leading and trailing spaces.
  const text = `Scrap all. Retry from new inspiration. Keep no originals regardless of rating.\nReference begins\n${referenceNote}\nReference ends`;
  if (text.length > 100_000) throw new Error("Reference note is too long");
  return {
    roundId, reason, referenceNote,
    presses: [
      { kind: "note", target: roundId, text, tags: [{ name: reason, means: scrapReasons[reason] }] },
      { kind: "choose", target: roundId, option: "none" },
    ],
  } as const;
}

export interface ModelVersion {
  id: string;
  boxCount: number;
  faces: number;
  clipCount: number;
  rating?: number | null;
  partIds: readonly string[];
  partScores?: Readonly<Record<string, number>>;
  /** Previous ID -> current ID. Never infer identity from array position. */
  renames?: Readonly<Record<string, string>>;
  /** Stable geometry/material revision per part, independent of J's scores. */
  revisions?: Readonly<Record<string, string>>;
}

export interface PartHighlight {
  kind: "added" | "removed" | "modified" | "renamed";
  versionId: string;
  partId: string;
  previousId?: string;
}

function validRenames(prev: ModelVersion, next: ModelVersion) {
  const before = new Set(prev.partIds), after = new Set(next.partIds);
  const pairs = Object.entries(next.renames ?? {}).filter(([from, to]) =>
    before.has(from) && !after.has(from) && after.has(to) && !before.has(to));
  const targets = new Set(pairs.map(([, to]) => to));
  if (targets.size !== pairs.length) throw new Error("Ambiguous part rename");
  return pairs.map(([from, to]) => ({ from, to }));
}

export function diffModelVersions(prev: ModelVersion, next: ModelVersion) {
  const before = new Set(prev.partIds), after = new Set(next.partIds);
  const renamed = validRenames(prev, next);
  const oldNames = new Set(renamed.map(r => r.from)), newNames = new Set(renamed.map(r => r.to));
  const added = [...after].filter(id => !before.has(id) && !newNames.has(id));
  const removed = [...before].filter(id => !after.has(id) && !oldNames.has(id));
  const modified = [...after].filter(id => before.has(id) &&
    Object.hasOwn(prev.revisions ?? {}, id) && Object.hasOwn(next.revisions ?? {}, id) &&
    prev.revisions?.[id] !== next.revisions?.[id]);
  const highlights: PartHighlight[] = [
    ...added.map(partId => ({ kind: "added" as const, versionId: next.id, partId })),
    ...modified.map(partId => ({ kind: "modified" as const, versionId: next.id, partId })),
    ...renamed.map(({ from, to }) => ({ kind: "renamed" as const, versionId: next.id, partId: to, previousId: from })),
    ...removed.map(partId => ({ kind: "removed" as const, versionId: prev.id, partId })),
  ];
  return {
    boxCount: next.boxCount - prev.boxCount,
    faces: next.faces - prev.faces,
    clipCount: next.clipCount - prev.clipCount,
    rating: prev.rating == null || next.rating == null ? null : next.rating - prev.rating,
    partIds: { added, removed, modified, renamed },
    highlights,
  };
}

export interface Benchmark {
  versionId: string;
  partId: string;
  score: number;
}

/** Oldest first. Only retain references to individual pieces. Newest wins ties. */
export function rankBestPieces(versions: readonly ModelVersion[]): Benchmark[] {
  const best = new Map<string, Benchmark>();
  versions.forEach((version, index) => {
    const prior = versions[index - 1];
    if (prior) {
      for (const { from, to } of validRenames(prior, version)) {
        const piece = best.get(from);
        best.delete(from);
        if (piece && piece.score >= (best.get(to)?.score ?? 8)) best.set(to, piece);
      }
    }
    for (const partId of version.partIds) {
      const score = version.partScores?.[partId];
      if (score !== undefined && Number.isFinite(score) && score >= (best.get(partId)?.score ?? 8))
        best.set(partId, { versionId: version.id, partId, score });
    }
  });
  return [...best.values()].sort((a, b) => b.score - a.score || a.partId.localeCompare(b.partId));
}
