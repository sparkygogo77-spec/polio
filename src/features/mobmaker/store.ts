"use client";
/** 🧬 MOBMAKER: whether the New mob console is open (Home → Lanterns → New → Mob), and the Helper calls it makes. */
import { create } from "zustand";
import { closePage, openPage } from "@/core/shell/workspacePages";
import { leaveHome } from "@/features/home/store";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { checkStart, mobBrief, type MobStart } from "./mobBrief";
import { checkResize, type SizeBox } from "./sizeBox";

export const useMobMaker = create<{ open: boolean; /** 🏠 HOMEHUB3: the sizing box the console was opened with ("New model this size"). */ size: SizeBox | null }>()(() => ({ open: false, size: null }));
/* 🧺 LEFTOVERS: Home → New → Mob opens the console as a workspace tab (`/mob`, `index.ts`); Home steps aside for it. */
export const openMobMaker = (open = true, size?: SizeBox | null) => { if (size !== undefined) useMobMaker.setState({ size }); if (!open) { useMobMaker.setState({ open }); closePage("/mob"); return; } leaveHome(); setTimeout(() => openPage("/mob", "🧬 New mob"), 0); };

export type Sent = { ok: true; code: string; brief: string; via: "helper" | "press"; /** A sizing box was sent and this Helper is too old to write it for Blender. */ sizeLost?: boolean } | { ok: false; says: string };

async function post(path: string, body: unknown, ms = 15000): Promise<{ status: number; j: Record<string, unknown> | null } | null> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), ms);
  try {
    const r = await fetch(`${HELPER_ORIGIN}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    return { status: r.status, j: (await r.json().catch(() => null)) as Record<string, unknown> | null };
  } catch { return null; } finally { clearTimeout(timer); }
}

/**
 * Start: the Helper writes the brief, J's pictures, choices.json and a `new-mob` press. A Helper from before 🧬
 * MOBMAKER (no /mobmaker door) gets the whole brief as a new-chat press instead (pictures stay here then).
 */
export async function startMob(body: Omit<MobStart, "code"> & { refs: string[] }): Promise<Sent> {
  const c = checkStart(body);
  if (!c.ok) return { ok: false, says: c.error };
  const r = await post("/mobmaker/start", body);
  if (!r) return { ok: false, says: "Not sent: the Helper isn't running on this PC." };
  if (r.status === 200 && r.j?.ok) return { ok: true, code: String(r.j.code), brief: String(r.j.brief), via: "helper", ...(c.start.size && r.j.size !== true ? { sizeLost: true } : {}) };
  if (r.status === 404 || r.status === 405) {
    const text = `New mob from the 🧬 MOBMAKER console (this Helper cannot write the brief yet; ${body.refs.length ? `${body.refs.length} pictures were not sent` : "no pictures"}). Write it to handovers/open/${c.start.code.toLowerCase()}-brief.md and start a modelling chat:\n\n${mobBrief(c.start)}`;
    const p = await post("/lanes/press", { kind: "new-chat", target: "new-mob", text });
    if (p?.status === 200 && p.j?.ok !== false) return { ok: true, code: c.start.code, brief: `open/${c.start.code.toLowerCase()}-brief.md`, via: "press" };
    return { ok: false, says: `Not sent: ${String(p?.j?.error ?? "the Helper refused it")}.` };
  }
  return { ok: false, says: `Not sent: ${String(r.j?.error ?? `the Helper answered ${r.status}`)}.` };
}

/** 🏠 HOMEHUB4: the sizing box for a model that already exists: the Helper writes its resize brief and Blender script. */
export async function resizeModel(model: { id: string; name: string }, size: SizeBox): Promise<Sent> {
  const body = { model: model.name, id: model.id, size };
  const c = checkResize(body);
  if (!c.ok) return { ok: false, says: `Not sent: ${c.error}.` };
  const r = await post("/mobmaker/resize", body);
  if (!r) return { ok: false, says: "Not sent: the Helper isn't running on this PC." };
  if (r.status === 200 && r.j?.ok) return { ok: true, code: String(r.j.code), brief: String(r.j.brief), via: "helper" };
  if (r.status === 404 || r.status === 405) return { ok: false, says: "Not sent: this Helper is older and cannot resize a model yet. Double-click Update Polio Helper, then press it again." };
  return { ok: false, says: `Not sent: ${String(r.j?.error ?? `the Helper answered ${r.status}`)}.` };
}

/** J's click or line on a waiting pick. "" when it went. */
export async function answerPick(lane: string, id: string, option: string | null, text: string): Promise<string> {
  const r = await post("/mobmaker/answer", { lane, id, option, text }, 5000);
  if (!r) return "Not sent: the Helper isn't running.";
  return r.status === 200 && r.j?.ok ? "" : `Not sent: ${String(r.j?.error ?? r.status)}.`;
}

/** Shrinks a picture to at most 1600 px on its long side, as webp, so it travels small. */
export async function shrinkPicture(file: Blob): Promise<string> {
  const bmp = await createImageBitmap(file);
  let c: HTMLCanvasElement;
  try {
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const g = c.getContext("2d");
    if (!g) throw new Error("Could not shrink the picture: this browser gave no 2D canvas.");
    g.drawImage(bmp, 0, 0, c.width, c.height);
  } finally { bmp.close(); }
  return c.toDataURL("image/webp", 0.85);
}

/** The four commonest colours of a picture (coarse buckets, then each bucket's average). */
export async function coloursOf(dataUrl: string): Promise<string[]> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = 48; c.height = 48;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return [];
  g.drawImage(img, 0, 0, 48, 48);
  const px = g.getImageData(0, 0, 48, 48).data;
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3]! < 128) continue;
    const k = ((px[i]! >> 5) << 6) | ((px[i + 1]! >> 5) << 3) | (px[i + 2]! >> 5);
    const b = buckets.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
    b.n++; b.r += px[i]!; b.g += px[i + 1]!; b.b += px[i + 2]!;
    buckets.set(k, b);
  }
  const hex = (v: number) => Math.round(v).toString(16).padStart(2, "0");
  return [...buckets.values()].sort((a, b) => b.n - a.n).slice(0, 4).map((b) => `#${hex(b.r / b.n)}${hex(b.g / b.n)}${hex(b.b / b.n)}`);
}
