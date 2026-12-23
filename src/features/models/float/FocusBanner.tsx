"use client";
/**
 * 🏷 C117 wave 5: the strip over the sandbox names the model J is on. Its own words are the model the view was opened on
 * (`split/SplitStage.tsx`), which stayed up while a model pressed on Home joined the world or came out in its round. Only
 * what is shown changes: the view, its saved sandbox and its ratings keep their own names.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { useLive } from "@/features/agents/feed";
import { modelTake } from "@/features/agents/shownOption";
import { useSandbox } from "@/features/creatures/sandbox";
import { useSandRounds } from "@/features/sandrounds/store";
import { itemKind } from "../anvil/items";
import { plainName } from "../modelGrid";
import { bannerName } from "./bannerRule";
import { useOneFocus } from "./oneFocus";
import { useFloatModels } from "./store";

const CSS = "header:has(>[data-focus-banner])>span.truncate:not([data-focus-banner]){display:none}header:has(>[data-focus-banner])>svg:first-child{order:-2}";

export function FocusBanner({ hosts }: { hosts: Record<string, HTMLElement | null> }) {
  const view = useFloatModels((s) => s.focused);
  const main = useFloatModels((s) => s.models.find((m) => m.id === s.focused)?.name ?? "");
  const guests = useSandbox((s) => (s.view === view ? s.guests : null));
  const actor = useOneFocus((s) => (s.view === view ? s.actor : "main"));
  const round = useSandRounds((s) => s.open), key = useSandRounds((s) => s.key);
  const feed = useLive((s) => s.lanes.feed);
  const take = React.useMemo(() => {
    if (!round || !key) return "";
    const o = [...(feed?.rounds ?? []), ...(feed?.questions ?? [])].find((r) => r.id === round)?.options?.find((x) => x.key === key);
    return (o && modelTake(o as never, HELPER_ORIGIN)?.name) || "";
  }, [feed, round, key]);
  const it = guests ? bannerName({ main, guests, actor, take }) : null;
  /* an item is written in words, as the strip writes its own */
  const name = it && itemKind(it, "") ? plainName(it) : it;
  const head = view ? hosts[view]?.closest("[data-split-col]")?.querySelector("header") : null;
  if (!name || !head) return null;
  return createPortal(<><style>{CSS}</style><span data-focus-banner={name} className="min-w-0 truncate font-semibold" style={{ order: -1 }}>{name}</span></>, head);
}
