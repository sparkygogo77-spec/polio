"use client";
/**
 * THE THEMED BOXES, SHARED (🗂️ SIDEPAGE, J 26 Nov 2026: "use the thematic boxes we have here").
 *
 * The coordinator column's own pieces, lifted out of `AgentsManager.tsx` so a page that is not a coordinator can wear
 * them: the molten design block (`ThemedBlock`, the manager's `Block` unchanged), the docked column's frame with its
 * travelling rim (`ThemedColumn`), and a pane-framed box for a group of controls (`ThemedBox`). Nothing here knows
 * about chats, seats or the Helper.
 */
import * as React from "react";
import { cn } from "@/core/lib/cn";
import { moltenClass, moltenSeed, type MoltenKind } from "@/core/ui/molten";
import { RING, rimLook, type Colours } from "../manager";

export const THEMED_INK = "#f6f1ff";
export const THEMED_EDGE = "0 1px 2px rgba(0,0,0,.95), 0 0 3px rgba(0,0,0,.7)";

/**
 * One of J's design blocks: the Finish timeline's molten construct, at the
 * temperature asked for. A colour no temperature has is the nearest one with
 * its hue turned, on the face only (the words above it keep their own colour).
 */
export function ThemedBlock({ kind, turn = 0, tone, fill, seed, at, boxRef, className, style, children, ...rest }: { kind: MoltenKind; turn?: number; tone?: string; /** A flat ground in place of the molten face and its rim (a chat pane: its kit's colour). */ fill?: string; seed: string; at?: number; boxRef?: React.Ref<HTMLDivElement> } & React.HTMLAttributes<HTMLDivElement>) {
  /* 🔤 CHATTEXT Part 3: one shape for every colour. It used to be another shape with no turn or tone, so a colour
     change that crossed it remounted everything inside (the colour menu shut, and its picker, mid-drag). */
  return (
    <div {...rest} ref={boxRef} data-manager-block={kind} data-turn={turn} data-tone={tone} className={cn("relative isolate overflow-hidden", className)} style={{ color: THEMED_INK, textShadow: THEMED_EDGE, ...style }}>
      {fill ? <div aria-hidden data-pane-fill="" style={{ position: "absolute", inset: 0, borderRadius: "inherit", background: fill }} /> : <div aria-hidden className={moltenClass(kind)} style={{ ...(moltenSeed(seed, at) as React.CSSProperties), position: "absolute", inset: 0, borderRadius: "inherit", filter: [turn ? `hue-rotate(${turn}deg)` : "", tone ?? ""].join(" ").trim() || undefined }}><span data-molten="" /></div>}
      <div className="relative" style={{ zIndex: 2 }}>{children}</div>
    </div>
  );
}

/**
 * The look of a page that is not a coordinator's: an indigo between the blue and the violet rings, so it sits with
 * the columns and is never taken for one (the six ring pairs in `manager.ts` are the coordinators').
 */
export const PAGE_LOOK: Colours = { outer: "#6f74ff", inner: "#c9ccff", block: "azure", turn: 24, fill: "rgba(22, 24, 96, 0.5)" };

/**
 * The docked column's frame: the motion boxes' rim in the look's colour with one slow light travelling round it, the
 * tinted fill inside, and a head band (a design block) over a body. Transparent outside the rim: it stands on the
 * board's nebula.
 */
export function ThemedColumn({ look = PAGE_LOOK, seed, head, children, className, style, ...rest }: { look?: Colours; seed: string; head: React.ReactNode } & React.HTMLAttributes<HTMLElement>) {
  return (
    <section {...rest} data-themed-column="" className={cn("relative flex min-h-0 flex-1 flex-col", className)}
      style={{ boxSizing: "border-box", padding: RING.rim, borderRadius: RING.paneRadius + 2, boxShadow: `0 0 7px ${look.glow ?? look.outer}55`, ...style }}>
      <span aria-hidden data-coord-rim={look.block} data-kind={look.block} className="coord-rim" style={rimLook(look) as React.CSSProperties} />
      <div data-themed-inner="" className="flex min-h-0 flex-1 flex-col overflow-hidden" style={{ boxSizing: "border-box", borderRadius: RING.innerRadius, background: look.fill, backdropFilter: "saturate(1.2)" }}>
        <ThemedBlock kind={look.block} turn={look.turn} tone={look.filter} seed={seed} data-themed-head="" className="shrink-0" style={{ borderBottom: `${RING.inner}px solid ${look.inner}`, padding: "9px 8px 8px" }}>
          {head}
        </ThemedBlock>
        {children}
      </div>
    </section>
  );
}

/**
 * A group of controls as one glowing box: a chat pane's frame (thin border in the look's colour, the pane's radius),
 * the molten face behind, and the controls above it at their own colours. The face is a layer of its own behind the box's
 * children (which stay its direct children), so nothing inside is clipped or re-positioned by the construct's rules. `lit` is the open box's glow.
 */
export function ThemedBox({ as: Tag = "section", look = PAGE_LOOK, seed, lit = false, boxRef, className, style, children, ...rest }: { as?: "section" | "div"; look?: Colours; seed: string; lit?: boolean; boxRef?: React.Ref<HTMLElement> } & React.HTMLAttributes<HTMLElement>) {
  const tint = [look.turn ? `hue-rotate(${look.turn}deg)` : "", look.filter ?? ""].join(" ").trim();
  return (
    <Tag {...rest} ref={boxRef as React.Ref<HTMLDivElement>} data-themed-box="" data-lit={lit ? "1" : "0"} className={cn("relative isolate", className)}
      style={{ boxSizing: "border-box", borderRadius: RING.paneRadius, border: `${RING.pane}px solid ${look.outer}`, boxShadow: lit ? `0 0 14px ${look.glow ?? look.outer}88` : "0 2px 5px rgba(0,0,0,.5)", transition: "box-shadow .15s", ...style }}>
      <div aria-hidden data-themed-face="" className={moltenClass(look.block)} style={{ ...(moltenSeed(seed) as React.CSSProperties), position: "absolute", inset: 0, zIndex: -1, borderRadius: RING.paneRadius - RING.pane, filter: tint || undefined }}><span data-molten="" /></div>
      {children}
    </Tag>
  );
}
