"use client";
/**
 * 🏷️ KINDS on the Download list: a finished file's kind (its icon and word) and, when its chat wrote them, the ways
 * to run or install it. One line under the card's name.
 */
import * as React from "react";
import { KindIcon } from "./KindIcon";
import { Ways } from "./Ways";
import { KIND_WORDS, kindOf, type Way } from "./kinds";

export function FileKind({ file }: { file: { path: string; kind?: string; ways?: Way[] } }) {
  const kind = kindOf(file);
  return (
    <div data-file-kind={kind} style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 11, color: "#b9c6d8" }}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><KindIcon kind={kind} size={13} /> {KIND_WORDS[kind].one}</span>
      <Ways ways={file.ways ?? []} />
    </div>
  );
}
