"use client";
/**
 * 🖥 CPANEL7 (J, 7 Dec 00:18: "I NEED THE BUILDERS PANEL PUT INTO THE CPANEL THAT WE HAVE FOR THE BUILDER"): the Builder's
 * edit panel (colour, font, size) for the C-Panel part J selected there. Right-click any named part in the C-Panel
 * (`data-part-look`) and it opens, working live on that part through `setPartLook`, kept after a reload.
 *
 * 🎨 HUEFONT (J, 7 Dec 20:26): it is the side board now (`fontboard/FontBoard.tsx`), docked beside the C-Panel rather
 * than over the words at the pointer; and the bar that confirms board looks for the live panel lives here too.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { FontBoard } from "./fontboard/FontBoard";
import { ConfirmBar } from "./fontboard/ConfirmBar";

export function PartLookPanel() {
  const [name, setName] = React.useState<string | null>(null);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    setReady(true);
    const open = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target.closest("[data-agents-left] [data-part-look]") : null;
      const n = t?.getAttribute("data-part-look");
      if (!t || !n) return;
      e.preventDefault(); e.stopPropagation();
      setName(n);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setName(null); };
    document.addEventListener("contextmenu", open, true);
    window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("contextmenu", open, true); window.removeEventListener("keydown", esc); };
  }, []);
  if (!ready) return null;
  return createPortal(<>{name ? <FontBoard key={name} name={name} onClose={() => setName(null)} /> : null}<ConfirmBar /></>, document.body);
}
