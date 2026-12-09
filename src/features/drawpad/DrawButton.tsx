"use client";
/** ✏️ DRAWPAD: the top bar's Draw button, beside Mark up's pencil: opens the drawing pad as a tab in the workspace. */
import { Brush } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/core/ui/button";
import { Tooltip } from "@/core/ui/tooltip";
import { openPage, useWorkspacePages } from "@/core/shell/workspacePages";

export const DRAW_PATH = "/draw";

export function DrawButton() {
  const path = usePathname() ?? "";
  const router = useRouter();
  const on = useWorkspacePages((s) => s.shown && s.active === DRAW_PATH);
  const open = () => {
    openPage(DRAW_PATH, "Draw");
    /* The workspace lives on the Builder: from anywhere else, go there with the pad open. */
    if (!path.startsWith("/builder")) router.push("/builder");
  };
  return (
    <Tooltip content="Draw: a drawing pad in your workspace (pen, colours, shapes, text); save it or send it to a chat">
      <Button variant={on ? "subtle" : "ghost"} size="sm" aria-pressed={on} aria-label="Draw" data-drawpad-button="" onClick={open}>
        <Brush />
        Draw
      </Button>
    </Tooltip>
  );
}
