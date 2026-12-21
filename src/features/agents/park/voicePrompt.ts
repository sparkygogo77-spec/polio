/** Workspace guidance, independent of any model's context limit. */
export function measurePromptBudget(text: string) {
  const chars = text.length;
  const tier = chars <= 1200 ? "lean" : chars <= 4000 ? "optimal" : chars <= 10000 ? "heavy" : "too_long";
  const hints: string[] = [];
  if (tier === "too_long") hints.push("Split the request into separate prompts for each task.");
  if (tier === "heavy" || tier === "too_long") hints.push("Share a file path instead of pasting long logs.");
  return { chars, words: text.match(/\S+/gu)?.length ?? 0, tokens: Math.ceil(chars / 4), tier, hints };
}

export interface AtCandidate {
  id?: string;
  token?: string;
  kind?: string;
  label?: string;
  name?: string;
  title?: string;
  words?: string;
}

function matchScore(value: string, query: string) {
  const text = value.toLowerCase();
  if (text === query) return 4;
  const at = text.indexOf(query);
  if (at >= 0) return at === 0 ? 3 : 2 + 1 / (at + 1);
  // Ordered letters allow abbreviations such as "dgm" for Doom Gauntlet Model.
  let next = 0;
  for (const letter of query) {
    const pos = text.indexOf(letter, next);
    if (pos < 0) return 0;
    next = pos + letter.length;
  }
  return 1 / next;
}

/** Open matches always win. Preserve menu order (e.g. newest first) on ties. */
export function rankAtSuggestions<T extends AtCandidate>(
  query: string, candidates: readonly T[], openWorkspaceIds: Iterable<string>,
): T[] {
  const open = new Set(openWorkspaceIds);
  const q = query.trim().replace(/^@\s*/, "").toLowerCase();
  return candidates.map(item => {
    const active = item.kind === "open" || open.has(item.id ?? item.token ?? "");
    const fields = [item.label, item.name, item.title, item.words, item.kind, item.id, item.token];
    const score = q ? Math.max(...fields.map(field => field ? matchScore(field, q) : 0)) : 1;
    return { item, active, score };
  }).filter(row => row.score > 0)
    .sort((a, b) => Number(b.active) - Number(a.active) || b.score - a.score)
    .map(row => row.item);
}

/** Interim speech belongs in the preview. Only append confirmed words to the latest draft. */
export function mergeTranscript(existingDraft: string, interimOrFinal: string, isFinal: boolean): string {
  if (!isFinal) return existingDraft;
  const speech = interimOrFinal.trim().replace(/\s+/gu, " ").replace(/ +([,.;:!?%)\]}])/g, "$1");
  if (!speech) return existingDraft;
  if (/^[,.;:!?%)\]}]/.test(speech)) return existingDraft.replace(/[ \t]+$/, "") + speech;
  const gap = existingDraft && !/[\s([{]$/.test(existingDraft) ? " " : "";
  return existingDraft + gap + speech;
}
