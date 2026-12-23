"use client";
/** 📱 PHONEBUILD: how the phone's pages read the PC and press on it. One small read every few seconds, only while shown. */
import * as React from "react";
import { create } from "zustand";
import { HELPER_ORIGIN } from "../../agents/context";
import { pollHelper } from "../../agents/since";
import { pictureUrl } from "../../agents/lanes";
import { homeOf, type HomeFeed } from "./homeFeed";
import { PC_OFF, SLOW_MS } from "../offline";

const READ_MS = 5000, /** a read this old is given up, so the next can start */ GIVE_UP_MS = 15_000;
type Now = { home: HomeFeed | null; /** "" while it answers. */ off: string; asked: boolean };
export const usePhone = create<Now>()(() => ({ home: null, off: "", asked: false }));

/** Through the phone's door the small feed; on the PC itself the Helper's whole one, cut the same way. */
let road: "door" | "helper" | null = null, last = "", reading: AbortController | null = null;
/** `again`: a Retry press: drop the read that hangs and ask anew. */
export async function readPhone(again = false): Promise<void> {
  if (reading && !again) return;
  reading?.abort();
  const mine = (reading = new AbortController()), signal = mine.signal;
  if (again) usePhone.setState({ off: "", asked: false });
  /* C123: an unreachable PC stays silent rather than refusing: say so after a few seconds, and keep listening for a slow one. */
  const slow = setTimeout(() => { if (reading === mine && !usePhone.getState().home) usePhone.setState({ off: PC_OFF }); }, SLOW_MS);
  const stop = setTimeout(() => mine.abort(), GIVE_UP_MS);
  try {
    if (road !== "helper") {
      const r = await fetch("/phone/home/feed", { cache: "no-cache", signal }).catch(() => null);
      if (r?.status === 401) { window.location.href = "/phone"; return; }
      if (r?.ok && /json/.test(r.headers.get("content-type") ?? "")) {
        road = "door";
        const text = await r.text();
        if (text !== last) { last = text; usePhone.setState({ home: (JSON.parse(text) as { home: HomeFeed }).home, off: "", asked: true }); } else usePhone.setState({ off: "", asked: true });
        return;
      }
      if (road === "door") throw new Error("off");
    }
    const r = await fetch(`${HELPER_ORIGIN}/lanes`, { cache: "no-store", signal });
    if (!r.ok) throw new Error("off");
    road = "helper";
    const j = (await r.json()) as { feed?: unknown; presses?: unknown[] };
    usePhone.setState({ home: homeOf(j.feed, Array.isArray(j.presses) ? j.presses : []), off: "", asked: true });
  } catch { if (reading === mine) usePhone.setState({ off: PC_OFF, asked: true }); } finally { clearTimeout(slow); clearTimeout(stop); if (reading === mine) reading = null; }
}
let feeds = 0, stopFeed: (() => void) | null = null;
export function usePhoneFeed(): Now {
  React.useEffect(() => {
    /* 🧯 C123: one timer however many parts read it; the last to leave drops the read on its way (and it says nothing of the PC). */
    if (++feeds === 1) stopFeed = pollHelper(async () => { await readPhone(); return !usePhone.getState().off; }, { every: READ_MS, max: 20_000, wait: GIVE_UP_MS + 1000 });
    return () => { if (--feeds > 0) return; stopFeed?.(); stopFeed = null; const mine = reading; reading = null; mine?.abort(); };
  }, []);
  return usePhone();
}

/** A press on the PC. "" when it landed, else why not. */
export async function press(path: string, body: Record<string, unknown>): Promise<string> {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20_000);
  try {
    const r = await fetch(`${HELPER_ORIGIN}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    return r.ok && j?.ok ? "" : `Not sent: ${j?.error ?? `your PC answered ${r.status}`}`;
  } catch { return "Not sent: your PC did not answer."; } finally { clearTimeout(t); }
}
export const fileUrl = (picture: string) => pictureUrl(`${HELPER_ORIGIN}/lanes/file`, picture);
export const modelUrl = (path: string, project = "lanterns") => `${HELPER_ORIGIN}/projects/model?project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`;

/* ---- word questions answered here, so they leave the list at once ---- */
const SENT = "polio.phone.sent";
const kept = (): string[] => { if (typeof window === "undefined") return []; try { const v = JSON.parse(localStorage.getItem(SENT) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
export const useAnswered = create<{ sent: string[] }>()(() => ({ sent: kept() }));
export function markAnswered(id: string) {
  const sent = [...useAnswered.getState().sent.filter((x) => x !== id), id].slice(-200);
  useAnswered.setState({ sent });
  try { localStorage.setItem(SENT, JSON.stringify(sent)); } catch { /* a private window: kept until the page closes */ }
}
