"use client";
/**
 * 📡 FEEDIN: where the Feed reads from and where Save answer writes.
 *
 * - On the PC the Helper answers: the feed is the Builder's own lanes read (`agents/feed.ts`), pictures come through
 *   its picture door and models through its Lanterns project, and a Save answer goes to `/lanes/press` and
 *   `/lanes/answer` (the doors the C-Panel and the model view use).
 * - Anywhere else (the laptop) there is no Helper: the PC's Helper keeps a snapshot on a private branch of the private
 *   Polio repository, read here with the GitHub key from Keys; a Save answer leaves a pick file on its own branch,
 *   and the PC's Helper turns it into the same presses within about a minute (helper/server/feedSnapshot.ts).
 */
import { create } from "zustand";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { readLanes, useLive } from "@/features/agents/feed";
import { pictureUrl } from "@/features/agents/lanes";
import { modelTake } from "@/features/agents/shownOption";
import { heldKeys, keysReady } from "@/features/keys/store";
import { leaveHome } from "@/features/home/store";
import { feedItems, pickFileName, PICKS_BRANCH, SNAPSHOT_BRANCH, SNAPSHOT_REPO, writesFor, type FeedItem, type FeedState, type LaptopPick, type Snapshot } from "./feedData";
import { openModel as openWorkspaceModel } from "@/features/models/float/open";

const API = "https://api.github.com";
const SENT_KEY = "polio.feed.sent";

type Snap = { state: FeedState; snap: Snapshot | null; sent: Record<string, string> };
const readSent = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(SENT_KEY) ?? "{}") ?? {}; } catch { return {}; } };
export const useSnap = create<Snap>()(() => ({ state: { from: "none", why: "reading" }, snap: null, sent: typeof window === "undefined" ? {} : readSent() }));

const token = () => heldKeys(["GITHUB_TOKEN"]).GITHUB_TOKEN ?? "";
const gh = (t: string, accept = "application/vnd.github.raw+json") => ({ authorization: `Bearer ${t}`, accept, "x-github-api-version": "2022-11-28" });
const fileUrl = (path: string, ref: string) => `${API}/repos/${SNAPSHOT_REPO}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${ref}`;

let reading: Promise<void> | null = null;
/** Read the snapshot (only when the Helper is not answering). */
export function readSnapshot(): Promise<void> {
  return (reading ??= (async () => {
    await keysReady().catch(() => undefined);
    const t = token();
    if (!t) { useSnap.setState({ state: { from: "none", why: "no-helper-no-key" } }); return; }
    try {
      const r = await fetch(fileUrl("feed.json", SNAPSHOT_BRANCH), { headers: gh(t), cache: "no-store" });
      if (r.status === 401 || r.status === 403) { useSnap.setState({ state: { from: "none", why: "key-refused" } }); return; }
      if (r.status === 404) { useSnap.setState({ state: { from: "none", why: "no-snapshot" } }); return; }
      if (!r.ok) { useSnap.setState({ state: { from: "none", why: "error", detail: `GitHub said ${r.status}` } }); return; }
      const snap = (await r.json()) as Snapshot;
      if (!snap || !Array.isArray(snap.items)) { useSnap.setState({ state: { from: "none", why: "error", detail: "the snapshot file is not a feed" } }); return; }
      useSnap.setState({ snap, state: { from: "snapshot", at: snap.at } });
    } catch (e) {
      useSnap.setState({ state: { from: "none", why: "error", detail: (e as Error).message || "no network" } });
    }
  })().finally(() => { reading = null; }));
}

const blobs = new Map<string, Promise<string>>();
/** A file on the snapshot branch as a blob: address (pictures and models), read once per page. "" when it cannot be read. */
export function snapFile(path: string, type: string): Promise<string> {
  let p = blobs.get(path);
  if (!p) {
    p = (async () => {
      const t = token();
      if (!t) return "";
      const r = await fetch(fileUrl(path, SNAPSHOT_BRANCH), { headers: gh(t), cache: "force-cache" }).catch(() => null);
      if (!r?.ok) return "";
      return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type }));
    })();
    blobs.set(path, p);
  }
  return p;
}

/** The Feed now: from the PC when the Helper answers, else the snapshot. */
export function useFeed(): { items: FeedItem[]; state: FeedState; creatures: Snapshot["creatures"]; base: string } {
  const lanes = useLive((s) => s.lanes);
  const snap = useSnap();
  if (lanes.feed) return { items: feedItems(lanes.feed as never), state: { from: "pc", at: lanes.readAt }, creatures: [], base: lanes.base };
  return { items: snap.snap?.items ?? [], state: snap.state, creatures: snap.snap?.creatures ?? [], base: "" };
}

/** Ask the Helper first; when it does not answer (asked and nothing came), read the snapshot. */
export async function refreshFeed(): Promise<void> {
  await readLanes();
  if (!useLive.getState().lanes.feed) await readSnapshot();
}

/** An option's picture address on the PC (the Helper's picture door), or its branch path in a snapshot. */
export const pcPicture = (base: string, p: string) => (base && p ? pictureUrl(base, p) : "");
/** An option's model on the PC: the Helper's Lanterns project, when the take is there. */
export const pcModel = (glb: string) => modelTake({ glb }, HELPER_ORIGIN);

type FloatHook = { view?: (m: { name: string; url: string; project: { id: string; name: string; colour: string }; ext: "glb" | "blend" }) => void };
/** Open a model in the Builder's model view (its moves list is there), as the mod page's tiles do. */
export function openModel(name: string, url: string, colour: string) {
  leaveHome(() => {
    const view = (window as unknown as { __floatModels?: FloatHook }).__floatModels?.view;
    if (view) view({ name, url, project: { id: "models:lanterns", name: "Lanterns", colour }, ext: "glb" });
    else openWorkspaceModel({ name: name, url: url });
  });
}

function markSent(id: string) {
  const sent = { ...useSnap.getState().sent, [id]: new Date().toISOString() };
  useSnap.setState({ sent });
  try { localStorage.setItem(SENT_KEY, JSON.stringify(sent)); } catch { /* this visit */ }
}

/* 🎚 RATESEND: a round he took back is not sent any more. */
if (typeof window !== "undefined") window.addEventListener("polio:took-back", (e) => {
  const sent = { ...useSnap.getState().sent };
  delete sent[(e as CustomEvent<string>).detail];
  useSnap.setState({ sent });
  try { localStorage.setItem(SENT_KEY, JSON.stringify(sent)); } catch { /* this visit */ }
});

/** Save answer. "" when it went; otherwise the plain reason it did not. */
export async function saveAnswer(item: FeedItem, picks: string[], note: string, from: FeedState["from"]): Promise<string> {
  const writes = writesFor(item, picks, note);
  if (!writes.length) return "Pick at least one, or write a note.";
  if (from === "pc") {
    for (const w of writes) {
      try {
        const r = await fetch(`${HELPER_ORIGIN}${w.path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(w.body), cache: "no-store" });
        if (!r.ok) { const j = (await r.json().catch(() => null)) as { error?: string } | null; return j?.error ?? `The Helper said ${r.status}`; }
      } catch { return "Not saved: Polio Helper stopped answering. Start it and press Save answer again."; }
    }
    markSent(item.id); void readLanes(); return "";
  }
  const t = token();
  if (!t) return "Not saved: put your GitHub key in Keys first (it carries the pick to your PC).";
  const at = Date.now();
  const pick: LaptopPick = { item, picks, note: note.trim(), at: new Date(at).toISOString() };
  const content = btoa(unescape(encodeURIComponent(JSON.stringify(pick))));
  try {
    const r = await fetch(`${API}/repos/${SNAPSHOT_REPO}/contents/${pickFileName(item.id, at)}`, {
      method: "PUT", headers: { ...gh(t, "application/vnd.github+json"), "content-type": "application/json" },
      body: JSON.stringify({ message: `Feed pick: ${item.id}`, content, branch: PICKS_BRANCH }),
    });
    if (r.status === 404 || r.status === 422) return "Not saved: your PC has not made the picks branch yet. Start the new Polio Helper on the PC once.";
    if (!r.ok) return `Not saved: GitHub said ${r.status}.`;
  } catch (e) { return `Not saved: ${(e as Error).message || "no network"}.`; }
  markSent(item.id); return "";
}
