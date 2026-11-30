/**
 * 📊 USAGEVIEW4 (J, 30 Nov 2026: "instead of the skill tree being the coordinator containing all of its chats, make the
 * skill tree for each chat and the tree it contains will be its skills and kits and it should be in one small screen
 * toward the top over the bars").
 *
 * Pure, so tests/usageview4.mjs reads it without a page. One chat's tree: the chat at the root, then "Every chat" (the
 * lane rules every chat keeps), then its base kits, then its add-ons hung off the base kit they extend (off the rules
 * when the chat wears none of those). Each node carries the depth it sits at and its parent, nothing drawn.
 */

export type TreeNode = { id: string; depth: 0 | 1 | 2 | 3; parent: string | null };

/**
 * `kits` are the chat's kit ids (base kits and add-ons, any order); `extendsOf` says which kits an add-on hangs off
 * (undefined for a base kit). The root's id is "chat"; the rules' id is "core".
 */
export function chatTree(kits: string[], extendsOf: (id: string) => string[] | undefined): TreeNode[] {
  const out: TreeNode[] = [{ id: "chat", depth: 0, parent: null }, { id: "core", depth: 1, parent: "chat" }];
  const uniq = [...new Set(kits.filter((k) => k && k !== "core"))];
  const bases = uniq.filter((k) => !extendsOf(k));
  for (const b of bases) out.push({ id: b, depth: 2, parent: "core" });
  for (const a of uniq.filter((k) => extendsOf(k))) {
    const on = (extendsOf(a) ?? []).find((b) => bases.includes(b));
    out.push(on ? { id: a, depth: 3, parent: on } : { id: a, depth: 2, parent: "core" });
  }
  return out;
}

/** Where each node sits in a w×h box: depth left to right, siblings spread top to bottom in their column. */
export function treeLayout(nodes: TreeNode[], w: number, h: number, pad = 26): Map<string, { x: number; y: number }> {
  const cols = Math.max(...nodes.map((n) => n.depth)) + 1;
  const at = new Map<string, { x: number; y: number }>();
  for (let d = 0; d < cols; d++) {
    const here = nodes.filter((n) => n.depth === d);
    here.forEach((n, i) => at.set(n.id, {
      x: pad + (cols === 1 ? 0 : (d / (cols - 1)) * (w - 2 * pad)),
      y: here.length === 1 ? h / 2 : pad + (i / (here.length - 1)) * (h - 2 * pad),
    }));
  }
  return at;
}
