"use client";
/** 🧩 SETPICK 4 item 8: the live parts' registry (see index.tsx for how a lane makes a live round). */
import * as React from "react";

/** What a live part is given: the option's variant and the box it draws in (px). */
export interface LivePartProps { variant: string; width: number; height: number }
export type LivePart = React.ComponentType<LivePartProps>;

const PARTS = new Map<string, LivePart>();

/** Registers a part a round may name in `live.part`. A second registration of a name replaces the first. */
export function registerLivePart(name: string, part: LivePart): void {
  const key = name.trim();
  if (key) PARTS.set(key, part);
}
/** The part a round names, or null when this Builder does not have it (the picture is drawn instead). */
export const livePart = (name: string | undefined): LivePart | null => (name ? PARTS.get(name.trim()) ?? null : null);
/** The names registered, for the handover and tests. */
export const liveParts = (): string[] => [...PARTS.keys()];

/** Draws `children`; if they throw, `fallback` instead (a live copy never breaks the round view). */
export class LiveBoundary extends React.Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { /* the picture shows instead; nothing to report to J */ }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
