import { flushSync } from "react-dom";

/**
 * ⚡ GROUNDWORK2 (15 Dec 2026): re-place a panel in the same frame its neighbours change, not at the next poll.
 *
 * The sandbox's bars each find their own pixels by reading the others' boxes (the anvil bar stands on the model bar, the
 * round's cards stop above the anvil bar, Play's mode line sits under the rounds bar). Read every 300 to 400 ms, a bar
 * that appeared or grew in between was covered until the next read: right after Play opens, two bars shared pixels for
 * a moment in about half the runs (tests/groundwork2-play.mjs). Now a panel added, removed or resized anywhere under
 * `root` runs `fit` before the next paint (nothing at all while nothing changes); the
 * state `fit` sets is drawn at once (flushSync), so the frame that shows the new bar also shows its neighbours moved.
 * `boxes` names the panels `fit` reads: each one's own size is watched too (a bar that wraps to two lines grows without
 * anything being added). Keep the slow poll beside it for what no observer sees (a box moved by a transform).
 */
export function watchLayout(root: Element | null | undefined, fit: () => void, boxes: string[] = []): () => void {
  if (!root || typeof window === "undefined") return () => {};
  /* At once, not at the next frame: a size change is told after layout and before the paint, a panel added right after
     the change that added it, so the frame that shows the change already shows `fit`'s answer. */
  const run = () => { try { flushSync(fit); } catch { fit(); } };
  const sized = new ResizeObserver(run);
  sized.observe(root);
  let watched = new Set<Element>();
  const follow = () => {
    const now = new Set<Element>(boxes.length ? Array.from(root.querySelectorAll(boxes.join(","))) : []);
    for (const e of now) if (!watched.has(e)) sized.observe(e);
    for (const e of watched) if (!now.has(e)) sized.unobserve(e);
    watched = now;
  };
  follow();
  /* Only an element coming or going counts: a number ticking in a text (a frame counter) is no new panel. */
  const isEl = (n: Node) => n.nodeType === 1;
  const added = new MutationObserver((rs) => { if (rs.some((r) => Array.from(r.addedNodes).some(isEl) || Array.from(r.removedNodes).some(isEl))) { follow(); run(); } });
  added.observe(root, { childList: true, subtree: true });
  return () => { added.disconnect(); sized.disconnect(); };
}
