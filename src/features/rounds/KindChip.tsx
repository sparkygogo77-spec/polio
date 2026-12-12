"use client";
/** ⭐ RATEPLUS: what kind of question it is, in its own colour (J, 12 Dec: "i want questions to specify more what type of question it is"). */
import * as React from "react";
import { KIND, type Kind } from "./rateRules";

export function KindChip({ kind, small = false, style }: { kind: Kind; small?: boolean; style?: React.CSSProperties }) {
  const k = KIND[kind];
  return (
    <span data-round-kind={kind} title={`This one is about the ${k.name.toLowerCase()}`} className="inline-flex shrink-0 items-center" style={{ gap: 3, padding: small ? "0 5px" : "1px 7px", borderRadius: 999, fontSize: small ? 10 : 11, lineHeight: 1.5, fontWeight: 800, whiteSpace: "nowrap", color: k.colour, background: `${k.colour}1f`, border: `1px solid ${k.colour}88`, ...style }}>
      <span aria-hidden>{k.icon}</span>{k.name}
    </span>
  );
}
