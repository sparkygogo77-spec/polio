"use client";
import * as React from "react";
import { create } from "zustand";
import type { SystemMountProps } from "@/systems/types";

/**
 * Generic floating-system slot owned strictly by the single `systemsHost` feature.
 * Core Builder (`AppShell.tsx`) mounts ONLY this tiny slot — ZERO system code,
 * Three.js, or Web Audio loads until a user explicitly opens a floating system.
 */
type FloatState = {
  activeId: string | null;
  openFloat: (id: string) => void;
  closeFloat: () => void;
};

export const useFloatingSystem = create<FloatState>((set) => ({
  activeId: null,
  openFloat: (id) => set({ activeId: id }),
  closeFloat: () => set({ activeId: null }),
}));

export function SystemsFloatMount() {
  const activeId = useFloatingSystem((s) => s.activeId);
  const openFloat = useFloatingSystem((s) => s.openFloat);
  const closeFloat = useFloatingSystem((s) => s.closeFloat);
  const [Comp, setComp] = React.useState<React.ComponentType<SystemMountProps> | null>(null);

  React.useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const req = qs.get("floatSystem") || (qs.has("equalizer") ? "equalizer" : null);
    if (req) openFloat(req);
  }, [openFloat]);

  React.useEffect(() => {
    if (!activeId) {
      setComp(null);
      return;
    }
    let alive = true;
    void import("@/systems/registry")
      .then((reg) => reg.getSystemById(activeId))
      .then((manifest) => (manifest?.loadFloat ? manifest.loadFloat() : null))
      .then((mod) => {
        if (alive) setComp(() => (mod ? mod.default : null));
      })
      .catch(() => {
        if (alive) setComp(null);
      });
    return () => {
      alive = false;
    };
  }, [activeId]);

  if (!activeId || !Comp) return null;
  return <Comp systemId={activeId} onExit={closeFloat} />;
}
