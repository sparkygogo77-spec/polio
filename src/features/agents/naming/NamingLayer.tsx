"use client";

/**
 * 🏷️ NAMETAG: where the naming cards show (J, 17 Nov 2026). Mounted once on the Builder's pages; draws nothing until
 * a card is open. A Builder press opens one directly (`openNaming`); a coordinator that starts a chat writes a naming
 * row on it (`agents/name-chat.mjs`), and the next read of the feed opens its card here. On a PC that has met the
 * Helper, the feed is read every 5 s, so that card shows within seconds of the chat starting.
 */
import * as React from "react";
import { boardShown, startLive, useLive } from "../feed";
import { NAMING_FRESH_MS, readNaming } from "./names";
import { NamingCard } from "./NamingCard";
import { openNaming, useNaming, wasSeen } from "./store";

const HELPER_SEEN = "polio.helper.seen";

export function NamingLayer() {
  const cards = useNaming((s) => s.cards);
  const feed = useLive((s) => s.lanes.feed);
  const [now, setNow] = React.useState(() => Date.now());

  React.useEffect(() => {
    startLive();
    let seen = false;
    try { seen = localStorage.getItem(HELPER_SEEN) === "1"; } catch { /* not this browser */ }
    return seen ? boardShown() : undefined;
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
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [cards.length]);

  if (!cards.length) return null;
  return (
    <div data-naming-layer={cards.length} className="pointer-events-none fixed bottom-4 right-4 z-[2147483000] flex flex-col items-end gap-2">
      {cards.slice(0, 2).map((a) => <NamingCard key={a.key} ask={a} now={now} />)}
      {cards.length > 2 ? <span className="pointer-events-auto rounded-md px-2 py-0.5" style={{ background: "rgba(18,16,24,.95)", color: "#d9d0ee", fontSize: 11.5 }}>{cards.length - 2} more to name after these</span> : null}
    </div>
  );
}
