"use client";
/** 🔲 DRAWBOX: the top-bar button beside Mark up's pencil, and the layer it opens (drawn over the board and the sandbox alike). */
import { SquareDashedMousePointer } from "lucide-react";
import { Button } from "@/core/ui/button";
import { Tooltip } from "@/core/ui/tooltip";
import { DrawboxLayer } from "./DrawboxLayer";
import { toggleDrawbox, useDrawbox } from "./store";

export function DrawboxButton() {
  const on = useDrawbox((s) => s.on);
  const n = useDrawbox((s) => s.boxes.length);
  return (
    <>
      <Tooltip content={on ? "Stop drawing boxes (they stay until sent)" : "Draw a box: press where an icon or interface should live, drag out, and say what goes in it"}>
        <Button variant={on ? "subtle" : "ghost"} size="sm" aria-pressed={on} aria-label="Draw a box" data-drawbox-button={n} onClick={toggleDrawbox}>
          <SquareDashedMousePointer />
        </Button>
      </Tooltip>
      <DrawboxLayer />
    </>
  );
}
