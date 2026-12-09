"use client";
/** 🔲 DRAWBOX: where the boxes were drawn, the look under a point, one picture of the screen with the boxes, and the Send. */
import { shootBoard } from "@/features/agents/shot";
import { canvasesIn } from "@/features/markup/canvasShots";
import { boardFrame, toPage } from "@/features/markup/register";
import { postPress } from "@/features/markup/MarkupLayer";
import { fallbackOf, ordered, pressOf, radiusOf, type DBox, type Look, type Under, type Where } from "./boxes";

export const OURS = "[data-drawbox-layer], [data-markup-layer], [data-markup-slot], [data-markup-dock]";

/** What is under a point, ours left out. */
export function under(x: number, y: number): Element | null {
  return document.elementsFromPoint(x, y).find((el) => !el.closest(OURS)) ?? null;
}

const alphaOf = (c: string) => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return c === "transparent" ? 0 : 1; const p = m[1]!.split(/[,/ ]+/).filter(Boolean); return p.length > 3 ? Number(p[3]) : 1; };
const opaque = (c: string) => `rgb(${(/rgba?\(([^)]+)\)/.exec(c)?.[1] ?? "20,16,32").split(/[,/ ]+/).filter(Boolean).slice(0, 3).join(",")})`;

/** The look of the surrounding panel: its fill (the first one that is not see-through, walking out), its edge and its text. */
export function lookAt(x: number, y: number): Look {
  let el: Element | null = under(x, y);
  let fill = "", edge = "", ink = "";
  for (let i = 0; el && i < 30; i++, el = el.parentElement) {
    const s = getComputedStyle(el);
    if (!ink && s.color) ink = s.color;
    if (!edge && parseFloat(s.borderTopWidth) > 0 && alphaOf(s.borderTopColor) > 0.05) edge = s.borderTopColor;
    if (!fill && alphaOf(s.backgroundColor) > 0.2) fill = opaque(s.backgroundColor);
    if (fill && edge) break;
  }
  return { fill: fill || "rgb(20,16,32)", edge: edge || "rgba(255,255,255,.28)", ink: ink || "rgb(246,241,255)" };
}

export function underOf(x: number, y: number): Under | undefined {
  const el = under(x, y);
  if (!el) return undefined;
  const named = el.closest("[aria-label], [title], [data-panel], [data-workspace-page]");
  const attr = [...(named ?? el).attributes].find((a) => a.name.startsWith("data-"))?.name;
  const name = named?.getAttribute("aria-label") || named?.getAttribute("title") || undefined;
  const text = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60) || undefined;
  return { tag: el.tagName.toLowerCase(), ...(name ? { name: name.slice(0, 80) } : {}), ...(attr ? { attr } : {}), ...(text ? { text } : {}) };
}

/** Which surface the first box was drawn on: the sandbox (a model's box), the board (the site being built) or the Builder. */
export function whereOf(boxes: readonly DBox[]): Where {
  const top = ordered(boxes)[0];
  const page = window.location.pathname;
  if (!top) return { surface: "builder", page };
  const cx = top.x + top.w / 2, cy = top.y + top.h / 2;
  const el = under(cx, cy);
  const ws = el?.closest<HTMLElement>("[data-workspace-page]");
  const owner = el?.closest<HTMLElement>("[data-workspace-owner]")?.dataset.workspaceOwner;
  const sandbox = el?.closest("[data-float-model], [data-sandbox-strip], [data-model-board-markup]");
  const f = boardFrame();
  const onBoard = !!f && cx >= f.rect.left && cx <= f.rect.right && cy >= f.rect.top && cy <= f.rect.bottom;
  const panelEl = el?.closest("[aria-label], [data-panel]");
  const panel = panelEl?.getAttribute("aria-label") || panelEl?.getAttribute("data-panel") || undefined;
  return {
    surface: sandbox ? "sandbox" : onBoard ? "board" : "builder", page,
    ...(ws?.dataset.workspacePage ? { workspace: ws.dataset.workspacePage } : {}),
    ...(owner ? { owner } : {}),
    ...(panel ? { panel: panel.slice(0, 80) } : {}),
  };
}

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  if (typeof g.roundRect === "function") g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
}

/** One picture of the screen round the boxes: the board under them (when they are on it), any 3D view, then the boxes, numbered. */
export async function pictureOf(boxes: readonly DBox[]): Promise<{ mime: string; data: string } | null> {
  const list = ordered(boxes);
  if (!list.length) return null;
  const vw = window.innerWidth, vh = window.innerHeight;
  const x0 = Math.max(0, Math.min(...list.map((b) => b.x)) - 60), y0 = Math.max(0, Math.min(...list.map((b) => b.y)) - 60);
  const x1 = Math.min(vw, Math.max(...list.map((b) => b.x + b.w)) + 60), y1 = Math.min(vh, Math.max(...list.map((b) => b.y + b.h)) + 60);
  const area = { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
  const k = Math.min(1, 1200 / Math.max(area.w, area.h));
  const c = document.createElement("canvas");
  c.width = Math.round(area.w * k); c.height = Math.round(area.h * k);
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = "#0c0818"; g.fillRect(0, 0, c.width, c.height);
  const map = (x: number, y: number): [number, number] => [(x - area.x) * k, (y - area.y) * k];
  /* The board, where the area reaches it. */
  try {
    const f = boardFrame(), page = f ? toPage(area, f) : undefined;
    if (f && page) {
      const shot = await shootBoard({ x: Math.round(page.x), y: Math.round(page.y), w: Math.max(1, Math.round(page.w)), h: Math.max(1, Math.round(page.h)) }, 1200);
      const img = new Image(); img.src = `data:${shot.mime};base64,${shot.data}`; await img.decode();
      const [bx, by] = map(f.rect.left + shot.crop.x * f.scale, f.rect.top + shot.crop.y * f.scale);
      g.drawImage(img, bx, by, shot.crop.w * f.scale * k, shot.crop.h * f.scale * k);
    }
  } catch { /* the boxes alone */ }
  try {
    for (const v of await canvasesIn(area)) {
      const img = new Image(); img.src = v.url; await img.decode();
      const [x, y] = map(v.rect.left, v.rect.top);
      g.drawImage(img, x, y, v.rect.width * k, v.rect.height * k);
    }
  } catch { /* no 3D view */ }
  list.forEach((b, i) => {
    const [x, y] = map(b.x, b.y);
    g.save();
    rr(g, x, y, b.w * k, b.h * k, radiusOf(b) * k);
    g.globalAlpha = 0.55; g.fillStyle = b.look.fill; g.fill(); g.globalAlpha = 1;
    g.lineWidth = 2; g.strokeStyle = "#ffcf4a"; g.setLineDash([7, 4]); g.stroke();
    g.setLineDash([]); g.font = "700 12px ui-monospace, monospace"; g.fillStyle = "#ffcf4a";
    g.fillText(`${i + 1}${b.prompt.trim() ? ` ${b.prompt.trim().slice(0, 48)}` : ""}`, x + 5, y + 15);
    g.restore();
  });
  const m = /^data:(image\/(?:webp|png|jpeg));base64,(.+)$/.exec(c.toDataURL("image/webp", 0.8));
  return m ? { mime: m[1]!, data: m[2]! } : null;
}

/** Send the boxes as one `drawbox` press; a Helper that does not know it yet gets them as a Mark up of areas. Returns "" when saved. */
export async function sendBoxes(boxes: readonly DBox[], note = ""): Promise<string> {
  const press = pressOf(boxes, whereOf(boxes), { w: window.innerWidth, h: window.innerHeight }, note, await pictureOf(boxes));
  const r = await postPress(press);
  if (r && /does not know the press/.test(r)) return postPress(fallbackOf(press));
  return r;
}
