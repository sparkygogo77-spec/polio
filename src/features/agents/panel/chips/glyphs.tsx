/**
 * 🏷 CHIPSNEXT: one symbol per kind of chip, drawn in the chip's own ink. The Iterations, Gemini, Create and Research keys'
 * symbols are the ones on their keys (J, 29 Nov: "I want a matching icon"), so those three are drawn here and the keys
 * take them from here.
 */
import * as React from "react";
import type { ChipKind } from "./look";

type P = { w?: number; h?: number };
const Line = ({ children, fill = "none" }: { children: React.ReactNode; fill?: string }) => (
  <svg aria-hidden width="13" height="13" viewBox="0 0 16 16" fill={fill} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);

/** ♊ NEONFIX: Gemini's four-point spark, for its two keys and their chips. */
export function GeminiGlyph({ w = 12, h = 12 }: P) {
  return (
    <svg aria-hidden data-gemini-glyph="" width={w} height={h} viewBox="0 0 12 12" fill="currentColor">
      <path d="M6 .6c.5 2.900 2.500 4.900 5.400 5.400C8.500 6.500 6.500 8.500 6 11.400 5.500 8.500 3.500 6.500.6 6 3.500 5.500 5.500 3.500 6 .6z" />
    </svg>
  );
}
/** ♊ NEONFIX: Create from research: a page with the spark on it. */
export function CreateGlyph({ w = 12, h = 12 }: P) {
  return (
    <svg aria-hidden data-create-glyph="" width={w} height={h} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round">
      <path d="M2.2 1.2h5.200l2.400 2.400v7.200H2.200z" />
      <path d="M6 4.300c.25 1.300 1 2.050 2.300 2.300C7 6.850 6.250 7.600 6 8.900 5.750 7.600 5 6.850 3.700 6.600 5 6.350 5.750 5.600 6 4.300z" fill="currentColor" stroke="none" />
    </svg>
  );
}
export function ResearchGlyph({ w = 14, h = 12 }: P) {
  return (
    <svg aria-hidden data-research-glyph="" width={w} height={h} viewBox="0 0 14 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <circle cx="5.5" cy="5" r="3.6" />
      <path d="M8.2 7.7 L12 11.2" />
    </svg>
  );
}
/** ✏ MARKPROMPT: the Iterations key's own glyph, for the key and for its chip in the words. */
export function IterGlyph({ w = 20, h = 14 }: P) {
  return (
    <svg aria-hidden data-iter-glyph="" width={w} height={h} viewBox="0 0 20 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
      <circle cx="4.5" cy="9" r="3.6" />
      <path d="M10 1.6 L13.6 12.4 L6.4 12.4 Z" />
      <path d="M13.2 5.6 h4.6 v6.8 h-4.6 z M13.2 5.6 l1.4 -1.4 h4.6 l-1.4 1.4 M19.2 4.2 v6.8 l-1.4 1.4" />
    </svg>
  );
}

export function ChipGlyph({ kind, create }: { kind: ChipKind; create?: boolean }) {
  switch (kind) {
    case "note": return <Line><path d="M3 2.5h10v7l-4 4H3z" /><path d="M9 13.5v-4h4" /></Line>;
    case "chat": return <Line><path d="M2.5 3h11v8h-6l-3 2.500V11h-2z" /></Line>;
    case "pic": return <Line><rect x="2" y="3" width="12" height="10" rx="1.500" /><path d="m3 12 3.500-4 2.500 2.500 2-2 2.500 3" /></Line>;
    case "model": return <Line><path d="M8 2v12M2.800 5l10.400 6M13.200 5 2.800 11" /></Line>;
    case "file": return <Line><path d="M4 2h5.500L13 5.500V14H4z" /><path d="M6.500 8h4M6.500 11h4" /></Line>;
    case "ask": return <Line><path d="M5.500 6a2.500 2.500 0 1 1 3.600 2.200C8.300 8.700 8 9.200 8 10" /><path d="M8 13v.1" /></Line>;
    case "research": return <ResearchGlyph />;
    case "gem": return create ? <CreateGlyph /> : <GeminiGlyph />;
    case "nano": return <Line><path d="M4 2.500c0 6 3 9.500 9.500 9.500-2 2.500-11.500 2-11-9z" /></Line>;
    case "ui": return <Line><circle cx="8" cy="8" r="4.500" /><path d="M8 1v4M8 11v4M1 8h4M11 8h4" /></Line>;
    case "iter": return <IterGlyph w={17} h={12} />;
    case "tag": return <Line><path d="M3 6h10M3 10h10M6.500 2.500l-1.500 11M11 2.500l-1.500 11" /></Line>;
  }
}
