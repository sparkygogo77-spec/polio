"use client";
/** 🔦 C117: the way out of the lab: Back, Home and the Builder, there from the first moment (while the lab loads too). */
import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Hammer, Home } from "lucide-react";
import { backHome } from "./labRules";

const key = "tactile inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-panel px-3 text-sm font-semibold text-fg hover:bg-hover";
export function LabNav() {
  return (
    <nav data-fplab-nav="" aria-label="Leave the lab" className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-border bg-panel p-2">
      <button type="button" data-fplab-back="" onClick={() => { if (backHome(window.history.length)) window.location.assign("/builder"); else window.history.back(); }} className={key}><ArrowLeft aria-hidden className="size-4" />Back</button>
      <Link href="/home" data-fplab-home="" className={key}><Home aria-hidden className="size-4" />Home</Link>
      <Link href="/builder" data-fplab-builder="" className={key}><Hammer aria-hidden className="size-4" />Builder</Link>
    </nav>
  );
}
export function LabComing() {
  return <div data-fplab-page="" data-fplab-coming="" className="h-full w-full text-fg"><LabNav /><p role="status" className="p-4 text-sm text-fg-muted">Opening the first-person lab…</p></div>;
}
