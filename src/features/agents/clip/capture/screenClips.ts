"use client";
/**
 * 🎥 CLIPCAP: A SCREEN CLIP FROM THE HELPER'S KEY, AS A CHIP J CAN PUT IN A PROMPT (J, 8 Dec 2026: "a helper short cut
 * ... to take short high quality and high framerate video ... of short clips to show what i want movement to be
 * inspired by for iterations").
 *
 * Ctrl+Alt+C on the PC records a clip (helper/clip/). While the 📎 CLIP strip is on the page this asks the Helper for
 * its clips (GET /clips), and each new one lands in the strip as a pick, ticked for the next message like any pick:
 * its picture is the clip's contact sheet (six frames, left to right then down) and its words say how long it is and
 * where the whole .mp4 is on the PC, so the chat can read more of it.
 *
 * Only clips made while the page is open, or in the few minutes before, come in: an old clip is not pushed into a
 * new prompt.
 */
import { HELPER_ORIGIN } from "../../context";
import { useClip, type ClipPick } from "../clip";
import { SCREEN_CLIPS, clipWords, freshClips, pickIdOf, type ScreenClip } from "./clipList";

export { SCREEN_CLIPS, clipWords, freshClips, pickIdOf, type ScreenClip };

const asBase64 = async (r: Response) => {
  const bytes = new Uint8Array(await r.arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

async function bringIn(c: ScreenClip) {
  const r = await fetch(`${HELPER_ORIGIN}/clips/${encodeURIComponent(c.name)}.jpg`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!r.ok) return;
  const data = await asBase64(r);
  const pick: ClipPick = { id: pickIdOf(c.name), name: clipWords(c), w: c.w, h: c.h, pic: { mime: "image/jpeg", data }, state: "ready", ticked: true, missing: [] };
  useClip.setState((s) => ({ picks: [pick, ...s.picks.filter((p) => p.id !== pick.id)] }));
}

let watchers = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
const seen = new Set<string>();
let since = 0;

async function look() {
  timer = null;
  let next: number = SCREEN_CLIPS.awayMs;
  try {
    const r = await fetch(`${HELPER_ORIGIN}/clips`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (r.ok) {
      const j = (await r.json()) as { ok?: boolean; clips?: ScreenClip[] };
      if (j.ok && Array.isArray(j.clips)) {
        next = SCREEN_CLIPS.everyMs;
        for (const c of freshClips(j.clips, since, seen)) { seen.add(c.name); await bringIn(c); }
      }
    }
  } catch { /* no Helper on this PC, or it is starting: ask again later */ }
  if (watchers > 0) timer = setTimeout(() => void look(), next);
}

/** Watch the Helper's clips while a strip is on the page. */
export function watchScreenClips(): () => void {
  if (++watchers === 1) {
    if (!since) since = Date.now() - SCREEN_CLIPS.recentMs;
    void look();
  }
  return () => { if (--watchers === 0 && timer) { clearTimeout(timer); timer = null; } };
}
