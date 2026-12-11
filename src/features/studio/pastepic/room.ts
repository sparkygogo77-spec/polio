/** 🖼 PASTEPIC: the workspace's own pixels: the window without the top bar and the C-Panel's column. */
export type Room = { left: number; top: number; width: number; height: number };

export function roomNow(): Room {
  const vw = window.innerWidth, vh = window.innerHeight;
  let left = 0, right = vw;
  const p = document.querySelector("[data-agents-left]")?.getBoundingClientRect();
  if (p && p.width > 0 && p.height > 0) {
    if (p.left <= 8 && vw - p.right >= 360) left = Math.round(p.right);
    else if (p.right >= vw - 8 && p.left >= 360) right = Math.round(p.left);
  }
  /* The top bar keeps its pixels too: its keys (the coordinator's, Mark up, Home) stay in reach. */
  const bar = document.querySelector("[data-app-topbar]")?.getBoundingClientRect();
  const top = bar && bar.height > 0 && bar.top <= 4 && bar.bottom < vh / 3 ? Math.round(bar.bottom) : 0;
  return { left, top, width: right - left, height: vh - top };
}

/** Blank paper for Draw: the room less the editor's own padding, tool row and Gemini line. */
export const paperSize = (r: Room = roomNow()) => ({ w: Math.max(200, r.width - 24), h: Math.max(160, r.height - 24 - 120) });
