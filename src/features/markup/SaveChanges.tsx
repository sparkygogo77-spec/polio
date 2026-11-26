"use client";
/**
 * 🖍️ PICKMARK: SAVE CHANGES, IN THE TOP BAR (J, 26 Nov 2026: "when im done i want a button somewhere in the top bar
 * that saves the changes of the etnire thing as a graphed image … just one screenshot").
 *
 * It is there only while something on the board is changed (its count beside it). One press: one picture of the
 * board with every change outlined and numbered, as one line in the coordinator's line (`boardEdits.ts`). Nothing
 * opens; the line is sent with his next message like any other mark.
 */
import * as React from "react";
import { Save } from "lucide-react";
import { Button } from "@/core/ui/button";
import { Tooltip } from "@/core/ui/tooltip";
import { boardLinesOf, saveBoardChanges, useBoardSave, watchBoardEdits } from "./boardEdits";
import { loadKept, useKept } from "./kept";

export function SaveChangesKey() {
  React.useEffect(() => loadKept(), []);
  React.useEffect(() => watchBoardEdits(), []);
  const n = useKept((s) => boardLinesOf(s.edits).length);
  const busy = useBoardSave((s) => s.busy);
  if (!n && !busy) return null;
  const words = `Save changes: ${n} board change${n === 1 ? "" : "s"} as one picture, in your line`;
  return (
    <Tooltip content={words}>
      <Button variant="default" size="sm" data-save-changes={n} data-busy={busy ? "1" : undefined} aria-label={words} disabled={busy} onClick={() => void saveBoardChanges()} className="gap-1.5">
        <Save />
        <span>{busy ? "Saving…" : "Save changes"}</span>
        <b data-save-changes-count="" className="tabular-nums">{n}</b>
      </Button>
    </Tooltip>
  );
}
