"use client";
/**
 * ⭐ RATEPLUS (J, 12 Dec 2026, a broken picture on a question's row): a question's small picture. The busy Helper sometimes
 * does not answer the first time, so it is asked again twice; with none, the kind's own icon stands there, never a broken one.
 */
import * as React from "react";
import { KIND, type Kind } from "./rateRules";

export function AskPic({ src, kind, style }: { src?: string; kind?: Kind; style?: React.CSSProperties }) {
  const [tries, setTries] = React.useState(0), [off, setOff] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => { setTries(0); setOff(false); return () => { if (timer.current) clearTimeout(timer.current); }; }, [src]);
  const k = KIND[kind ?? "words"];
  if (!src || off) return <span data-ask-pic="icon" aria-hidden className="grid place-items-center" style={{ fontSize: 15, background: `${k.colour}22`, border: `1px solid ${k.colour}66`, boxSizing: "border-box", ...style }}>{k.icon}</span>;
  return <img key={tries} data-ask-pic="picture" src={tries ? `${src}${src.includes("?") ? "&" : "?"}again=${tries}` : src} alt="" loading="lazy" draggable={false} style={{ objectFit: "cover", ...style }}
    onError={() => { if (timer.current) clearTimeout(timer.current); setOff(true); if (tries < 2) timer.current = setTimeout(() => { setTries((n) => n + 1); setOff(false); }, 2500 * (tries + 1)); }} />;
}
