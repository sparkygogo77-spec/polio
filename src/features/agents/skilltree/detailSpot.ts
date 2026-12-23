export const DETAIL_W = 300, DETAIL_H = 360;
type Box = { left: number; top: number; right: number; bottom: number };
/**
 * Where an open kit's box stands, from its node's middle: on the roomier side of the node when that side holds a readable
 * box, else over the node; always whole inside the stage (clear of the keys at its top right), its own scroll for the rest.
 */
export function detailSpot(stage: Box, node: Box, up: boolean): { left: number; top?: number; bottom?: number; width: number; maxHeight: number } {
  const TOP = 44, PAD = 8, GAP = 8;
  const width = Math.min(DETAIL_W, stage.right - stage.left - 2 * PAD), mid = (node.left + node.right) / 2;
  const left = Math.max(stage.left + PAD, Math.min(mid - width / 2, stage.right - PAD - width)) - node.left;
  const over = node.top - GAP - stage.top - TOP, under = stage.bottom - PAD - node.bottom - GAP;
  const above = up ? over >= Math.min(DETAIL_H, under) : over > under && under < DETAIL_H, room = above ? over : under;
  if (room >= 200) return { left, width, maxHeight: Math.min(DETAIL_H, room), ...(above ? { bottom: node.bottom - node.top + GAP } : { top: node.bottom - node.top + GAP }) };
  const maxHeight = Math.max(80, Math.min(DETAIL_H, stage.bottom - PAD - stage.top - TOP));
  return { left, width, maxHeight, top: Math.max(stage.top + TOP, Math.min(node.bottom + GAP, stage.bottom - PAD - maxHeight)) - node.top };
}
