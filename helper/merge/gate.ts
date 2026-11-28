/**
 * 🚦 GATE (J, 28 Nov 2026, his pick "Nothing waits"; before it: "dont think it works, new method to merge? make it happen"):
 * nothing his own agents make waits for his press any more. Every ready branch merges after the type check and the
 * production build: a P1, a new Builder control, keys, the Account, saving, capture, export, helper/ and .claude/ alike.
 * The one check kept: a branch his own agents didn't make (the repo is public) still waits, and none of its code runs.
 * ASK_FIRST stays as the list of words the dock can say about a merge, but nothing holds a merge on it.
 *
 * Before (J's Q3, 2026-10-25):
 *
 * - P2 and P3 merge on their own once CI is green and there are no conflicts.
 * - These wait for J's Approve:
 *   - a branch J's own agents didn't make (J, 2026-10-25): the repo is
 *     public, so anyone can open a PR, and none of theirs merges unseen;
 *   - a P1;
 *   - a lane marked only-you (it adds a Builder control);
 *   - a lane touching keys, accounts or saving;
 *   - a lane touching the capture or export engine;
 *   - a lane changing these merge rules (helper/merge/) or Claude Code's
 *     settings and hooks (.claude/): otherwise an agent's merge could loosen
 *     the gate or change the hooks that watch the agents, unseen.
 *   The rest of helper/ merges on its own (J, 27 Nov 2026: "Yes, merge them
 *   too"): it reaches J's PC only when he double-clicks Update Polio Helper.
 *
 * Pure, no imports beyond the contract's types: the tests import it straight.
 */

export type GateInput = {
  /** The branch was made by a lane this helper started (the runner's own lane records), not just named like one. */
  ours: boolean;
  p: 1 | 2 | 3;
  onlyYou: boolean;
  /** Every path the branch changes, repo-relative, forward slashes. */
  files: string[];
};

/** Paths whose change J sees before it merges, with the words the dock shows. */
export const ASK_FIRST: { test: RegExp; why: string }[] = [
  { test: /(^|\/)(keys?|keyring|credential|secrets?)[^/]*(\/|\.|$)/i, why: "touches keys" },
  { test: /(^|\/)features\/account\/|(^|\/)api\/account\//i, why: "touches the Account" },
  { test: /(^|\/)board\/store\/(persist|history)\.ts$|(^|\/)account\/sync\.ts$|(^|\/)saves?\//i, why: "touches saving" },
  { test: /^capture\/|(^|\/)capture\/|(^|\/)reassemble\.ts$/i, why: "changes the capture engine" },
  { test: /(^|\/)send-out\/|(^|\/)scaffolding\//i, why: "changes the export engine" },
  { test: /^helper\/merge\//i, why: "changes the helper's merge rules" },
  { test: /^\.claude\//i, why: "changes the helper's Claude settings" },
];

/** Null when the merge may go on its own; otherwise the reason it waits for J. 🚦 GATE: only a stranger's branch waits. */
export function waitsForJ(x: GateInput): string | null {
  if (x.ours !== true) return "your agents didn't make this branch";
  return null;
}
