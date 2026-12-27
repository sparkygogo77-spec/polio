/**
 * Small pieces the Heart, Circuits, Faults and OC Map stages share. No DOM, React or Three.js import, so Node tests load it directly.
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

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The camera shape for a view, and the setViewOffset arguments; no offset means use the whole view. */
export interface ViewFrame {
  aspect: number;
  offset: [fullWidth: number, fullHeight: number, x: number, y: number, width: number, height: number] | null;
}

/** Less room than this between the panels is not worth framing for. */
const MIN_FREE_W = 160;
const MIN_FREE_H = 120;

/**
 * Frame the 3D view for the space its panels leave free: the camera target lands in the middle of `free`, while the
 * picture still covers the full view behind the panels. Without a usable free rectangle, the full view.
 */
export function frameView(full: { w: number; h: number }, free: Rect | null): ViewFrame {
  if (free) {
    // A rectangle measured before a resize can stick out of the new view.
    const x = Math.max(0, free.x);
    const y = Math.max(0, free.y);
    const w = Math.min(full.w, free.x + free.w) - x;
    const h = Math.min(full.h, free.y + free.h) - y;
    if (w >= MIN_FREE_W && h >= MIN_FREE_H) return { aspect: w / h, offset: [w, h, -x, -y, full.w, full.h] };
  }
  return { aspect: full.w / full.h, offset: null };
}

export function sameRect(a: Rect | null, b: Rect | null): boolean {
  return a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h);
}

interface FramedCamera {
  aspect: number;
  setViewOffset(...args: NonNullable<ViewFrame["offset"]>): void;
  clearViewOffset(): void;
  updateProjectionMatrix(): void;
}

export function applyFrame(camera: FramedCamera, frame: ViewFrame): void {
  camera.aspect = frame.aspect;
  if (frame.offset) camera.setViewOffset(...frame.offset);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}

/** How many times further back to stand when the view is narrower than the shape a preset was framed for. */
export function stepBack(framedAspect: number, aspect: number): number {
  return Math.max(1, framedAspect / aspect);
}
