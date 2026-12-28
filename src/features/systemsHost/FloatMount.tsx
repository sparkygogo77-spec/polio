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

  React.useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const req = qs.get("floatSystem") || (qs.has("equalizer") ? "equalizer" : null);
    if (req) openFloat(req);
  }, [openFloat]);

  return activeId ? <FloatingView key={activeId} activeId={activeId} closeFloat={closeFloat} /> : null;
}

function FloatingView({ activeId, closeFloat }: { activeId: string; closeFloat: () => void }) {
  const [Comp, setComp] = React.useState<React.ComponentType<SystemMountProps> | null>(null);
  React.useEffect(() => {
    let alive = true;
    let unsubscribe: (() => void) | undefined;
    void Promise.all([import("@/systems/registry"), import("@/systems/store")])
      .then(async ([reg, store]) => {
        if (!alive) return;
        const manifest = reg.getSystemById(activeId);
        if (!manifest?.loadFloat) return closeFloat();
        unsubscribe = store.watchFloatingSystem(activeId, closeFloat);
        if (!unsubscribe) return;
        const mod = await manifest.loadFloat();
        if (alive) setComp(() => mod.default);
      })
      .catch(() => {
        if (alive) closeFloat();
      });
    return () => {
      alive = false;
      unsubscribe?.();
    };
  }, [activeId, closeFloat]);

  if (!activeId || !Comp) return null;
  return <Comp systemId={activeId} onExit={closeFloat} />;
}
