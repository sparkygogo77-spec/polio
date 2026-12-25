"use client";
/**
 * 🎨 NEONICONS (J, 10 Dec: "generate a new round of icons through neon ( we should get used to using it) … when i select
 * one i should get other variations"): the icon library's line to Neon.
 *
 * Neon is Gemini on J's own plan, driven by the Polio Helper in a Brave window (🍌 NANOLINK, helper/server/nanolink.ts):
 *   ask      POST /ext/nano/make {prompt, fresh, pictures}: a new round for a slot, or variations of one icon (its picture
 *            goes with the words); the ask is kept on this PC, so a closed tab picks it up again;
 *   watch    GET /ext/nano every few seconds while an ask is open: its step shows on the waiting tiles;
 *   land     the pictures Neon made (GET /ext/nano/pic) are cut into single icons (`neonSheet.ts`), each a 128 px PNG with
 *            the background lifted out, and go on the shelf (`iconRules.ts` landRound), kept in localStorage.
 * Rules: iconRules.ts (readNeon, landRound, neonPrompt). The shelf lives in the library's store (chosen.tsx).
 */
import { HELPER_ORIGIN } from "../context";
import { shownInterval } from "@/core/lib/atRest";
import { NEON_KEY, SLOTS, landRound, neonPrompt, readNeon, type NeonAsk, type NeonShelf, type Option, type SlotId } from "./iconRules";
import { backgroundOf, cutSheet, liftBackground } from "./neonSheet";

export const ICON_PX = 128;
type Run = { id: string; state: "waiting" | "working" | "done" | "failed"; step?: string; pictures: string[]; error?: string; text?: string };
type Hooks = { get: () => NeonShelf; set: (s: NeonShelf) => void; inUse: () => string[] };
let hooks: Hooks | null = null;
let timer: number | null = null;
const landing = new Set<string>();

export function readKept(): NeonShelf { try { return readNeon(window.localStorage.getItem(NEON_KEY)); } catch { return { icons: [], asks: [] }; } }
function keep(s: NeonShelf) {
  hooks?.set(s);
  try { window.localStorage.setItem(NEON_KEY, JSON.stringify(s)); }
  catch { /* full: drop the oldest half of the unused icons and try once more */
    const used = hooks?.inUse() ?? [];
    const spare = s.icons.filter((i) => !used.includes(i.id));
    const drop = new Set(spare.slice(0, Math.ceil(spare.length / 2)).map((i) => i.id));
    const smaller = { ...s, icons: s.icons.filter((i) => !drop.has(i.id)) };
    hooks?.set(smaller);
    try { window.localStorage.setItem(NEON_KEY, JSON.stringify(smaller)); } catch { /* kept for this page only */ }
  }
}

async function call(path: string, body?: unknown, waitMs = 20_000): Promise<Record<string, unknown> & { ok?: boolean; error?: string }> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), waitMs);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/ext/nano${path}`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal } : { cache: "no-store", signal: stop.signal });
    const j = await r.json().catch(() => null);
    if (!j) return { ok: false, error: r.status === 404 ? "the Helper on this PC is older than this Builder: press Update Polio Helper" : `the Helper answered ${r.status}` };
    return j;
  } catch { return { ok: false, error: stop.signal.aborted ? "the Helper took too long" : "the Polio Helper isn't answering on this PC" }; } finally { clearTimeout(t); }
}

/** A picture as base64 PNG for Neon: a Neon icon as it is kept, a drawn file or an emoji drawn onto a canvas. */
async function pictureOf(o: Option): Promise<{ mime: string; data: string } | null> {
  if (o.kind === "neon") return { mime: "image/png", data: o.src.slice(o.src.indexOf(",") + 1) };
  if (o.kind === "built") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = "#0b0b14"; g.fillRect(0, 0, 256, 256);
  if (o.kind === "emoji") { g.font = "190px serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(o.emoji, 128, 140); }
  else {
    const img = new Image();
    img.src = o.file;
    try { await img.decode(); } catch { return null; }
    g.drawImage(img, 28, 28, 200, 200);
  }
  const u = c.toDataURL("image/png");
  return { mime: "image/png", data: u.slice(u.indexOf(",") + 1) };
}

/** Sends a round to Neon: six new icons for a slot, or (with `of`) six variations of that icon. Says what happened. */
export async function askNeon(slot: SlotId, of?: Option | null): Promise<{ ok: boolean; says: string }> {
  if (!hooks) return { ok: false, says: "The icon library is not ready yet." };
  const shelf = hooks.get();
  const ofId = of && of.kind === "neon" ? of.id : undefined;
  if (shelf.asks.some((a) => a.slot === slot && a.of === ofId && a.state !== "failed")) return { ok: false, says: "Neon is already drawing that round: it lands here when it is done." };
  const pic = of ? await pictureOf(of) : null;
  const name = SLOTS.find((s) => s.id === slot)!.name;
  const prompt = neonPrompt(slot, of && of.kind !== "built" && pic ? { name: of.kind === "emoji" ? `the emoji ${of.emoji}` : of.name } : null, of?.kind === "emoji" ? of.emoji : undefined);
  const j = await call("/make", { prompt, fresh: true, pictures: pic ? [pic] : [] }, 60_000);
  if (!j.ok || typeof j.id !== "string") return { ok: false, says: `Not sent to Neon: ${j.error ?? "no answer"}. Open 🍌 Nano Banana to start Neon's window.` };
  /* A Neon icon asked for variations is kept by id; any other option's variations come back as a new round of the slot. */
  const ask: NeonAsk = { run: j.id, slot, ...(ofId ? { of: ofId } : {}), at: new Date().toISOString(), state: "waiting" };
  keep({ ...hooks.get(), asks: [...hooks.get().asks.filter((a) => !(a.slot === slot && a.of === ofId)), ask] });
  watch();
  return { ok: true, says: ofId ? `Neon is drawing six variations of ${of!.name}: they show under it.` : `Neon is drawing a new round of six ${name} icons: they show first in the list.` };
}

/** Takes a failed ask off the shelf (J pressed it away, or asks again). */
export function dropAsk(run: string) { if (hooks) keep({ ...hooks.get(), asks: hooks.get().asks.filter((a) => a.run !== run) }); }

/** Cuts every picture of a finished run into icons (128 px PNG data, background lifted). */
async function cut(paths: readonly string[]): Promise<string[]> {
  const out: string[] = [];
  for (const p of paths) {
    const r = await fetch(`${HELPER_ORIGIN}/ext/nano/pic?p=${encodeURIComponent(p)}`, { cache: "no-store" }).catch(() => null);
    if (!r || !r.ok) continue;
    const bmp = await createImageBitmap(await r.blob()).catch(() => null);
    if (!bmp) continue;
    const big = document.createElement("canvas");
    let px: ImageData;
    try {
      const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
      const W = Math.max(1, Math.round(bmp.width * scale)), H = Math.max(1, Math.round(bmp.height * scale));
      big.width = W; big.height = H;
      const bg2 = big.getContext("2d", { willReadFrequently: true });
      if (!bg2) continue;
      bg2.drawImage(bmp, 0, 0, W, H);
      px = bg2.getImageData(0, 0, W, H);
    } finally { bmp.close(); }
    const bg = backgroundOf(px);
    for (const b of cutSheet(px).boxes) {
      const c = document.createElement("canvas"); c.width = c.height = ICON_PX;
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) continue;
      g.imageSmoothingQuality = "high";
      g.drawImage(big, b.x, b.y, b.w, b.h, 0, 0, ICON_PX, ICON_PX);
      const one = g.getImageData(0, 0, ICON_PX, ICON_PX);
      liftBackground(one, bg);
      g.putImageData(one, 0, 0);
      out.push(c.toDataURL("image/png"));
    }
  }
  return out;
}

/** One look at a time: a slow Helper is not asked again until it has answered (or run out its wait). */
let ticking = false;
async function tick() {
  if (ticking) return;
  ticking = true;
  try { await look(); } finally { ticking = false; }
}
async function look() {
  if (!hooks) return;
  const asks = hooks.get().asks.filter((a) => a.state !== "failed");
  if (!asks.length) { if (timer) clearInterval(timer); timer = null; return; }
  const j = await call("");
  if (!j.ok) return; /* the Helper is away: keep the asks, look again later */
  const runs = [j.now, ...((j.waiting as Run[]) ?? []), ...((j.runs as Run[]) ?? [])].filter(Boolean) as Run[];
  let shelf = hooks.get();
  for (const a of asks) {
    const r = runs.find((x) => x.id === a.run);
    const lost = !r && Date.now() - Date.parse(a.at) > 15 * 60_000;
    if (lost || r?.state === "failed") { shelf = { ...shelf, asks: shelf.asks.map((x) => (x.run === a.run ? { ...x, state: "failed" as const, error: lost ? "Neon's run is no longer in the Helper's list" : r?.error ?? "Neon could not make it" } : x)) }; continue; }
    if (!r) continue;
    if (r.state !== "done") { if (r.state !== a.state || r.step !== a.step) shelf = { ...shelf, asks: shelf.asks.map((x) => (x.run === a.run ? { ...x, state: r.state as "waiting" | "working", ...(r.step ? { step: r.step } : {}) } : x)) }; continue; }
    if (landing.has(a.run)) continue;
    landing.add(a.run);
    void cut(r.pictures ?? []).then((srcs) => {
      if (!hooks) return;
      if (!srcs.length) keep({ ...hooks.get(), asks: hooks.get().asks.map((x) => (x.run === a.run ? { ...x, state: "failed" as const, error: r.pictures?.length ? "the pictures would not open" : "Neon answered in words only" } : x)) });
      else keep(landRound(hooks.get(), a.run, srcs, new Date().toISOString(), hooks.inUse()));
    }).finally(() => landing.delete(a.run));
  }
  if (shelf !== hooks.get()) keep(shelf);
}

function watch() { if (!timer && typeof window !== "undefined") { timer = shownInterval(() => void tick(), 2500); void tick(); } }

/** Starts the line once per page: the shelf from this PC, and watching any ask still open. */
export function startNeon(h: Hooks) {
  if (hooks) return;
  hooks = h;
  h.set(readKept());
  window.addEventListener("storage", (e) => { if (e.key === NEON_KEY) h.set(readNeon(e.newValue)); });
  if (h.get().asks.some((a) => a.state !== "failed")) watch();
}
