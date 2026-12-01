/**
 * 🪟 WORKSPACE4 (J, 1 Dec 2026: "the mark lands on the chat that owns that workspace"): who a Send is for.
 *
 * A page in the workspace carries the chat that owns it (`data-workspace-owner`, e.g. "📚 RESEARCH"), and every
 * element a mark names carries the owner it was found under. When the marks name exactly one such chat, the press
 * says that chat as its target (the coordinator passes it on); otherwise it is the coordinator's, as before.
 * No imports, so `tests/workspace4-target.mjs` runs it with plain Node.
 */
const ATTR = "data-workspace-owner";

function ownersIn(v: unknown, out: Set<string>, depth = 0): void {
  if (!v || typeof v !== "object" || depth > 4) return;
  if (Array.isArray(v)) { for (const x of v) ownersIn(x, out, depth + 1); return; }
  const o = v as Record<string, unknown>;
  const ow = o.owner as { attr?: unknown; id?: unknown } | undefined;
  if (ow && ow.attr === ATTR && typeof ow.id === "string" && ow.id.trim()) out.add(ow.id.trim());
  for (const k of ["elements", "near", "target", "other", "source"]) if (k in o) ownersIn(o[k], out, depth + 1);
}

export function markTarget(edits: readonly unknown[]): { target: string } {
  const owners = new Set<string>();
  ownersIn(edits, owners);
  const one = owners.size === 1 ? [...owners][0]! : null;
  return { target: one && one.length <= 120 && !/[\r\n\0]/.test(one) ? one : "coordinator" };
}
