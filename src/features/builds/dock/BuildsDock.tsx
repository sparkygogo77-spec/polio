"use client";
/**
 * DOCK (J, 17 Nov 2026): "If were going to keep the builds page I need a panel always present with access to my most
 * recent + active coordinator and im connected to the helper with a button only if its not already connected which
 * should solely just be the pairing code button and entry popup".
 *
 * A panel on the right edge of the Builds page, fixed, so it never closes and never scrolls away:
 *
 *   · Coordinators: every live one (active), newest first, each in its own colour with its emoji and code word, and
 *     the most recently retired one under them. A press on a live one opens the Builder with that coordinator's panel
 *     on the left (the same `pressCoordinator` the green key uses), where its chats and the message box are. A press on
 *     the retired one opens the Agents manager, where retired coordinators are listed.
 *     The list is the one the Agents manager draws: the lanes feed (`/api/lanes` on this PC, else the Helper's
 *     `/lanes`), read by `feed.ts`, made into columns by `columnsOf`, veiled by Private.
 *   · Helper: connected (the Helper's own page says this browser is paired: `pairedHere`) shows a small "Helper
 *     connected" mark and nothing else. Not connected shows one button, "Pairing code", and its popup.
 *
 * LIVE (Merges 95, 17 Nov 2026): on the https site Chrome can refuse the Builder's own reads of 127.0.0.1 (its local
 * network permission) while the Helper's page still loads in a frame. So neither the mark nor the popup may wait on
 * the Builder's read: the mark follows the Helper's page, and the popup always shows the Helper's code box.
 *
 * WHY THE POPUP HOLDS THE HELPER'S OWN PAGE. The Helper takes a pairing code only from its own page
 * (`127.0.0.1:47821/dock`): a code sent from the Builder's origin is refused (tests/agents-runner-pairing.mjs), and the
 * token it gives back stays inside that page, never on the Builder's (context.ts). So the popup shows the top of the
 * Helper's page, which in the "pair" state is its code box: "Show a code on my PC", the code field and Pair. The same
 * frame, hidden, tells this page whether the browser is paired (`hearPairing`), which is what the mark reads.
 */
import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, KeyRound, X } from "lucide-react";
import { DOCK_URL } from "@/features/agents/context";
import { dockShown, useLive, usePrivate } from "@/features/agents/feed";
import { veilFeed } from "@/features/agents/lanes";
import { columnsOf } from "@/features/agents/manager";
import { badgeOf } from "@/features/agents/privacy";
import { BLOCKED_WORDS, hearPairing, useConnect } from "@/features/agents/panel/connect";
import { openDock, pressCoordinator } from "@/features/agents/store";
import { dockRows, pairedHere, type DockRow } from "./rows";

/** The dock's width: the Agents side panel's narrowest (LEFT_MIN in AgentsLeft.tsx), so the cards keep their room. */
export const DOCK_WIDTH = 320;

function useDockRows(): DockRow[] {
  const read = useLive((s) => s.lanes.feed);
  const priv = usePrivate((s) => s.on);
  return React.useMemo(() => dockRows(columnsOf(read ? veilFeed(read, priv, badgeOf) : null)), [read, priv]);
}

export function BuildsDock() {
  const router = useRouter();
  const rows = useDockRows();
  const asked = useLive((s) => s.lanes.asked === true);
  const helper = useLive((s) => s.helper.state);
  const pair = useConnect();
  const connected = pairedHere(pair);
  const [open, setOpen] = React.useState(false);
  const frame = React.useRef<HTMLIFrameElement>(null);

  /* The dock counts as a shown dock: the Helper and the chats are read at once and kept fresh. */
  React.useEffect(() => dockShown(), []);
  /* The frame's src is set only once the page listens: the Helper says "paired" once, when its page loads, and a word
   * sent before this page hydrated would be lost (the mark would stay off on a paired browser). */
  const [listening, setListening] = React.useState(false);
  React.useEffect(() => { if (!frame.current) return; const off = hearPairing(frame.current); setListening(true); return off; }, []);
  /* Paired: the popup has done its job. */
  React.useEffect(() => { if (connected) setOpen(false); }, [connected]);
  React.useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const go = (r: DockRow) => {
    if (r.kind === "active") pressCoordinator(r.id);
    else openDock(); /* 📁 CPFILES part 5: the C-Panel, not the whole-screen manager J marked for deletion */
    router.push("/builder");
  };

  return (
    <>
    <aside
      data-builds-dock=""
      aria-label="Your coordinators and the Helper"
      className="fixed bottom-0 right-0 top-(--topbar-h) z-30 hidden flex-col gap-4 overflow-y-auto border-l border-border bg-panel/95 p-4 backdrop-blur lg:flex"
      style={{ width: DOCK_WIDTH }}
    >
      <section aria-labelledby="builds-dock-coords" className="flex flex-col gap-2">
        <h2 id="builds-dock-coords" className="text-small font-medium uppercase tracking-[0.12em] text-fg-faint">Coordinators</h2>
        {rows.length ? (
          <ul className="flex flex-col gap-1.5">
            {rows.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  data-builds-dock-coord={r.id}
                  data-kind={r.kind}
                  onClick={() => go(r)}
                  className="tactile flex w-full items-center gap-2 rounded-lg border bg-elevated/40 px-3 py-2 text-left text-[13px] text-fg hover:bg-elevated"
                  style={{ borderColor: r.colour }}
                  aria-label={`${r.label}, ${r.kind === "active" ? "active" : "most recent, retired"}: ${r.kind === "active" ? "open its panel in the Builder" : "open the Agents manager"}`}
                >
                  <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: r.colour }} />
                  <span className="min-w-0 flex-1 truncate font-medium">{r.label}</span>
                  <span className="shrink-0 text-[11px] text-fg-faint">{r.kind === "last" ? "most recent" : r.newest ? "active, newest" : "active"}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p data-builds-dock-empty="" className="text-[12px] text-fg-muted">{asked ? "No coordinators found: the chats list isn't on this PC, or the Helper isn't answering." : "Reading the chats…"}</p>
        )}
      </section>

      <section aria-label="Helper" className="flex flex-col gap-2">
        {connected ? (
          <p data-builds-dock-connected="" className="m-0 inline-flex items-center gap-1.5 text-[12px] text-up">
            <Check className="size-3.5" /> Helper connected
          </p>
        ) : (
          <button type="button" data-builds-dock-pair="" aria-expanded={open} onClick={() => setOpen((o) => !o)}
            className="tactile inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border-strong bg-elevated px-3 text-[13px] font-medium text-fg hover:bg-elevated/70">
            <KeyRound className="size-4" /> Pairing code
          </button>
        )}
      </section>
    </aside>

      {/* The Helper's own page: hidden, it says whether this browser is paired; in the popup, its code box. One frame, never moved, so it is not reloaded. */}
      {open ? <div data-builds-dock-veil="" aria-hidden className="fixed inset-0 z-40 bg-black/50" onClick={() => setOpen(false)} /> : null}
      <div
        data-builds-dock-popup={open ? "open" : "closed"}
        role={open ? "dialog" : undefined}
        aria-label={open ? "Type the pairing code" : undefined}
        aria-hidden={!open}
        className={open ? "fixed left-1/2 top-1/2 z-50 flex w-[380px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border-strong bg-panel shadow-[0_24px_60px_-20px_rgb(0_0_0/0.9)]" : "pointer-events-none fixed bottom-0 right-0 h-px w-px overflow-hidden opacity-0"}
      >
        {open ? (
          <header className="flex h-9 shrink-0 items-center justify-between px-3 text-[13px] font-medium text-fg">
            <span>Pairing code</span>
            <button type="button" data-builds-dock-pair-close="" aria-label="Close" onClick={() => setOpen(false)}><X className="size-4" /></button>
          </header>
        ) : null}
        {helper === "off" && open ? (
          <p data-builds-dock-helper-off="" className="m-0 px-3 pb-2 text-[12px] text-fg-muted">{pair.access === "denied" ? BLOCKED_WORDS : "If the box below stays empty, start Polio Helper on this PC."}</p>
        ) : null}
        <iframe
          ref={frame}
          data-builds-dock-frame=""
          title="Polio Helper pairing"
          src={listening ? DOCK_URL : undefined}
          tabIndex={open ? 0 : -1}
          scrolling="no"
          sandbox="allow-scripts allow-forms allow-same-origin"
          allow="loopback-network; local-network; local-network-access"
          className={open ? "h-[230px] w-full border-0 bg-white" : "h-px w-px border-0"}
        />
      </div>
    </>
  );
}
