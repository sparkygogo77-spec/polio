"use client";
import * as React from "react";
import dynamic from "next/dynamic";
import { useFloat } from "./float";

/* The paper's own code loads only once something floats (`tests/route-split.mjs`). */
const FloatPaper = dynamic(() => import("./FloatPaper").then((m) => m.FloatPaper), { ssr: false });

export function FloatPaperSlot() {
  const path = useFloat((s) => s.path);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  return mounted && path ? <FloatPaper path={path} /> : null;
}
