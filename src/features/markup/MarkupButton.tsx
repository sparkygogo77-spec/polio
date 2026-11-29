"use client";
/** The board's top-bar button for ✍️ Mark up: just a pencil (J, 22 Nov), named by its tooltip and aria-label. The coordinator panel has none of its own. */
import { Pencil } from "lucide-react";
import { Button } from "@/core/ui/button";
import { Tooltip } from "@/core/ui/tooltip";
import { toggleMarkup, useMarkup } from "./store";
import { useStartKeys } from "./startKeys";

export function MarkupButton() {
  const on = useMarkup((s) => s.on);
  /* ⌨️ START KEYS: the keys that start Mark up and the crosshair live with the button, wherever the Builder is open. */
  useStartKeys();
  return (
    <Tooltip content={on ? "Leave mark-up" : "Mark up: draw on the Builder to show the coordinator what is wrong; each stroke names what it touches"}>
      <Button variant={on ? "subtle" : "ghost"} size="sm" aria-pressed={on} aria-label="Mark up" data-markup-button="" onClick={toggleMarkup}>
        <Pencil />
      </Button>
    </Tooltip>
  );
}
