/**
 * Small pieces the Heart, Faults and OC Map stages share. No DOM, React or Three.js import, so Node tests load it directly.
 */

interface SceneNode {
  visible: boolean;
  parent: SceneNode | null;
}

/** Three.js raycasts straight through `visible = false`: a part is only on show when it AND everything it hangs from is. */
export function isShownInScene(node: SceneNode | null): boolean {
  for (let at = node; at; at = at.parent) {
    if (!at.visible) return false;
  }
  return true;
}

/** Where a pointer label goes so all of it stays inside its host, whatever the host's size. */
export function placeTooltip(
  pointer: { x: number; y: number },
  tip: { width: number; height: number },
  host: { width: number; height: number },
  margin = 8,
): { left: number; top: number } {
  const fit = (at: number, size: number, room: number) =>
    Math.max(margin, Math.min(at, room - size - margin));
  return {
    left: fit(pointer.x + 14, tip.width, host.width),
    top: fit(pointer.y - 12, tip.height, host.height),
  };
}

export interface LatestTicket {
  signal: AbortSignal;
  /** False once a newer request started or this one was cancelled: its answer must then change nothing. */
  isCurrent: () => boolean;
}

/** One request at a time: starting another (or cancelling) aborts the last one and makes its late answer worthless. */
export function createLatestRequest(): { start: () => LatestTicket; cancel: () => void } {
  let requestNumber = 0;
  let controller: AbortController | null = null;
  const cancel = () => {
    requestNumber++;
    controller?.abort();
    controller = null;
  };
  return {
    start() {
      cancel();
      const mine = requestNumber;
      controller = new AbortController();
      return { signal: controller.signal, isCurrent: () => mine === requestNumber };
    },
    cancel,
  };
}
