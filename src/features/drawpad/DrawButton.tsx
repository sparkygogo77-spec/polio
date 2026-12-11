"use client";
/**
 * ✏️ DRAWPAD: the top bar's Draw button, beside Mark up's pencil.
 * 🖼 PASTEPIC3 (J, 11 Dec 2026: "this subinterface should be a one that opens over whatever is under it not its own
 * page … i only want the paste one"): Draw opens the one picture editor on blank paper, over whatever is on screen;
 * no page of its own. With a picture already open, Draw is that picture.
 */
import { Brush } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/core/ui/button";
import { Tooltip } from "@/core/ui/tooltip";
import { openPaper, usePastePic } from "@/features/studio/pastepic/store";
import { paperSize } from "@/features/studio/pastepic/room";

export const DRAW_PATH = "/draw";
const ON_SITE = /^\/(builder|studio|home)(\/|$)/;

/** Open the editor on blank paper (on the Builder: the editor lives on its pages). */
export function openDraw(go?: (path: string) => void) {
  if (typeof window === "undefined") return;
  if (!ON_SITE.test(window.location.pathname) && go) go("/builder");
  const s = paperSize();
  void openPaper(s.w, s.h);
}

export function DrawButton() {
  const path = usePathname() ?? "";
  const router = useRouter();
  const on = usePastePic((s) => s.steps.length > 0);
  return (
    <Tooltip content="Draw: pen, colours, shapes and text over what is on screen; Done puts it in your prompt">
      <Button variant={on ? "subtle" : "ghost"} size="sm" aria-pressed={on} aria-label="Draw" data-drawpad-button="" onClick={() => openDraw(ON_SITE.test(path) ? undefined : (p) => router.push(p))}>
        <Brush />
        Draw
      </Button>
    </Tooltip>
  );
}
