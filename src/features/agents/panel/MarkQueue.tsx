"use client";
/**
 * 🧹 PANEL3 (J's Mark up, 18 Nov 2026, 23:53, mark 2): "lets make the notes for markup instead queue in line 3 as a
 * pencil mark if its a drawn line or thing or ofcourse the blue crosshair symbol we have … will be placed where the
 * cursor is".
 *
 * Mark up's waiting edits, one small symbol each, on the panel's terminal line just before its blinking cursor: a
 * pencil for something drawn (a stroke or an area), the blue crosshair for a pick (a part moved, swapped or renamed).
 * Hover names the edit. No note box: the words for them are typed in the coordinator's message box.
 */
import * as React from "react";
import { Move, Pencil } from "lucide-react";
import { CHIP } from "@/features/markup/Chip";
import { rowWords, type Edit } from "@/features/markup/edits";
import { loadKept, shownN, useKept } from "@/features/markup/kept";

/** A drawn edit (stroke, area) is a pencil; a picked one (move, swap, rename) the blue crosshair. */
export const markSymbol = (e: Pick<Edit, "kind">): "pencil" | "pick" => (e.kind === "stroke" || e.kind === "area" ? "pencil" : "pick");

export function MarkQueue({ size = 12 }: { size?: number }) {
  React.useEffect(() => loadKept(), []);
  const edits = useKept((s) => s.edits);
  if (!edits.length) return null;
  return (
    <span data-mark-queue={edits.length} className="inline-flex shrink-0 items-center" style={{ gap: 3, marginRight: 4 }}>
      {edits.map((e, i) => {
        const kind = markSymbol(e);
        const words = `${shownN(i)}. ${rowWords(e)}`;
        return (
          <span key={e.id} data-mark-symbol={kind} title={words} aria-label={words} className="inline-flex items-center" style={{ color: kind === "pick" ? CHIP.blue : "#f6f1ff" }}>
            {kind === "pick" ? <Move style={{ width: size, height: size }} /> : <Pencil style={{ width: size, height: size }} />}
          </span>
        );
      })}
    </span>
  );
}
