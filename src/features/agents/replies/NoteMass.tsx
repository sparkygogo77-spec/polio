"use client";

import { create } from "zustand";

export interface Landed { id: string; label: string; ink: string }
export const useLanded = create<{ list: Landed[] }>(() => ({ list: [] }));

// Retain the old call signature for consumers that still import the widget.
export function NoteMass(_props: { coordId: string; lastAt: (id: string) => string; onGrow: () => void }) {
  return null;
}
