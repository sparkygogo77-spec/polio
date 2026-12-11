"use client";
/**
 * ✏️ DRAWPAD's old address, /draw (Home's Draw, an old tab, a link).
 * 🖼 PASTEPIC3 (J, 11 Dec 2026: "this subinterface should be a one that opens over whatever is under it not its own
 * page"): it is no page now. Opening it opens the one picture editor on blank paper over the workspace, and its tab
 * closes itself.
 */
import * as React from "react";
import { useRouter } from "next/navigation";
import { closePage } from "@/core/shell/workspacePages";
import { DRAW_PATH, openDraw } from "./DrawButton";

export function DrawPadPage() {
  const router = useRouter();
  React.useEffect(() => {
    /* Typed as an address: the editor lives on the Builder's pages. */
    openDraw((p) => router.replace(p));
    closePage(DRAW_PATH);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
