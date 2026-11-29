"use client";

import { useId, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { Check } from "lucide-react";
import { costLine, type Fruit } from "./logic";

/** What every way is handed: the answer so far, and how to change it. */
export interface Answer { picks: string[]; text?: string }
export interface WayProps {
  answer: Answer;
  setAnswer: (a: Answer) => void;
  /** What was sent, once it has been. */
  sent?: string;
  send: () => void;
  unsend: () => void;
}

export const hueVar = (hue: number): CSSProperties => ({ ["--fh" as string]: hue });

/**
 * Card look G ("Clip Label"): black, a hairline, one clipped top-right
 * corner; kept, the hairline and a bar down the left take the option's colour.
 */
export function G({ hue, on, className = "", children, ...rest }: { hue?: number; on?: boolean; children: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`fp-g ${on ? "fp-on" : ""} ${className}`} style={hue === undefined ? undefined : hueVar(hue)} {...rest}>
      <div className="fp-g-in">{children}</div>
    </div>
  );
}

export function Tick({ on }: { on: boolean }) {
  return <span className={`fp-tick ${on ? "fp-tick-on" : ""}`} aria-hidden>{on ? <Check size={12} strokeWidth={3} /> : null}</span>;
}

/** Name, what it gives, what it costs: the three lines a real option has. */
export function Lines({ f, note = false, small = false }: { f: Fruit; note?: boolean; small?: boolean }) {
  return (
    <div className={`fp-lines ${small ? "fp-lines-s" : ""}`}>
      <div className="fp-name">{f.name}</div>
      <div className="fp-gives">{f.gives}</div>
      <div className="fp-cost">{costLine(f)}</div>
      {note ? <div className="fp-note">{f.note}</div> : null}
    </div>
  );
}

const stem = "oklch(0.5 0.09 70)", leaf = "oklch(0.72 0.19 140)";

/** The option's picture: drawn here, so the lab needs no image files. */
export function FruitArt({ id, size = 96, className = "" }: { id: string; size?: number; className?: string }) {
  /* An id of its own: a gradient inside a hidden tab draws nothing for the copies that share its id. */
  const g = `fp-grad-${id}-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const body: Record<string, ReactNode> = {
    apple: (
      <>
        <path d="M50 31C31 17 11 34 15 59c3 21 20 33 35 25 15 8 32-4 35-25 4-25-16-42-35-28Z" fill={`url(#${g})`} />
        <path d="M50 31c0-8 3-14 9-19" stroke={stem} strokeWidth="3.5" strokeLinecap="round" fill="none" />
        <path d="M57 21c7-9 18-9 24-5-5 9-16 12-24 5Z" fill={leaf} />
      </>
    ),
    banana: (
      <>
        <path d="M14 30c2 38 40 62 76 36 2-2 1-5-2-4-28 9-54-6-62-33-1-4-12-4-12 1Z" fill={`url(#${g})`} />
        <path d="M14 30c0-5 11-5 12-1l-2-9c-1-3-7-3-8 0Z" fill={stem} />
        <path d="M24 44c10 22 34 34 58 24" stroke="oklch(0.7 0.15 85)" strokeWidth="2" fill="none" strokeLinecap="round" />
      </>
    ),
    cherry: (
      <>
        <path d="M54 12C44 30 36 40 32 54M54 12c6 18 12 30 14 44" stroke={stem} strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M54 12c8-8 20-7 26-1-7 8-18 9-26 1Z" fill={leaf} />
        <circle cx="31" cy="70" r="18" fill={`url(#${g})`} />
        <circle cx="69" cy="72" r="18" fill={`url(#${g})`} />
      </>
    ),
    grape: (
      <>
        <path d="M50 22c0-6 2-10 6-14" stroke={stem} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path d="M54 14c8-7 19-5 24 1-7 7-17 7-24-1Z" fill={leaf} />
        {[[31, 34], [50, 32], [69, 34], [40, 49], [60, 49], [31, 62], [50, 64], [69, 62], [40, 77], [60, 77], [50, 90]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="10.5" fill={`url(#${g})`} />)}
      </>
    ),
    mango: (
      <>
        <path d="M20 62C11 36 40 12 67 21c23 8 27 37 10 54-17 17-49 13-57-13Z" fill={`url(#${g})`} />
        <path d="M66 21c1-5 4-8 8-10" stroke={stem} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path d="M71 14c8-5 17-2 20 4-7 5-15 4-20-4Z" fill={leaf} />
      </>
    ),
    pear: (
      <>
        <path d="M50 17c-11 0-11 14-13 24-3 14-17 18-15 34 2 16 17 20 28 20s26-4 28-20c2-16-12-20-15-34-2-10-2-24-13-24Z" fill={`url(#${g})`} />
        <path d="M50 17c0-5 2-9 6-12" stroke={stem} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      </>
    ),
  };
  const hue: Record<string, [number, number]> = { apple: [35, 15], banana: [102, 88], cherry: [15, 0], grape: [315, 295], mango: [85, 35], pear: [128, 140] };
  const [h1, h2] = hue[id] ?? [200, 220];
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={`fp-art ${className}`} aria-hidden>
      <defs>
        <radialGradient id={g} cx="0.36" cy="0.3" r="0.85">
          <stop offset="0" stopColor={`oklch(0.9 0.14 ${h1})`} />
          <stop offset="0.45" stopColor={`oklch(0.74 0.21 ${h1})`} />
          <stop offset="1" stopColor={`oklch(0.5 0.19 ${h2})`} />
        </radialGradient>
      </defs>
      {body[id]}
    </svg>
  );
}
