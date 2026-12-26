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
export async function ask(url: string, stop: AbortSignal): Promise<{ status: number; body: unknown; up: boolean; door: boolean | null }> {
  const late = AbortSignal.timeout(READ_WAIT_MS - 3_000), door = () => { const d = useHelperWatch.getState().doors; return d && d.includes("lanes/agent-chats"); };
  try {
    const r = await fetch(url, { cache: "no-store", signal: AbortSignal.any([stop, late]) });
    /* Refused: does this Helper have the door at all? Asked anew, so an update just made counts at once. */
    if (r.status === 403) await lookAtHelper();
    /* An answer that is not JSON keeps its real status; one that was cut off or ran out of time still goes to the catch below. */
    const body: unknown = await r.json().catch((e: unknown) => { if (e instanceof SyntaxError) return null; throw e; });
    return { status: r.status, body, up: true, door: door() };
  } catch (e) {
    if (stop.aborted || late.aborted) return { status: -1, body: null, up: true, door: door() };
    const answered = await lookAtHelper(), s = useHelperWatch.getState().s;
    return { status: 0, body: null, up: answered && !!s && s.k !== "none" && s.k !== "updating", door: door() };
  }
}

async function readList(signal: AbortSignal): Promise<boolean> {
  const { status, body, up, door } = await ask(LIST, signal);
  if (signal.aborted) return false;
  const trouble = troubleOf(status, body, up, (b) => Array.isArray(b.chats), door);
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
export function useChatsLive(shown: boolean): void {
  React.useEffect(() => {
    if (!shown) return;
    const rest = watchHelper(), stop = pollHelper(readList, { every: LIST_EVERY_MS });
    return () => { stop(); rest(); };
  }, [shown]);
}

/** The titles for the panel's other pages, and the number on this page's key, while the page itself is shut. */
const TITLES_EVERY_MS = 150_000;
type Titled = LaneChat & { deskTitle?: string };
export const deskTitleOf = (x: object): string => {
  const o = x as { desktopTitle?: string; deskTitle?: string; appTitle?: string; namedAt?: string };
  if (o.namedAt) return "";
  return (o.desktopTitle || o.deskTitle || o.appTitle || "").trim();
};

/** The feed with each chat's desktop title on its row (`deskTitle` + `desktopTitle`, for showing only; its own names still match questions to it). `off`: a private screen. */
export function useDesktopTitles(feed: LanesFeed | null, off: boolean): LanesFeed | null {
  const titles = useAgentChats((s) => s.titles);
  const ids = React.useMemo(() => (feed?.coordinators ?? []).flatMap((c) => [c.id, ...c.chats.filter((x) => !x.archived && !x.id.startsWith("pending:")).map((x) => x.id)]).sort().join(), [feed]);
  React.useEffect(() => { if (ids && !off) return pollHelper(readList, { every: TITLES_EVERY_MS, max: TITLES_EVERY_MS }); }, [ids, off]);
  return React.useMemo(() => {
    if (!feed) return feed;
    if (off) {
      return {
        ...feed,
        coordinators: feed.coordinators.map((c) => ({
          ...c,
          desktopTitle: undefined,
          chats: c.chats.map((x): Titled => ({ ...x, desktopTitle: undefined, deskTitle: undefined, appTitle: undefined })),
        })),
      };
    }
    if (!Object.keys(titles).length) return feed;
    return {
      ...feed,
      coordinators: feed.coordinators.map((c) => {
        const ct = deskTitleFor(c, titles) || c.desktopTitle;
        return {
          ...c,
          ...(ct ? { desktopTitle: ct } : {}),
          chats: c.chats.map((x): Titled => {
            const t = deskTitleFor(x, titles) || (!x.namedAt ? x.desktopTitle : null);
            return t ? { ...x, deskTitle: t, desktopTitle: t } : x;
          }),
        };
      }),
    };
  }, [feed, off, titles]);
}
