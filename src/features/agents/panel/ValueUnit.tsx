"use client";
/**
 * QUOTE, part C (J, 2026-11-15: "the data number 63 should stay with the % and maybe have the option to show it in a
 * token format of /1M"): a value with its unit, as one part that knows the field it is read from.
 *
 * `<ValueUnit field="contextPct" value={63} unit="%" />` draws `63%` that never splits across a line break, with
 * `data-value-field="contextPct"` and `data-value="63"` on it. Fixed words between values are plain text.
 * One small shared piece, so the Builder's text editing can reuse it (see handovers/open/quote.md).
 */
import * as React from "react";
import type { ValuePart, TextPart } from "./units";
export * from "./units";


export function ValueUnit({ part }: { part: ValuePart }) {
  const style: React.CSSProperties = { whiteSpace: "nowrap", display: "inline-block" };
  const data = { "data-value-field": part.field, "data-value": String(part.value), "data-value-unit": part.unit ?? "" };
  if (part.onPress) return <button type="button" {...data} title={part.title} onClick={(e) => { e.stopPropagation(); part.onPress!(); }} style={{ ...style, font: "inherit", color: "inherit", background: "transparent", border: 0, padding: 0, cursor: "pointer", textDecoration: "underline dotted", textUnderlineOffset: 2 }}>{part.shown}</button>;
  return <span {...data} title={part.title} style={style}>{part.shown}</span>;
}

/** Parts in a row: values whole, words between them. */
export function Parts({ parts }: { parts: TextPart[] }) {
  return <>{parts.map((p, i) => (p.kind === "words" ? <React.Fragment key={i}>{p.text}</React.Fragment> : <ValueUnit key={i} part={p} />))}</>;
}

