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
 * 🔤 PANELFONT round 2 (J, 11 Dec 03:59: "i still cant customize every part of it properly and it has the background
 * highlighted"): any words in the C-Panel take the right-click (a part with no name goes by its nearest `data-…` mark,
 * `fontboard/anyPart.ts`), and the word the browser selects on a right-click is let go, so nothing turns highlighted.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { LookMenu, type MenuChat } from "./fontboard/LookMenu";
import { ConfirmBar } from "./fontboard/ConfirmBar";
import { anyLookCss, markName, markOf } from "./fontboard/anyPart";
import { stepLook, useAllPartLooks } from "./partLook";
import { ShineCss } from "./StepBits";
import { MenuGuard } from "@/core/context-menu/MenuGuard";

type Open = { name: string; pointer: { x: number; y: number }; seq: number; chat: MenuChat | null };

/** The part a right-click names: its own `data-part-look`, else its nearest `data-…` mark inside the C-Panel. */
function partAt(target: Element): { el: Element; name: string } | null {
  /* J, 30 Dec: "I only tried to change the color of the heading of this message block and it changed the whole thing". A
     heading, and the name over a message, are their own part; beside a chat's title is its title, never the whole card. */
  const small = target.closest("[data-agents-left] :is([data-reply-head],[data-ac-who],[data-ac-fact])");
  if (small) for (const a of ["data-reply-head", "data-ac-who", "data-ac-fact"]) if (small.hasAttribute(a)) return { el: small, name: `el:${a}=${small.getAttribute(a)}` };
  const title = target.closest("[data-ac-status]") ? null : target.closest("[data-ac-row]")?.querySelector("[data-part-look]");
  if (title) return { el: title, name: title.getAttribute("data-part-look")! };
  const text = target.closest("[data-part-look='responses'],span[data-part-look='notes']");
  if (text && !target.closest("button,input,textarea,a,[contenteditable=true]")) return { el: text, name: text.getAttribute("data-part-look")! };
  const left = target.closest("[data-agents-left]");
  if (!left) return null;
  const own = target.closest("[data-part-look]");
  if (own && left.contains(own)) return { el: own, name: own.getAttribute("data-part-look")! };
  /* Not the bar, the inputs J types in, or the menu itself. */
  /* Nor what has its own right-click already: a file tile's menu, a question card's pick. */
  if (target.closest("input, textarea, [contenteditable=true], [data-panelfont-menu], [data-cpanel-files-model], [data-qcards-answer]")) return null;
  const chain: Element[] = [];
  for (let e: Element | null = target; e && e !== left && chain.length < 6; e = e.parentElement) chain.push(e);
  const name = markOf(chain.map((e) => e.getAttributeNames().map((a): [string, string] => [a, e.getAttribute(a) ?? ""])));
  if (!name) return null;
  const el = chain.find((e) => e.hasAttribute(markName(name))) ?? target;
  return { el, name };
}

function AnyLooks() {
  const looks = useAllPartLooks();
  const css = React.useMemo(() => anyLookCss(looks), [looks]);
  return css ? <style data-panelfont-any="">{css}</style> : null;
}

export function PartLookPanel() {
  const [open, setOpen] = React.useState<Open | null>(null);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    /* Ctrl+Z takes back a colour or font while he is in the panel or its menu; in a box he types in, the box's own undo goes first. */
    let here = false;
    const at = (e: Event) => { here = e.target instanceof Element && !!e.target.closest("[data-agents-left],[data-panelfont-menu]"); };
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase(), t = e.target instanceof Element ? e.target : null;
      if (!here || !(e.ctrlKey || e.metaKey) || e.altKey || (k !== "z" && k !== "y")) return;
      if (t?.closest("textarea,[contenteditable=true],input:not([type=range]):not([type=color])") && !t.closest("[data-panelfont-menu]")) return;
      if (stepLook(k === "y" || e.shiftKey ? "redo" : "undo")) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener("pointerdown", at, true); window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", at, true); window.removeEventListener("keydown", key, true); };
  }, []);
  React.useEffect(() => {
    setReady(true);
    let seq = 0;
    const show = (e: MouseEvent) => {
      const hit = e.target instanceof Element ? partAt(e.target) : null;
      if (!hit) return;
      e.preventDefault(); e.stopPropagation();
      /* The browser selects the word under a right-click: let it go, the words are not highlighted. */
      window.getSelection()?.removeAllRanges();
      const pane = hit.name.startsWith("head:") ? hit.el.closest("[data-manager-pane]") : null;
      const chat = pane ? { id: pane.getAttribute("data-manager-pane") ?? "", code: (hit.el.querySelector("[data-manager-name-words]")?.textContent ?? "").trim() } : null;
      setOpen({ name: hit.name, pointer: { x: e.clientX, y: e.clientY }, seq: ++seq, chat: chat?.id ? chat : null });
    };
    document.addEventListener("contextmenu", show, true);
    return () => document.removeEventListener("contextmenu", show, true);
  }, []);
  const close = React.useCallback(() => setOpen(null), []);
  if (!ready) return null;
  return createPortal(<><AnyLooks /><ShineCss />{/* 🖱 RIGHTCRASH: the look menu draws inside the right-click menus' guard: if it throws, it closes, the C-Panel stands. */}
    {open ? <MenuGuard id="look" resetKey={open.seq} onError={close}><LookMenu key={open.seq} name={open.name} pointer={open.pointer} chat={open.chat} onClose={close} /></MenuGuard> : null}<ConfirmBar /></>, document.body);
}
