"use client";

/**
 * 🏷️ NAMETAG: where the naming cards show (J, 17 Nov 2026). Mounted once on the Builder's pages; draws nothing until
 * a card is open. A Builder press opens one directly (`openNaming`); a coordinator that starts a chat writes a naming
 * row on it (`agents/name-chat.mjs`), and the next read of the feed opens its card here. On a PC that has met the
 * Helper, the feed is read every 5 s, so that card shows within seconds of the chat starting.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { isCovered, roundOpen, setCornerCards, useCorner } from "@/core/layers";
import { boardShown, startLive, useLive } from "../feed";
import { NAMING_FRESH_MS, readNaming } from "./names";
import { NamingCard } from "./NamingCard";
import { openNaming, useNaming, wasSeen } from "./store";

const HELPER_SEEN = "polio.helper.seen";

export function NamingLayer() {
  const cards = useNaming((s) => s.cards);
  const feed = useLive((s) => s.lanes.feed);
  const slot = useCorner((s) => s.slot);
  /* 🧱 LAYERS: the cards' clock. It stands still while the cards are covered (a full-screen round, a dialog over
     them), so no name is picked behind J's back; it runs on from where it stopped once they show again. */
  const [now, setNow] = React.useState(() => Date.now());
  const clock = React.useRef({ real: Date.now(), shown: Date.now() });
  const [paused, setPaused] = React.useState(false);
  /* While a round is open in the board's place, one card at a time: two would cover the round's pictures. */
  const [round, setRound] = React.useState(false);

  React.useEffect(() => {
    const leave = startLive();
    let seen = false;
    try { seen = localStorage.getItem(HELPER_SEEN) === "1"; } catch { /* not this browser */ }
    const board = seen ? boardShown() : undefined;
    return () => { board?.(); leave(); };
  }, []);

  React.useEffect(() => {
    if (!feed) return;
    const at = Date.now();
    for (const c of feed.coordinators) for (const x of c.chats) {
      if (!x.naming) continue;
      const ask = readNaming(x.id, x.naming, c.chats.find((k) => k.kind?.includes("coordinator"))?.code || c.name);
      if (ask && at - ask.at < NAMING_FRESH_MS && !wasSeen(ask.key)) openNaming(ask);
    }
  }, [feed]);

  React.useEffect(() => {
    if (!cards.length) return;
    clock.current.real = Date.now();
    const t = setInterval(() => {
      const real = Date.now(), c = clock.current;
      const card = document.querySelector("[data-naming-card]");
      const hid = isCovered(card);
      if (!hid) c.shown += real - c.real;
      c.real = real;
      setPaused(hid);
      setRound(roundOpen());
      setNow(c.shown);
    }, 250);
    return () => clearInterval(t);
  }, [cards.length]);

  const shown = Math.min(cards.length, round ? 1 : 2);
  React.useEffect(() => { setCornerCards(shown); return () => setCornerCards(0); }, [shown]);

  if (!cards.length || !slot) return null;
  /* Drawn into the bottom-right stack the toasts live in (`core/toasts/Toaster.tsx`), at the page root. */
  return createPortal(
    <div data-naming-layer={cards.length} data-naming-paused={paused ? "1" : "0"} className="pointer-events-none flex flex-col items-end gap-2">
      {cards.length > shown ? <span className="pointer-events-auto rounded-md px-2 py-0.5" style={{ background: "rgba(18,16,24,.95)", color: "#d9d0ee", fontSize: 11.5 }}>{cards.length - shown} more to name after {shown > 1 ? "these" : "this"}</span> : null}
      {cards.slice(0, shown).map((a) => <NamingCard key={a.key} ask={a} now={now} />)}
    </div>,
    slot,
  );
}
