/**
 * 🎚 COORDSWITCH (J, 7 Dec 2026: "the chats also require new chats too often extend their context usage, it should be
 * a setting within the builder"): how full a chat may get before it is warned and before it hands over, for lanes and
 * for coordinators. The numbers live in Pleo's `agents/usage-limits.json` (read by agents/hooks/usage-hook.mjs):
 * `warnTokens` / `handoverTokens` (a lane), `coordinatorWarnTokens` / `coordinatorHandoverTokens`, and
 * `baselineTokens` (what a fresh chat reads on its first call). The Builder reads and writes them through the
 * Helper's door GET / POST `/limits/usage` (spec: handovers/open/coordswitch.md).
 *
 * Every call re-reads the whole chat, so beside each size the setting says what one call costs there, against a
 * fresh chat's call: "a call here reads 360k: 4.8× a fresh chat's".
 *
 * No imports: tests/coordswitch.mjs runs it straight under Node.
 */
export type Who = "lane" | "coordinator";
export type Sizes = { warnTokens: number; handoverTokens: number; coordinatorWarnTokens: number; coordinatorHandoverTokens: number; baselineTokens: number };

/** Today's numbers (coordinator 72, 6 Dec), shown until the Helper answers. */
export const SIZE_DEFAULTS: Sizes = { warnTokens: 330_000, handoverTokens: 360_000, coordinatorWarnTokens: 450_000, coordinatorHandoverTokens: 500_000, baselineTokens: 75_000 };

/**
 * How far each slider goes. A lane's window is 400k and the app compacts it near 388k, so a lane hands over by 380k at
 * the latest; a coordinator's window is 1M (J, 29 Nov: retire "only when the 1M window is nearly full").
 */
export const SIZE_RANGE: Record<Who, { min: number; max: number }> = { lane: { min: 150_000, max: 380_000 }, coordinator: { min: 200_000, max: 950_000 } };
export const SIZE_STEP = 10_000;
/** The warning comes at least this far before the hand-over. */
export const WARN_GAP = 10_000;

export const KEYS: Record<Who, { warn: keyof Sizes; handover: keyof Sizes }> = {
  lane: { warn: "warnTokens", handover: "handoverTokens" },
  coordinator: { warn: "coordinatorWarnTokens", handover: "coordinatorHandoverTokens" },
};

const step = (n: number) => Math.round(n / SIZE_STEP) * SIZE_STEP;

/**
 * Set one size and keep the pair sane: inside the range, on a 10k step, the warning at least WARN_GAP under the
 * hand-over. Moving the hand-over below the warning pulls the warning down with it; moving the warning past the
 * hand-over pushes the hand-over up (to the range's top at most).
 */
export function setSize(sizes: Sizes, who: Who, which: "warn" | "handover", value: number): Sizes {
  const r = SIZE_RANGE[who], k = KEYS[who];
  const v = Math.max(r.min, Math.min(r.max, step(value)));
  let warn = sizes[k.warn], hand = sizes[k.handover];
  if (which === "handover") { hand = Math.max(r.min + WARN_GAP, v); if (warn > hand - WARN_GAP) warn = hand - WARN_GAP; }
  else { warn = Math.min(r.max - WARN_GAP, v); if (hand < warn + WARN_GAP) hand = warn + WARN_GAP; }
  return { ...sizes, [k.warn]: warn, [k.handover]: hand };
}

/** Only the four keys J's setting changes, read from any answer; null when the answer carries none of them. */
export function readSizes(b: unknown): Sizes | null {
  if (!b || typeof b !== "object") return null;
  const o = b as Record<string, unknown>;
  const num = (k: keyof Sizes) => (typeof o[k] === "number" && Number.isFinite(o[k]) && (o[k] as number) > 0 ? (o[k] as number) : null);
  if (num("handoverTokens") === null && num("coordinatorHandoverTokens") === null) return null;
  const out = { ...SIZE_DEFAULTS };
  for (const k of Object.keys(SIZE_DEFAULTS) as (keyof Sizes)[]) { const n = num(k); if (n !== null) out[k] = n; }
  return out;
}

/** "360k". */
export const kTokens = (n: number) => `${Math.round(n / 1000)}k`;

/** What one call costs at this size, said against a fresh chat's first call: "a call here reads 360k: 4.8× a fresh chat's". */
export function callCost(tokens: number, baseline = SIZE_DEFAULTS.baselineTokens): string {
  const x = baseline > 0 ? tokens / baseline : 0;
  return `a call here reads ${kTokens(tokens)}: ${x >= 10 ? Math.round(x) : x.toFixed(1)}× a fresh chat's`;
}

/** The head's short label: "lane 330k / 360k". */
export const sizeLabel = (s: Sizes, who: Who) => `${who} ${kTokens(s[KEYS[who].warn])} / ${kTokens(s[KEYS[who].handover])}`;

/** The body the Helper's POST /limits/usage takes: only the four sizes. */
export const sizeBody = (s: Sizes) => ({ warnTokens: s.warnTokens, handoverTokens: s.handoverTokens, coordinatorWarnTokens: s.coordinatorWarnTokens, coordinatorHandoverTokens: s.coordinatorHandoverTokens });
