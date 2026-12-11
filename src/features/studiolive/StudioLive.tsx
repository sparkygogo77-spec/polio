"use client";
/**
 * 🎛 STUDIO (J, 10 Dec: "if i can see iterations and the agent looking at parts of model i want to see it in my builder,
 * i want terminals opened in my builder too so if the program does that and acts like a studio so be it").
 *
 * One workspace tab, two sides that never cover each other (two columns when wide, one under the other when narrow):
 *   Model      each modelling chat that made something today: its newest picture, live, with the part it is looking at
 *              outlined and named, and every iteration it made as a strip underneath (press one to hold it; Live goes
 *              back to following). Data: the Helper's GET /lanes/studio and its pictures (helper/server/studio.ts).
 *   Terminals  the Helper's own terminal page (GET /dock/term) in a frame: J's PowerShells in the Pleo folder or a
 *              work-* checkout, behind the dock's pairing, so no script on this page can type into them.
 *
 * Cost: hidden tab, nothing. While a chat works, one small question a second and a picture only when it changed.
 * Opens only when J asks (side nav "Studio", or the command). The tab is owned by the chat on show, so Mark up on it
 * goes to that modelling chat.
 */
import * as React from "react";
import { create } from "zustand";
import { useWorkspaceOwner } from "@/core/shell/workspacePages";
import type { RouteProps } from "@/core/types";
import { HELPER_ORIGIN } from "../agents/context";
import { useLive } from "../agents/feed";
import type { LaneChat, LanesFeed } from "../agents/lanes";
import { iterPicOf, lanesOf, nextPoll, pickLane, shownOf, stateOf, type StudioLane } from "./studioRows";

export const useStudioLive = create<{ lanes: StudioLane[]; readAt: number; missing: boolean }>(() => ({ lanes: [], readAt: 0, missing: false }));

async function readOnce(origin: string) {
  try {
    const r = await fetch(`${origin}/lanes/studio`, { cache: "no-store" });
    if (r.status === 404) { useStudioLive.setState({ missing: true, readAt: Date.now() }); return; }
    if (!r.ok) return;
    useStudioLive.setState({ lanes: lanesOf(await r.json()), readAt: Date.now(), missing: false });
  } catch { /* no Helper: keep what we had */ }
}

function useStudioPoll(origin: string) {
  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null, gone = false;
    const step = async () => {
      if (gone) return;
      const visible = document.visibilityState !== "hidden";
      if (visible) await readOnce(origin);
      const wait = nextPoll(useStudioLive.getState().lanes, visible) ?? 2_000;
      if (!gone) timer = setTimeout(step, wait);
    };
    void step();
    const wake = () => { if (document.visibilityState !== "hidden" && timer) { clearTimeout(timer); void step(); } };
    document.addEventListener("visibilitychange", wake);
    return () => { gone = true; if (timer) clearTimeout(timer); document.removeEventListener("visibilitychange", wake); };
  }, [origin]);
}

const RING: Record<string, string> = { green: "#22c55e", blue: "#3b82f6", yellow: "#eab308", red: "#ef4444", purple: "#a855f7", amber: "#f59e0b" };

/** The chat behind a lane code: its emoji and its coordinator's colour. */
function chatOf(feed: LanesFeed | null, lane: string): { chat: LaneChat | null; colour: string } {
  for (const c of feed?.coordinators ?? []) for (const x of c.chats ?? []) if ((x.code ?? x.name).toUpperCase() === lane) return { chat: x, colour: x.colour || (c as { colour?: string }).colour || "" };
  return { chat: null, colour: "" };
}

function ModelSide({ origin }: { origin: string }) {
  const lanes = useStudioLive((s) => s.lanes);
  const readAt = useStudioLive((s) => s.readAt);
  const missing = useStudioLive((s) => s.missing);
  const feed = useLive((s) => s.lanes.feed);
  const [picked, setPicked] = React.useState<string | null>(null);
  const [pinned, setPinned] = React.useState<number | null>(null);
  const lane = pickLane(lanes, picked);
  const { chat, colour } = lane ? chatOf(feed, lane.lane) : { chat: null, colour: "" };
  useWorkspaceOwner(lane ? `${chat?.emoji ?? "🎛"} ${lane.lane}` : undefined, "Studio");
  const strip = React.useRef<HTMLDivElement>(null);
  const lastN = lane?.iters.at(-1)?.n;
  React.useEffect(() => { if (pinned === null && strip.current) strip.current.scrollLeft = strip.current.scrollWidth; }, [lastN, pinned]);

  if (!lane) {
    return (
      <section data-studio-model className="flex min-h-0 flex-col gap-2 rounded-xl border border-white/10 bg-black/30 p-3">
        <h2 className="m-0 text-sm font-semibold">Model</h2>
        <p data-studio-model-empty className="m-0 text-xs text-white/55">
          {missing ? "The Polio Helper on this PC is older than the Studio: press Update Polio Helper, then come back."
            : readAt ? "No modelling chat has made anything today. When one renders, its pictures and the part it is looking at show here as they happen."
            : "Asking the Polio Helper…"}
        </p>
      </section>
    );
  }
  const shown = shownOf(origin, lane, pinned);
  const ring = RING[colour] ?? "rgba(255,255,255,0.18)";
  const box = shown.look?.box ?? null;
  return (
    <section data-studio-model={lane.lane} className="flex min-h-0 flex-col gap-2 rounded-xl border bg-black/30 p-3" style={{ borderColor: ring }}>
      <div className="flex flex-wrap items-center gap-1.5" data-studio-chats>
        {lanes.map((l) => {
          const c = chatOf(feed, l.lane);
          const on = l.lane === lane.lane;
          return (
            <button key={l.lane} type="button" data-studio-chat={l.lane} aria-pressed={on} onClick={() => { setPicked(l.lane); setPinned(null); }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-xs ${on ? "border-white/60 text-white" : "border-white/15 text-white/60 hover:text-white"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${l.running ? "bg-green-500" : "bg-white/30"}`} />
              {c.chat?.emoji ?? "🎬"} {l.lane}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-baseline gap-x-2 text-xs text-white/80">
        <span className="font-medium">{chat?.emoji ?? "🎬"} {lane.lane}{colour ? <span className="ml-1 text-white/50">· {colour}</span> : null}</span>
        <span data-studio-state className="text-white/55">{shown.iter ? `iteration ${shown.iter.n}` : stateOf(lane)}</span>
        {shown.what ? <span className="truncate text-white/70" title={shown.what}>{shown.what}</span> : null}
      </div>
      <div data-studio-picture className="relative flex min-h-[200px] flex-1 items-center justify-center overflow-hidden rounded-lg bg-black">
        {shown.src ? (
          <div className="relative max-h-full max-w-full">
            <img src={shown.src} alt={`${lane.lane}: ${shown.iter ? `iteration ${shown.iter.n}` : "newest picture"}`} className="block max-h-[60vh] max-w-full object-contain" draggable={false} />
            {box ? (
              <div data-studio-look-box className="pointer-events-none absolute rounded-sm" style={{ left: `${box[0] * 100}%`, top: `${box[1] * 100}%`, width: `${box[2] * 100}%`, height: `${box[3] * 100}%`, outline: `2px solid ${RING[colour] ?? "#3b82f6"}`, boxShadow: "0 0 0 9999px rgba(0,0,0,0.35)" }} />
            ) : null}
          </div>
        ) : <span className="text-xs text-white/50">first picture on its way</span>}
      </div>
      <div className="flex min-h-[22px] flex-wrap items-center gap-2 text-xs">
        {shown.look?.part ? <span data-studio-look className="rounded-md bg-white/10 px-2 py-0.5 text-white/85">looking at: {shown.look.part}</span> : <span className="text-white/40">{lane.running ? "looking at the whole model" : ""}</span>}
        {pinned !== null ? <button type="button" data-studio-live-button onClick={() => setPinned(null)} className="ml-auto rounded-md border border-white/20 px-2 py-0.5 text-white/80 hover:border-white/60">Live</button> : lane.running ? <span className="ml-auto text-green-400/80">● live</span> : null}
      </div>
      <div ref={strip} data-studio-iters className="flex shrink-0 gap-1.5 overflow-x-auto pb-1">
        {lane.iters.length ? lane.iters.map((it) => (
          <button key={it.n} type="button" data-studio-iter={it.n} aria-pressed={pinned === it.n} title={[`iteration ${it.n}`, it.what, it.look?.part ? `looking at ${it.look.part}` : ""].filter(Boolean).join(" · ")}
            onClick={() => setPinned(pinned === it.n ? null : it.n)}
            className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-md border bg-black ${pinned === it.n ? "border-white" : "border-white/15 hover:border-white/50"}`}>
            <img src={iterPicOf(origin, lane, it)} alt="" loading="lazy" className="h-full w-full object-cover" draggable={false} />
            <span className="absolute bottom-0 left-0 bg-black/70 px-1 text-[10px] text-white/80">{it.n}</span>
          </button>
        )) : <span className="text-xs text-white/40">Iterations line up here as the chat makes them.</span>}
      </div>
    </section>
  );
}

function TerminalSide({ origin }: { origin: string }) {
  return (
    <section data-studio-terms className="flex min-h-[320px] flex-col gap-2 rounded-xl border border-white/10 bg-black/30 p-3">
      <h2 className="m-0 text-sm font-semibold">Terminals</h2>
      <iframe data-studio-term-frame title="Terminals on this PC (Polio Helper)" src={`${origin}/dock/term`} className="min-h-0 w-full flex-1 rounded-lg border border-white/10 bg-[#0b0d10]" />
    </section>
  );
}

/** The tab, drawn by the workspace host as the `/studio-live` page. */
export function StudioLive({ origin = HELPER_ORIGIN }: { origin?: string }) {
  useStudioPoll(origin);
  return (
    <div data-studio-live className="grid h-full min-h-0 gap-3 overflow-auto p-3 text-white" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 380px), 1fr))", gridAutoRows: "minmax(420px, 1fr)" }}>
      <ModelSide origin={origin} />
      <TerminalSide origin={origin} />
    </div>
  );
}

export function StudioLivePage(_: RouteProps) { return <StudioLive />; }
