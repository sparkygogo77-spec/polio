"use client";
import * as React from "react";
import dynamic from "next/dynamic";
import { useFloat } from "./float";

/* The paper's own code loads only once something floats (`tests/route-split.mjs`). */
const FloatPaper = dynamic(() => import("./FloatPaper").then((m) => m.FloatPaper), { ssr: false });

/* Singleton mount guard: when a local Studio slot is mounted, the shell slot stays silent so two papers never overlap. */
let localCount = 0;
const listeners = new Set<() => void>();
const notify = () => {
  listeners.forEach((fn) => fn());
};
const subscribeLocal = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
const getLocalActive = () => localCount > 0;
const getServerLocalActive = () => false;

export function FloatPaperSlot({ scope = "local" }: { scope?: "local" | "shell" }) {
  const path = useFloat((s) => s.path);
  const [mounted, setMounted] = React.useState(false);
  const localActive = React.useSyncExternalStore(subscribeLocal, getLocalActive, getServerLocalActive);

  React.useEffect(() => {
    setMounted(true);
    if (scope !== "local") return;
    localCount += 1;
    notify();
    return () => {
      localCount = Math.max(0, localCount - 1);
      notify();
    };
  }, [scope]);

  if (!mounted || !path) return null;
  if (scope === "shell" && localActive) return null;
  return <FloatPaper path={path} inShell={scope === "shell"} />;
}
