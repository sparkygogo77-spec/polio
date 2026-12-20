"use client";

import * as React from "react";
import { Box, Flashlight, Hand, Zap, X } from "lucide-react";
import { Button, VirtualList } from "@/core/ui";
import { poseTile } from "../models/poseTile";
import type { ModelStage } from "../models/viewer";
import { useSlides } from "../hub/sandui/Questions";
import { snapOf, useHold } from "../hub/sandui/SandQuestions";
import { useDrafts } from "../verdict/drafts";
import { useVerdicts } from "../verdict/verdictStore";
import { equipInSandbox, inventoryRows } from "./inventory";
import { ITEMS, type HeldItem } from "./hotbar";

import { ringIcon } from "./hotbar";
export function ItemIcon({ item, size }: { item: HeldItem; size: number }) {
  const [src, setSrc] = React.useState<string | null>(null);
  React.useEffect(() => {
    let current = true;
    setSrc(null);
    if (item.kind !== "ring" && item.url) void poseTile(item.url).then(image => { if (current) setSrc(image); });
    return () => { current = false; };
  }, [item.url,item.kind]);
  if (item.kind === "ring") {
    const {emissive} = ringIcon(item);
    return <svg aria-hidden data-ring-emblem={emissive} viewBox="0 0 32 32" width={size} height={size}
      style={{color:emissive, filter:"drop-shadow(0 0 3px currentColor)"}} fill="none" stroke="currentColor" strokeWidth="2.5">
      <circle cx="16" cy="16" r="13" className="motion-safe:animate-pulse" />
      <circle cx="16" cy="16" r="6"/><path d="M8 8h16M8 24h16M12 8v4m8-4v4m-8 8v4m8-4v4"/>
    </svg>;
  }
  if (src) return <img src={src} alt="" draggable={false} width={size} height={size} className="object-contain" />;
  if (item.kind === "block") return <Box aria-hidden style={{ color: item.top ?? item.colour, width: size * .7, height: size * .7 }} />;
  if (item.kind === "gun") return <svg aria-hidden viewBox="0 0 32 32" style={{ width: size, height: size }} fill="currentColor"><path d="M4 8h23v6H16l-2 5H9l-2 6H2l4-11H4zm6 7-1 2h4l1-2z" fillRule="evenodd" /></svg>;
  const Icon = item.kind === "power" ? Zap : item.kind === "lantern" ? Flashlight : Hand;
  return <Icon aria-hidden style={{ color: item.colour, width: size * .7, height: size * .7 }} />;
}

export function Inventory({ stage }: { stage: ModelStage }) {
  const { slides } = useSlides();
  const state = useHold(s => s.s);
  const drafts = useDrafts(s => s.all), scores = useVerdicts(s => s.all);
  const bar = stage.playKit()!.hotbar;
  const rows = React.useMemo(() => inventoryRows(state, slides.map(snapOf), Date.now(),
    [...bar.collected.values(), ...ITEMS]), [bar, slides, state]);
  const close = () => {
    const flyer = stage.flyer;
    if (flyer) { flyer.inventory = false; flyer.takeMouse(); }
  };
  const pending = rows.filter(r => r.item.review).length;
  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-bg/60 p-3" data-play-inventory=""
      onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()} onWheel={e => e.stopPropagation()}
      onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) close(); }}>
      <section role="dialog" aria-label="Inventory" className="flex h-full max-h-96 min-h-0 w-full max-w-sm flex-col rounded-xl border border-border bg-panel text-fg shadow-xl">
        <header className="flex items-center gap-2 border-b border-border p-3">
          <strong>Inventory</strong>
          <span className="flex-1 text-large text-fg-muted">{pending} unchecked</span>
          <Button size="icon" variant="ghost" autoFocus aria-label="Close inventory" onClick={close}><X /></Button>
        </header>
        <VirtualList className="min-h-0 flex-1 overscroll-contain p-1" items={rows} estimateSize={54} overscan={2}
          getKey={({ item }) => item.review ? JSON.stringify(item.review) : item.url ?? item.id}
          renderItem={({ item, title }) => {
            const slot = bar.indexOf(item), r = item.review;
            const score = r && (drafts[r.question]?.[r.option]?.score ?? scores[r.question]?.[r.option]?.score);
            return <Button variant="ghost" data-inventory-item={item.id} title={title || item.label}
              className="h-auto w-full justify-start gap-3 p-2 text-left text-fg"
              onClick={() => { if (equipInSandbox(stage, item)) close(); }}>
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-elevated"><ItemIcon item={item} size={40} /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{item.label}</span>
                <span className="block truncate text-large text-fg-muted">{r ? `${score ? score + "/10" : "Unrated"} · ${r.option.toUpperCase()} · ${title}` : item.kind}</span>
              </span>
              {slot >= 0 && <span className="rounded bg-accent-soft px-2 py-1 text-large text-accent">{slot + 1}</span>}
            </Button>;
          }} />
        <p className="border-t border-border p-3 text-large text-fg-muted">
          {bar.slots.includes(null) ? "Choose an item to equip it." : `New items replace slot ${bar.selected + 1}.`}
        </p>
      </section>
    </div>
  );
}
