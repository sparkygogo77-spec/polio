"use client";
/**
 * 🖥 CPANEL7 (J, 7 Dec 00:18: "I NEED THE BUILDERS PANEL PUT INTO THE CPANEL THAT WE HAVE FOR THE BUILDER"): the Builder's
 * edit panel (colour, font, size) for the C-Panel part J selected there. Right-click any named part in the C-Panel
 * (`data-part-look`) and it opens, working live on that part through `setPartLook`, kept after a reload.
 *
 * 🎨 HUEFONT (J, 7 Dec 20:26): it was the side board (`fontboard/FontBoard.tsx`), docked beside the C-Panel.
 * 🔤 PANELFONT (J, 10 Dec 19:46: "this menu here should be within the right click menu"): it is the right-click menu
 * now (`fontboard/LookMenu.tsx`), opened at the right-click beside the part. The bar that confirms board looks lives
 * here too.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { LookMenu } from "./fontboard/LookMenu";
import { ConfirmBar } from "./fontboard/ConfirmBar";

type Open = { name: string; pointer: { x: number; y: number }; part: DOMRect; seq: number };

export function PartLookPanel() {
  const [open, setOpen] = React.useState<Open | null>(null);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    setReady(true);
    let seq = 0;
    const show = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target.closest("[data-agents-left] [data-part-look]") : null;
      const n = t?.getAttribute("data-part-look");
      if (!t || !n) return;
      e.preventDefault(); e.stopPropagation();
      setOpen({ name: n, pointer: { x: e.clientX, y: e.clientY }, part: t.getBoundingClientRect(), seq: ++seq });
    };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    document.addEventListener("contextmenu", show, true);
    window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("contextmenu", show, true); window.removeEventListener("keydown", esc); };
  }, []);
  const close = React.useCallback(() => setOpen(null), []);
  if (!ready) return null;
  return createPortal(<>{open ? <LookMenu key={open.seq} name={open.name} pointer={open.pointer} part={open.part} onClose={close} /> : null}<ConfirmBar /></>, document.body);
}
