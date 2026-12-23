/**
 * Model + Effort Token Cost & Relative Cost Engine (C123).
 *
 * Shows real token counts (instead of vague quotas) across Gemini Neon, Gemini Helium (Low/Med/High),
 * Claude Opus / Fable / Sonnet, and Astra (Codex), alongside API-equivalent $ cost and relative cost
 * multiplier factoring in BOTH the model tier AND effort level.
 *
 * Pure, import-free module (Node-tested in tests/cpanel-unified-deck.mjs).
 */
import { effortOf, modelKeyOf, MODEL_INFO, normalizeEffort, type Effort, type ModelKey } from "./groupChatModel";

export type CostRate = {
  /** USD per 1M uncached input tokens */
  inputPerM: number;
  /** USD per 1M cached input tokens */
  cacheReadPerM: number;
  /** USD per 1M cache-write tokens */
  cacheWritePerM: number;
  /** USD per 1M output/reasoning tokens */
  outputPerM: number;
  /** Blended USD per 1M total tokens when only a single total token number is logged */
  blendedPerM: number;
  /** Baseline relative cost weight at medium effort (Neon High = 1.00x) */
  baseRel: number;
};

/**
 * Effort multipliers reflect both higher reasoning-token share and compute tier scaling.
 * Calibrated against real workspace runs in handovers/usage.json (1,150+ chats) & astra-usage-log.json.
 */
export const EFFORT_COST_MULT: Record<Effort, number> = {
  low: 0.72,
  med: 1.0,
  high: 1.38,
  xhigh: 1.85,
};

export const MODEL_RATES: Record<ModelKey, CostRate> = {
  helium: {
    inputPerM: 0.3,
    cacheReadPerM: 0.03,
    cacheWritePerM: 0.375,
    outputPerM: 2.5,
    blendedPerM: 0.14,
    baseRel: 0.25,
  },
  neon: {
    inputPerM: 1.25,
    cacheReadPerM: 0.125,
    cacheWritePerM: 1.56,
    outputPerM: 10.0,
    blendedPerM: 0.48,
    baseRel: 0.725, // 0.725 * 1.38 (high) ≈ 1.00x baseline
  },
  astra: {
    inputPerM: 1.75,
    cacheReadPerM: 0.175,
    cacheWritePerM: 2.18,
    outputPerM: 14.0,
    blendedPerM: 0.72,
    baseRel: 0.95,
  },
  fable: {
    inputPerM: 3.0,
    cacheReadPerM: 0.3,
    cacheWritePerM: 3.75,
    outputPerM: 15.0,
    blendedPerM: 0.85,
    baseRel: 1.55,
  },
  opus: {
    inputPerM: 5.0,
    cacheReadPerM: 0.5,
    cacheWritePerM: 6.25,
    outputPerM: 25.0,
    blendedPerM: 1.15,
    baseRel: 2.8,
  },
  dot: {
    inputPerM: 0.8,
    cacheReadPerM: 0.08,
    cacheWritePerM: 1.0,
    outputPerM: 4.0,
    blendedPerM: 0.25,
    baseRel: 0.4,
  },
  j: {
    inputPerM: 0,
    cacheReadPerM: 0,
    cacheWritePerM: 0,
    outputPerM: 0,
    blendedPerM: 0,
    baseRel: 0,
  },
  other: {
    inputPerM: 1.0,
    cacheReadPerM: 0.1,
    cacheWritePerM: 1.25,
    outputPerM: 5.0,
    blendedPerM: 0.35,
    baseRel: 0.6,
  },
};

export type TokenCostInput = {
  id?: string | null;
  fromId?: string | null;
  model?: string | null;
  effort?: string | null;
  text?: string | null;
  tokens?: number | { total?: number; input?: number; fresh?: number; cacheRead?: number; cacheWrite?: number; output?: number; out?: number } | null;
  total?: number | null;
  input?: number | null;
  cacheRead?: number | null;
  cacheWrite?: number | null;
  out?: number | null;
  /** Measured USD cost if already logged by usage-collect (e.g. Claude transcripts) */
  cost?: number | { total?: number | null } | null;
  live?: boolean | { busy?: boolean };
  state?: string | null;
  status?: string | null;
  turns?: number | readonly unknown[] | null;
  turnsJ?: number | null;
  wakes?: number | null;
};

export type TokenCostResult = {
  modelKey: ModelKey;
  modelName: string;
  effort: Effort;
  tokens: number;
  input: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
  usd: number;
  measured: boolean;
  /** Cost weight relative to Neon High (1.00x). E.g. Helium Low ≈ 0.18x, Opus High ≈ 3.86x */
  relativeWeight: number;
  /** Equivalent USD per 1M tokens for this specific run */
  usdPerM: number;
};

export type ModelEffortBucket = {
  key: string;
  modelKey: ModelKey;
  modelName: string;
  icon: string;
  color: string;
  effort: Effort;
  runs: number;
  active: number;
  tokens: number;
  input: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
  usd: number;
  measuredRuns: number;
  relativeWeight: number;
  shareTokensPct: number;
  shareCostPct: number;
  tokensPerRun: number;
  usdPerRun: number;
};

export type CostLedgerSummary = {
  totalTokens: number;
  totalUsd: number;
  totalRuns: number;
  activeRuns: number;
  buckets: ModelEffortBucket[];
  /** Reference multiplier comparison vs Opus High so savings are obvious at a glance */
  heliumVsOpusHighRatio: number;
};

const pos = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

/** Infer default effort when a session doesn't explicitly declare one. */
export function inferEffort(input: TokenCostInput, modelKey: ModelKey): Effort {
  const explicit =
    normalizeEffort(input.effort) ??
    effortOf({ text: `${input.model ?? ""} ${input.text ?? ""}`, effort: input.effort ?? undefined });
  if (explicit) return explicit;
  const hay = `${input.id ?? ""} ${input.model ?? ""}`.toLowerCase();
  if (/\b(max|xhigh|ultra)\b/.test(hay)) return "xhigh";
  if (/\bhigh\b/.test(hay)) return "high";
  if (/\blow\b/.test(hay)) return "low";
  if (/\bmed(?:ium)?\b/.test(hay)) return "med";
  if (modelKey === "neon") return "high";
  return "med";
}

/** Relative cost multiplier for a (model, effort) pair anchored at Neon High = 1.00x. */
export function relativeCostWeight(modelKey: ModelKey, effort: Effort): number {
  const rate = MODEL_RATES[modelKey] ?? MODEL_RATES.other;
  if (rate.baseRel === 0) return 0;
  return Math.round(rate.baseRel * EFFORT_COST_MULT[effort] * 100) / 100;
}

/** Unpack token counts + measured USD cost + relative effort cost for any single chat/pane/message. */
export function estimateTokenCost(item: TokenCostInput): TokenCostResult {
  const rawModel = String(item.model ?? "");
  const rawId = String(item.fromId ?? item.id ?? "");
  const hay = `${rawModel} ${rawId}`;
  // Distinguish Fable/Sonnet/Haiku before generic "claude" (groupChatModel maps bare "claude" -> opus)
  const modelKey: ModelKey =
    /\b(fable|sonnet|c97|[fs]5\.\d)\b/i.test(hay)
      ? "fable"
      : /\b(o5\.\d|opus)\b/i.test(hay)
        ? "opus"
        /* A `local_…` id is a Claude desktop session: with no model logged it is Opus, never "Agent". */
        : !rawModel.trim() && [item.id, item.fromId].some((x) => /^local_/i.test(x ?? ""))
          ? "opus"
        : modelKeyOf({ fromId: rawId, model: rawModel || undefined });
  const effort = inferEffort(item, modelKey);
  const rate = MODEL_RATES[modelKey] ?? MODEL_RATES.other;
  const rel = relativeCostWeight(modelKey, effort);

  const rawTok = item.tokens;
  const tokObj = rawTok && typeof rawTok === "object" ? rawTok : null;
  const input = pos(item.input) || pos(tokObj?.input) || pos(tokObj?.fresh);
  const cacheRead = pos(item.cacheRead) || pos(tokObj?.cacheRead);
  const cacheWrite = pos(item.cacheWrite) || pos(tokObj?.cacheWrite);
  const output = pos(item.out) || pos(tokObj?.output) || pos(tokObj?.out);
  const splitSum = input + cacheRead + cacheWrite + output;
  const tokens =
    pos(item.total) ||
    (typeof rawTok === "number" ? pos(rawTok) : pos(tokObj?.total)) ||
    splitSum;

  const rawCost = typeof item.cost === "number" ? pos(item.cost) : pos(item.cost?.total);
  let usd = 0;
  let measured = false;
  if (rawCost > 0) {
    usd = rawCost;
    measured = true;
  } else if (tokens > 0 && modelKey !== "j") {
    if (splitSum > 0) {
      // Exact component pricing with modest effort reasoning weighting on output
      const raw =
        (input * rate.inputPerM +
          cacheRead * rate.cacheReadPerM +
          cacheWrite * rate.cacheWritePerM +
          output * rate.outputPerM) /
        1_000_000;
      const effScale = 0.85 + 0.15 * EFFORT_COST_MULT[effort];
      usd = raw * effScale;
    } else {
      usd = (tokens / 1_000_000) * rate.blendedPerM * EFFORT_COST_MULT[effort];
    }
  }

  return {
    modelKey,
    modelName: MODEL_INFO[modelKey].name,
    effort,
    tokens,
    input,
    cacheRead,
    cacheWrite,
    output,
    usd: Math.round(usd * 10000) / 10000,
    measured,
    relativeWeight: rel,
    usdPerM: tokens > 0 ? Math.round(((usd * 1_000_000) / tokens) * 100) / 100 : 0,
  };
}

function isLiveRun(item: TokenCostInput): boolean {
  const st = String(item.state || item.status || "").toLowerCase();
  if (/^(done|returned|archived|idle|closed)$/.test(st)) return false;
  if (/^(running|work|working|active|busy)$/.test(st)) return true;
  if (typeof item.live === "boolean") return item.live;
  return Boolean(item.live?.busy);
}

/** Aggregate sessions/messages/panes into a per-(model, effort) token & relative cost ledger. */
export function summarizeTokenCosts(items: readonly TokenCostInput[]): CostLedgerSummary {
  const map = new Map<string, ModelEffortBucket>();
  let totalTokens = 0;
  let totalUsd = 0;
  let totalRuns = 0;
  let activeRuns = 0;

  for (const item of items) {
    if (!item) continue;
    const est = estimateTokenCost(item);
    if (est.modelKey === "j") continue;
    const active = isLiveRun(item);
    const key = `${est.modelKey}:${est.effort}`;
    let b = map.get(key);
    if (!b) {
      const info = MODEL_INFO[est.modelKey];
      b = {
        key,
        modelKey: est.modelKey,
        modelName: info.name,
        icon: info.icon,
        color: info.color,
        effort: est.effort,
        runs: 0,
        active: 0,
        tokens: 0,
        input: 0,
        cacheRead: 0,
        cacheWrite: 0,
        output: 0,
        usd: 0,
        measuredRuns: 0,
        relativeWeight: est.relativeWeight,
        shareTokensPct: 0,
        shareCostPct: 0,
        tokensPerRun: 0,
        usdPerRun: 0,
      };
      map.set(key, b);
    }
    b.runs += 1;
    if (active) {
      b.active += 1;
      activeRuns += 1;
    }
    b.tokens += est.tokens;
    b.input += est.input;
    b.cacheRead += est.cacheRead;
    b.cacheWrite += est.cacheWrite;
    b.output += est.output;
    b.usd += est.usd;
    if (est.measured) b.measuredRuns += 1;
    totalTokens += est.tokens;
    totalUsd += est.usd;
    totalRuns += 1;
  }

  const buckets = [...map.values()]
    .map((b) => ({
      ...b,
      usd: Math.round(b.usd * 1000) / 1000,
      shareTokensPct: totalTokens > 0 ? Math.round((b.tokens / totalTokens) * 1000) / 10 : 0,
      shareCostPct: totalUsd > 0 ? Math.round((b.usd / totalUsd) * 1000) / 10 : 0,
      tokensPerRun: b.runs > 0 ? Math.round(b.tokens / b.runs) : 0,
      usdPerRun: b.runs > 0 ? Math.round((b.usd / b.runs) * 1000) / 1000 : 0,
    }))
    .sort((a, b) => b.active - a.active || b.usd - a.usd || b.tokens - a.tokens);

  const heliumLowRel = relativeCostWeight("helium", "low");
  const opusHighRel = relativeCostWeight("opus", "high");
  return {
    totalTokens,
    totalUsd: Math.round(totalUsd * 1000) / 1000,
    totalRuns,
    activeRuns,
    buckets,
    heliumVsOpusHighRatio: heliumLowRel > 0 ? Math.round((opusHighRel / heliumLowRel) * 10) / 10 : 0,
  };
}

export function fmtCompactTokens(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (n >= 1e3) return Math.round(n / 1e3) + "k";
  return String(Math.round(n));
}

export function fmtUsd(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n) || n <= 0) return "$0.00";
  if (n < 0.01) return "<$0.01";
  if (n < 10) return "$" + n.toFixed(2);
  if (n < 1000) return "$" + n.toFixed(1);
  return "$" + Math.round(n).toLocaleString("en-US");
}

export function fmtRelWeight(w: number | null | undefined): string {
  if (w == null || !Number.isFinite(w) || w <= 0) return "—";
  return w.toFixed(2).replace(/\.00$/, "") + "×";
}
