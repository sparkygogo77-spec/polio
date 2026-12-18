"use client";
import type { ReactNode } from "react";
import { usePartLook } from "./partLook";

/** Keep the timestamp, quote, author and controls independent of the editable text. */
export function MessageWords({ mine = false, children }: { mine?: boolean; children: ReactNode }) {
  const part = mine ? "notes" : "responses";
  const look = usePartLook(part);
  return <span data-part-look={part} style={{ minWidth: 0, overflowWrap: "anywhere", ...look }}>{children}</span>;
}
