import * as React from "react";
import { createRoot } from "react-dom/client";
import { TooltipProvider } from "@/core/ui/tooltip";
import { AgentsLeftPanel } from "@/features/agents/AgentsLeft";
import { LayoutStyles } from "@/features/agents/coordpanel/RedundantPruner";
import { boardShown, readHelper, readLanes, useLive } from "@/features/agents/feed";
import { openDock, useAgents } from "@/features/agents/store";
import { TerminalTools } from "./terminalTools";
import { useAnswers } from "@/features/agents/replies/NoteTicks";
import { useTokenStore } from "@/features/agents/graph/useTokens";
import { sensitive, type Conversation } from "./suggest";
import { Voice } from "./Voice";
import { badgeOf, greenOf, keepLast, NOTHING_KEPT, type Kept } from "./keep";
import { UpdateButton } from "./update";
import "./terminal.css";

declare global {
  interface Window {
    panelPredict: (conversation: Conversation & { preview?: boolean }) => Promise<{ words: string; source: string }>;
    panelCancel: (disable: boolean) => Promise<void>;
  }
}

const suggest: NonNullable<React.ContextType<typeof TerminalTools>>["suggest"] = async (request, signal, preview) => {
  const conversation: Conversation = JSON.parse(request);
  if (!conversation.haiku) return window.panelPredict(conversation);
  const local = await window.panelPredict({ ...conversation, preview: true });
  if (signal.aborted) return local;
  preview(local.words);
  signal.addEventListener("abort", () => { void window.panelCancel(false).catch(() => {}); }, { once: true });
  return window.panelPredict(conversation).catch(() => ({ ...local, source: "fallback" }));
};

const message = ({ at, text }: { at: string; text: string }, reply = false) =>
  ({ at, sensitive: sensitive(text), text: reply ? text.slice(-1600) : text.slice(0, 1600) });

type Lanes = ReturnType<typeof useLive.getState>["lanes"];
const SEAT_KEY = "polio.neon.seat";
const readSeat = () => { try { return localStorage.getItem(SEAT_KEY) ?? ""; } catch { return ""; } };

/* Before anything is drawn: a feed without green Neon is put back to the last good one inside the same store write, so the
   panel under it never hears of the gap (keep.ts). */
let kept: Kept<Lanes> = NOTHING_KEPT;
const heard = new Set<() => void>();
useLive.subscribe((s) => {
  const was = kept, got = keepLast(kept, s.lanes, Date.now());
  kept = got.kept;
  if (got.show !== s.lanes) useLive.setState({ lanes: got.show });
  if (was.since !== kept.since) heard.forEach((f) => f());
});
const useGap = () => React.useSyncExternalStore((f) => { heard.add(f); return () => heard.delete(f); }, () => kept.since);
/** J asks for the feed as it is, green Neon or not. */
function letGoOfKept() {
  const now = kept.missed;
  kept = NOTHING_KEPT;
  if (now) useLive.setState({ lanes: now });
  heard.forEach((f) => f());
}

function DesktopPanel() {
  const state = useLive(s => s.helper.state);
  const feed = useLive(s => s.lanes.feed);
  const answers = useAnswers();
  const [haiku, setHaiku] = React.useState(false);
  const [confirmHaiku, setConfirmHaiku] = React.useState(false);
  const stamp = useTokenStore(s => (s.read as { neonRevision?: string } | null)?.neonRevision);
  const tools = React.useMemo<React.ContextType<typeof TerminalTools>>(() => ({
    Voice, suggest, haiku,
    toggle() {
      if (haiku) {
        setHaiku(false);
        void window.panelCancel(true).catch(() => {});
      }
      else setConfirmHaiku(true);
    },
    context(target, lines, notes, replies) {
      // The local host also knows Builder's sends. Older answers can lack
      // a label, so let it match those by the original send timestamp.
      const sent = notes.filter(n => n.to?.id === target).slice(-12);
      const direct = (answers ?? []).filter(a => a.kind !== "verdict");
      const labelled = direct.filter(a => a.target === target).slice(-12);
      const unlabelled = direct.filter(a => !a.target && (target === "antigravity-neon-1" ||
        sent.some(n => n.at === a.at || n.replyNumber === a.n))).slice(-12);
      return JSON.stringify({
        target, stamp, haiku: haiku && target === "antigravity-neon-1",
        notes: sent.map(n => ({ ...message(n), replyNumber: n.replyNumber })),
        lines: lines.filter(l => l?.to === target && typeof l.text === "string" && ["say", "note"].includes(l.kind)).slice(-6).map(l => message(l)),
        replies: replies.slice(-6).map(r => message(r, true)),
        answers: [...labelled, ...unlabelled].map(({ n, at, words }) => ({ n, at, words })),
      });
    },
  }), [answers, haiku, stamp]);
  /* The seat last seen, also from the last time this window was open: once there is one, the panel is never taken away. */
  const green = greenOf(feed)?.id;
  const [seat, setSeat] = React.useState(readSeat);
  React.useEffect(() => {
    if (!green || green === seat) return;
    setSeat(green);
    try { localStorage.setItem(SEAT_KEY, green); } catch { /* storage shut: this window still knows it */ }
  }, [green, seat]);
  React.useLayoutEffect(() => { if (seat) useAgents.setState({ left: seat }); }, [seat]);
  const since = useGap();
  const [now, setNow] = React.useState(Date.now);
  React.useEffect(() => {
    if (!since) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, [since]);
  const badge = badgeOf({ helper: state, seat, hasFeed: !!feed, since, now });
  React.useEffect(() => boardShown(), []);
  return <TooltipProvider>
    <LayoutStyles />
    {seat ? <TerminalTools.Provider value={tools}><AgentsLeftPanel /></TerminalTools.Provider> : null}
    <div data-neon-over="">
      {badge ? <div role="status" data-neon-badge="">
        <i aria-hidden />{badge.words}
        {badge.more ? <button type="button" onClick={letGoOfKept}>Show the list as it is</button>
          : <button type="button" onClick={() => { void readHelper(); void readLanes(); }}>Retry</button>}
      </div> : null}
      <UpdateButton />
    </div>
    {confirmHaiku && <div role="dialog" aria-label="Haiku suggestions" data-haiku-choice="">
      <strong>Use Haiku for this session?</strong>
      <p>Claude gets up to four recent Neon exchanges now and once after each reply settles. This uses your quota. Drafts and pictures stay on this PC.</p>
      <button type="button" onClick={() => setConfirmHaiku(false)}>Keep local</button>
      <button type="button" onClick={() => { setHaiku(true); setConfirmHaiku(false); }}>Use Haiku</button>
    </div>}
  </TooltipProvider>;
}

openDock();
createRoot(document.getElementById("panel")!).render(<DesktopPanel />);
