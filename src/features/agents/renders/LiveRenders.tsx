"use client";
/**
 * 🎬 LIVE RENDERS (J, 1 Dec: "can you make the render live viewable and happening through the helper visually into my
 * builder workspace?"): a workspace tile with one card per running Blender job a modelling chat started: the newest
 * frame or preview it wrote, the chat (emoji, code word, its coordinator's colour), what it is making, frame n of m
 * and minutes. Data: the Helper's GET /lanes/renders and /lanes/renders/<LANE>.png (helper/server/renders.ts).
 *
 * Cost: closed (or its tab not in front), it reads nothing. Open with nothing running, one small question every 15 s. While a job runs, twice a
 * second, and the picture is fetched only when the job wrote a new one (its `v` moved). Hidden tab: nothing.
 *
 * Mounting: through 🪟 WORKSPACE4's host. The route `/renders` (agents/index.ts, `workspace: true`) opens it as a tab
 * beside the coordinator; the host draws its × (Esc never closes a page, J 1 Dec). It opens only when J asks (side nav
 * "Live renders", or the command), never by itself (J, 18 Nov: things open only on his press). While exactly one job
 * runs, the tab names that chat as its owner, so Mark up on it goes to the modelling chat.
 */
import * as React from "react";
import { create } from "zustand";
import { useWorkspaceOwner } from "@/core/shell/workspacePages";
import type { RouteProps } from "@/core/types";
import { HELPER_ORIGIN } from "../context";
import { useLive } from "../feed";
import type { LaneChat, LanesFeed } from "../lanes";
import { nextPoll, pictureOf, progressOf, rowsOf, shareOf, type RenderRow } from "./renderRows";

export const useLiveRenders = create<{ rows: RenderRow[]; readAt: number }>(() => ({ rows: [], readAt: 0 }));

async function readOnce(origin: string) {
  try {
    const r = await fetch(`${origin}/lanes/renders`, { cache: "no-store" });
    if (!r.ok) return;
    useLiveRenders.setState({ rows: rowsOf(await r.json()), readAt: Date.now() });
  } catch { /* no Helper: keep what we had, it goes stale and drops */ }
}

/** Polls while the tile is drawn (its tab in front) and the browser tab visible; quick only while something runs. */
function useRenderPoll(origin: string) {
  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null, gone = false;
    const step = async () => {
      if (gone) return;
      const visible = document.visibilityState !== "hidden";
      if (visible) await readOnce(origin);
      const wait = nextPoll(useLiveRenders.getState().rows, visible, true) ?? 2_000;
      if (!gone) timer = setTimeout(step, wait);
    };
    void step();
    const wake = () => { if (document.visibilityState !== "hidden" && timer) { clearTimeout(timer); void step(); } };
    document.addEventListener("visibilitychange", wake);
    return () => { gone = true; if (timer) clearTimeout(timer); document.removeEventListener("visibilitychange", wake); };
  }, [origin]);
}

/** The chat behind a lane code: its emoji, code word and its coordinator's colour. */
function chatOf(feed: LanesFeed | null, lane: string): { chat: LaneChat | null; colour: string } {
  for (const c of feed?.coordinators ?? []) for (const x of c.chats ?? []) if ((x.code ?? x.name).toUpperCase() === lane && x.state !== "done") return { chat: x, colour: x.colour || (c as { colour?: string }).colour || (c.chats ?? []).find((k) => k.id === x.runBy)?.colour || "" };
  return { chat: null, colour: "" };
}

const RING: Record<string, string> = { green: "#22c55e", blue: "#3b82f6", yellow: "#eab308", red: "#ef4444", purple: "#a855f7", amber: "#f59e0b" };

function Card({ r, feed, origin }: { r: RenderRow; feed: LanesFeed | null; origin: string }) {
  const { chat, colour } = chatOf(feed, r.lane);
  const pic = pictureOf(origin, r);
  const share = shareOf(r);
  const ring = RING[colour] ?? "rgba(255,255,255,0.18)";
  return (
    <figure data-live-render={r.lane} className="m-0 flex flex-col overflow-hidden rounded-xl border bg-black/40" style={{ borderColor: ring }}>
      <div className="relative aspect-video w-full bg-black">
        {pic ? <img src={pic} alt={`${r.lane}: newest frame`} className="h-full w-full object-contain" draggable={false} /> : <div className="flex h-full items-center justify-center text-xs text-white/50">first frame on its way</div>}
        {share !== null && <div className="absolute bottom-0 left-0 h-1" style={{ width: `${Math.round(share * 100)}%`, background: ring }} />}
      </div>
      <figcaption className="flex flex-col gap-0.5 px-3 py-2 text-xs text-white/85">
        <span className="font-medium" title={colour ? `${colour} coordinator` : undefined}>{chat?.emoji ?? "🎬"} {r.lane}{colour ? <span className="ml-1 text-white/50">· {colour}</span> : null}</span>
        {r.what ? <span className="truncate text-white/70" title={r.what}>{r.what}</span> : null}
        <span data-live-render-progress className="text-white/55">{progressOf(r)}</span>
      </figcaption>
    </figure>
  );
}

/** The tile, drawn by the workspace host as the `/renders` page (the host's × closes it). */
export function LiveRenders({ origin = HELPER_ORIGIN }: { origin?: string }) {
  useRenderPoll(origin);
  const rows = useLiveRenders((s) => s.rows);
  const readAt = useLiveRenders((s) => s.readAt);
  const feed = useLive((s) => s.lanes.feed);
  const only = rows.length === 1 ? rows[0]! : null;
  const owner = only ? `${chatOf(feed, only.lane).chat?.emoji ?? "🎬"} ${only.lane}` : undefined;
  useWorkspaceOwner(owner, "Live renders");
  return (
    <section data-live-renders className="flex h-full min-h-0 flex-col gap-3 overflow-auto p-4 text-white">
      <h2 className="m-0 text-sm font-semibold">Live renders</h2>
      {rows.length ? (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
          {rows.map((r) => <Card key={r.lane} r={r} feed={feed} origin={origin} />)}
        </div>
      ) : (
        <p data-live-renders-empty className="m-0 text-xs text-white/55">{readAt ? "No Blender job is rendering right now. A modelling chat's job shows here as soon as it writes its first frame." : "Asking the Polio Helper…"}</p>
      )}
    </section>
  );
}

/** The `/renders` route's page. */
export function LiveRendersPage(_: RouteProps) { return <LiveRenders />; }
