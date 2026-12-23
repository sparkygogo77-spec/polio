"use client";
/** 📖 C129PAGE: every chat on J's PC, read once for the whole panel: the All chats page, its key, and the desktop titles. */
import * as React from "react";
import { create } from "zustand";
import { lookAtHelper, useHelperWatch, watchHelper } from "@/features/home/helperWatch";
import { HELPER_ORIGIN } from "../../context";
import { pollHelper, READ_WAIT_MS } from "../../since";
import type { LaneChat, LanesFeed } from "../../lanes";
import { deskTitleFor, deskTitles, readChats, troubleOf, type AgentChat, type Filter, type Trouble } from "./rules";

const LIST = `${HELPER_ORIGIN}/lanes/agent-chats?hours=48`, LIST_EVERY_MS = 5_000;

interface Kept { chats: AgentChat[] | null; trouble: Trouble | null; titles: Record<string, string>; /** The open chat, the filters and the search, kept while J looks at another page. */ open: string | null; filter: Filter; working: boolean; search: string }
export const useAgentChats = create<Kept>()(() => ({ chats: null, trouble: null, titles: {}, open: null, filter: "all", working: false, search: "" }));

/** One GET: the status (0 when nothing answered, -1 when it took too long) and what it said. No answer at all: the shared watch
 * looks again at once (`up`), so a Helper that is off is never called old. */
export async function ask(url: string, stop: AbortSignal): Promise<{ status: number; body: unknown; up: boolean }> {
  const late = AbortSignal.timeout(READ_WAIT_MS - 3_000);
  try {
    const r = await fetch(url, { cache: "no-store", signal: AbortSignal.any([stop, late]) });
    return { status: r.status, body: await r.json(), up: true };
  } catch (e) {
    if (e instanceof SyntaxError) return { status: 404, body: null, up: true };
    if (stop.aborted || late.aborted) return { status: -1, body: null, up: true };
    const answered = await lookAtHelper(), s = useHelperWatch.getState().s;
    return { status: 0, body: null, up: answered && !!s && s.k !== "none" && s.k !== "updating" };
  }
}

async function readList(signal: AbortSignal): Promise<boolean> {
  const { status, body, up } = await ask(LIST, signal);
  if (signal.aborted) return false;
  const trouble = troubleOf(status, body, up, (b) => Array.isArray(b.chats));
  if (trouble) { useAgentChats.setState({ trouble }); return false; }
  const chats = readChats((body as { chats: unknown }).chats), titles = deskTitles(chats), was = useAgentChats.getState();
  useAgentChats.setState({
    trouble: null,
    chats: JSON.stringify(was.chats) === JSON.stringify(chats) ? was.chats : chats,
    /* The same titles keep their object, so the panel's whole feed is not built again every read. */
    titles: JSON.stringify(was.titles) === JSON.stringify(titles) ? was.titles : titles,
  });
  return true;
}

/** Read on and on while the page is open. */
export function useChatsLive(): void {
  React.useEffect(() => {
    const rest = watchHelper(), stop = pollHelper(readList, { every: LIST_EVERY_MS });
    return () => { stop(); rest(); };
  }, []);
}

/* The titles for the panel's other pages: one read when the panel opens and one when a chat it did not know joins, never a poll. */
let once: Promise<unknown> | null = null, asked = "";
function readOnce(ids: string, tries = 3): void {
  if (once || ids === asked) return;
  asked = ids;
  once = readList(AbortSignal.timeout(READ_WAIT_MS)).catch(() => false).then((ok) => {
    once = null;
    /* A slow or missed first read would leave the old names up until the chat list changed: ask again a few times. */
    if (ok === false && tries > 0) window.setTimeout(() => { if (asked === ids) { asked = ""; readOnce(ids, tries - 1); } }, 15_000);
  });
}
type Titled = LaneChat & { deskTitle?: string };
export const deskTitleOf = (x: object): string => (x as { deskTitle?: string }).deskTitle ?? "";

/** The feed with each chat's desktop title on its row (`deskTitle`, for showing only; its own names still match questions to it). `off`: a private screen. */
export function useDesktopTitles(feed: LanesFeed | null, off: boolean): LanesFeed | null {
  const titles = useAgentChats((s) => s.titles);
  const ids = React.useMemo(() => (feed?.coordinators ?? []).flatMap((c) => c.chats).filter((x) => !x.archived && !x.id.startsWith("pending:")).map((x) => x.id).sort().join(), [feed]);
  React.useEffect(() => { if (ids && !off) readOnce(ids); }, [ids, off]);
  return React.useMemo(() => {
    if (!feed || off || !Object.keys(titles).length) return feed;
    return { ...feed, coordinators: feed.coordinators.map((c) => ({ ...c, chats: c.chats.map((x): Titled => { const t = deskTitleFor(x, titles); return t ? { ...x, deskTitle: t } : x; }) })) };
  }, [feed, off, titles]);
}
