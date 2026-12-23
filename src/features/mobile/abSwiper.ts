export type AbCandidate = {
  key: string;
  label: string;
  desc?: string;
  picture?: string;
  modelUrl?: string;
  clip?: string;
  pipeline: string;
};

export type AbRound = {
  id: string;
  title: string;
  kind: "decision" | "round";
  candidates: AbCandidate[];
};

export type BracketState = {
  aIndex: number;
  bIndex: number;
  nextIndex: number;
  championIndex: number | null;
  history: { winnerKey: string; loserKey: string; winnerPipeline: string; loserPipeline: string }[];
};

const PIPELINE_PATTERNS: [RegExp, string][] = [
  [/helium\s*(?:xhigh|max)/i, "Helium XHigh"],
  [/helium\s*high/i, "Helium High"],
  [/helium\s*med(?:ium)?/i, "Helium Med"],
  [/helium/i, "Helium"],
  [/opus(?:\s*5\.6)?\s*med(?:ium)?/i, "Opus Med"],
  [/opus(?:\s*5\.6)?\s*low/i, "Opus Low"],
  [/opus(?:\s*5\.6)?\s*(?:high|max)/i, "Opus High"],
  [/opus/i, "Opus"],
  [/neon\s*(?:xhigh|max)/i, "Neon XHigh"],
  [/neon\s*high/i, "Neon High"],
  [/neon\s*med(?:ium)?/i, "Neon Med"],
  [/neon\s*low/i, "Neon Low"],
  [/neon/i, "Neon"],
  [/sonnet/i, "Sonnet"],
  [/astra|codex/i, "Astra"],
];

/** Detect the model/pipeline badge from an option's label, description, or GLB filename. */
export function detectPipeline(text: string): string {
  const parts: string[] = [];
  const raw = text || "";
  // Support arrow pipelines like "Helium XHigh -> Opus Low"
  const stages = raw.split(/\s*(?:->|→|=>)\s*/);
  if (stages.length > 1) {
    for (const st of stages) {
      const hit = PIPELINE_PATTERNS.find(([re]) => re.test(st));
      if (hit && parts[parts.length - 1] !== hit[1]) parts.push(hit[1]);
    }
    if (parts.length >= 2) return parts.join(" → ");
  }
  const hit = PIPELINE_PATTERNS.find(([re]) => re.test(raw));
  return hit ? hit[1] : "Prototype";
}

/** Create a king-of-the-hill A/B bracket for a round with 2+ candidates. */
export function createBracket(count: number): BracketState {
  if (count < 2) {
    return { aIndex: 0, bIndex: 0, nextIndex: count, championIndex: count === 1 ? 0 : null, history: [] };
  }
  return { aIndex: 0, bIndex: 1, nextIndex: 2, championIndex: null, history: [] };
}

/** Advance the bracket when the user picks side "A" or "B". */
export function pickWinner(state: BracketState, candidates: AbCandidate[], side: "A" | "B"): BracketState {
  if (state.championIndex !== null || candidates.length < 2) return state;
  const winIdx = side === "A" ? state.aIndex : state.bIndex;
  const loseIdx = side === "A" ? state.bIndex : state.aIndex;
  const winner = candidates[winIdx];
  const loser = candidates[loseIdx];
  if (!winner || !loser) return state;

  const history = [
    ...state.history,
    {
      winnerKey: winner.key,
      loserKey: loser.key,
      winnerPipeline: winner.pipeline,
      loserPipeline: loser.pipeline,
    },
  ];

  if (state.nextIndex >= candidates.length) {
    return { ...state, championIndex: winIdx, history };
  }

  // Keep winner in its current slot and bring the next challenger into the other slot.
  const nextChallenger = state.nextIndex;
  return side === "A"
    ? { aIndex: winIdx, bIndex: nextChallenger, nextIndex: nextChallenger + 1, championIndex: null, history }
    : { aIndex: nextChallenger, bIndex: winIdx, nextIndex: nextChallenger + 1, championIndex: null, history };
}

/** Horizontal swipe threshold for A/B picking: left = A, right = B. */
export function abSwipeAction(dx: number, dy: number, threshold = 56): "A" | "B" | null {
  if (Math.abs(dx) < threshold || Math.abs(dx) <= Math.abs(dy) * 1.2) return null;
  return dx < 0 ? "A" : "B";
}

/** Display title respecting Blind Mode (hides model/pipeline names until revealed). */
export function displayCandidateName(c: AbCandidate, side: "A" | "B", blind: boolean): string {
  if (blind) return `Candidate ${side}`;
  return `${c.key} · ${c.label || c.pipeline}`;
}

/** Tally wins per pipeline across all recorded A/B picks, sorted highest wins first. */
export function tallyPipelineWins(
  records: { winnerPipeline: string; loserPipeline: string }[]
): { pipeline: string; wins: number; losses: number }[] {
  const map = new Map<string, { wins: number; losses: number }>();
  for (const r of records) {
    const w = map.get(r.winnerPipeline) ?? { wins: 0, losses: 0 };
    w.wins += 1;
    map.set(r.winnerPipeline, w);
    const l = map.get(r.loserPipeline) ?? { wins: 0, losses: 0 };
    l.losses += 1;
    map.set(r.loserPipeline, l);
  }
  return [...map.entries()]
    .map(([pipeline, stats]) => ({ pipeline, ...stats }))
    .sort((a, b) => b.wins - a.wins || a.losses - b.losses || a.pipeline.localeCompare(b.pipeline));
}
