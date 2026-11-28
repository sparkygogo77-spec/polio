/**
 * 🕹 CONSOLE Part 2: carrying a piece (a tool key, the tool settings, Mark up, a graph) into a New console. The browser's
 * own drag and drop: a press is still a press, and a drag carries the piece's id.
 */
import type * as React from "react";

export const PIECE_TYPE = "application/x-polio-console-piece";

export function dragPiece(e: React.DragEvent, piece: string) {
  e.dataTransfer.setData(PIECE_TYPE, piece);
  e.dataTransfer.setData("text/plain", piece);
  e.dataTransfer.effectAllowed = "copyMove";
}

export const pieceOf = (e: React.DragEvent): string | null => {
  const v = e.dataTransfer.getData(PIECE_TYPE) || e.dataTransfer.getData("text/plain");
  return v && /^(tool:|out:|settings$|markup$)/.test(v) ? v : null;
};
export const carriesPiece = (e: React.DragEvent) => [...e.dataTransfer.types].includes(PIECE_TYPE);
