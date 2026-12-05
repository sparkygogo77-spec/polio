"use client";
/** 🧪 MODELPIPE: the Research link of the model J has picked in the sandbox; it floats the report beside the work. */
import * as React from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { BookOpen } from "lucide-react";
import { useSandbox } from "@/features/creatures/sandbox";
import { useFloat } from "@/features/research/float";
import { reportsOf } from "./pipe";

const FloatPaper = dynamic(() => import("@/features/research/FloatPaper").then((m) => m.FloatPaper), { ssr: false });

/* The board's own floating paper is hidden under a model view: this draws the same paper over the view. */
function PaperOverView() {
  const path = useFloat((s) => s.path);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  if (!mounted || !path) return null;
  return createPortal(
    <div data-modelpipe-paper="" style={{ position: "fixed", inset: 0, zIndex: 58, pointerEvents: "none" }}>
      <style>{"[data-modelpipe-paper] > section { pointer-events: auto }"}</style>
      <FloatPaper path={path} />
    </div>,
    document.body,
  );
}

export function ResearchLink({ model, style }: { model: string; style?: React.CSSProperties }) {
  const picked = useSandbox((s) => (s.selected === "main" ? null : s.guests.find((g) => g.id === s.selected)?.url ?? null));
  return (
    <>
      {reportsOf(picked ?? model).map((r) => (
        <button key={r.id} type="button" data-research-link={r.id} title={`Open this model's research (${r.id}) beside the view`}
          className="tactile inline-flex items-center gap-1" style={style} onClick={() => useFloat.setState({ path: `/research/${r.id}` })}>
          <BookOpen style={{ width: 12, height: 12 }} />{r.label}
        </button>
      ))}
      <PaperOverView />
    </>
  );
}
