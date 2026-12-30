"use client";
import * as React from "react";
import { DropdownMenu as D } from "radix-ui";
import { registry } from "@/core/registry";
import { useActions } from "@/core/actions";
import { play } from "@/core/audio/engine";
import { isTypingTarget } from "@/core/lib/env";
import type { ContextTarget, MenuEntry } from "@/core/types";
import { MenuEntries, wheelContentClass, type MenuPrimitives } from "@/core/ui/menu-entries";
import { getCtxData } from "./ctx";
import { MenuGuard } from "./MenuGuard";
import { keepCrash } from "@/core/shell/crashLog";

const prims: MenuPrimitives = {
  Item: D.Item,
  CheckboxItem: D.CheckboxItem,
  ItemIndicator: D.ItemIndicator,
  Separator: D.Separator,
  Label: D.Label,
  Sub: D.Sub,
  SubTrigger: D.SubTrigger,
  SubContent: D.SubContent,
  Portal: D.Portal,
  wheel: true,
};

function collectStack(start: EventTarget | null, x: number, y: number): ContextTarget[] {
  const stack: ContextTarget[] = [];
  // Clicks frequently land on an <svg> icon, which is an SVGElement rather than
  // an HTMLElement, so walk the generic Element chain and read the attribute
  // directly — otherwise right-clicking an icon loses every enclosing scope.
  let el: Element | null = start instanceof Element ? start : null;
  while (el) {
    const scope = el.getAttribute("data-ctx");
    if (scope) {
      const id = el.getAttribute("data-ctx-id") ?? "";
      stack.push({ scope, id, data: getCtxData(scope, id), element: el, stack, x, y });
    }
    el = el.parentElement;
  }
  return stack;
}

const isSep = (e: MenuEntry | undefined) => Boolean(e && "type" in e && e.type === "separator");

function tidy(entries: MenuEntry[]): MenuEntry[] {
  const out: MenuEntry[] = [];
  for (const e of entries) {
    if (isSep(e) && (out.length === 0 || isSep(out[out.length - 1]))) continue;
    out.push(e);
  }
  while (out.length && isSep(out[out.length - 1])) out.pop();
  return out;
}

/** Wrap the app once. Every right-click anywhere goes through here. */
export function ContextMenuProvider({ children }: { children: React.ReactNode }) {
  const ctx = useActions();
  const [open, setOpen] = React.useState(false);
  const [pos, setPos] = React.useState({ x: 0, y: 0 });
  const [target, setTarget] = React.useState<ContextTarget | null>(null);
  const [entries, setEntries] = React.useState<MenuEntry[]>([]);
  const [seq, setSeq] = React.useState(0);

  React.useEffect(() => {
    const onContext = (e: MouseEvent) => {
      // Respect canvases/controls (like 3D OrbitControls on the OC 3D Map) that already claimed right-click.
      if (e.defaultPrevented) return;
      const stack = collectStack(e.target, e.clientX, e.clientY);
      // Native menu inside text fields unless a scope explicitly claims them.
      if (stack.length === 0 && isTypingTarget(e.target)) return;
      e.preventDefault();
      let x = e.clientX;
      let y = e.clientY;
      if (x === 0 && y === 0 && e.target instanceof HTMLElement) {
        const r = e.target.getBoundingClientRect();
        x = r.left + 8;
        y = r.top + r.height / 2;
      }
      const page: ContextTarget = { scope: "page", id: window.location.pathname, data: null, element: document.body, stack, x, y };
      const primary = stack[0] ?? page;
      const list: MenuEntry[] = [];
      /* ♊ NEONFIX: one scope's items throwing (a part with a field its menu did not expect) drops that scope's items, not the menu. */
      const itemsOf = (c: { items: (t: ContextTarget, x: typeof ctx) => MenuEntry[] }, t: ContextTarget): MenuEntry[] => {
        try { return c.items(t, ctx) ?? []; } catch (err) { console.error(`[menu] the items for "${t.scope}" threw and were left out.`, err); keepCrash(`menu-items:${t.scope}`, err); return []; }
      };
      for (const t of stack) {
        for (const c of registry.contextMenus.get(t.scope) ?? []) {
          const items = itemsOf(c, t);
          if (items.length) {
            if (list.length) list.push({ type: "separator" });
            list.push(...items);
          }
        }
      }
      for (const c of registry.contextMenus.get("*") ?? []) list.push(...itemsOf(c, primary));
      const shown = tidy(list);
      /* A bare spot belongs to the page's own menu where it has one (the Builder's wheel): it takes the event, with these entries. */
      if (stack.length === 0 && !window.dispatchEvent(new CustomEvent("polio:rightmenu", { cancelable: true, detail: { x, y, entries: shown, target: primary, ctx } }))) {
        setOpen(false);
        return;
      }
      setTarget(primary);
      setEntries(shown);
      setPos({ x, y });
      setSeq((n) => n + 1);
      setOpen(true);
      play("open");
    };
    window.addEventListener("contextmenu", onContext);
    return () => window.removeEventListener("contextmenu", onContext);
  }, [ctx]);

  return (
    <>
      {children}
      <D.Root
        open={open}
        onOpenChange={(v) => {
          if (!v) play("close");
          setOpen(v);
        }}
        modal={false}
      >
        <D.Trigger asChild>
          <span aria-hidden tabIndex={-1} style={{ position: "fixed", left: pos.x, top: pos.y, width: 0, height: 0, pointerEvents: "none" }} />
        </D.Trigger>
        <D.Portal>
          <D.Content side="right" align="start" sideOffset={2} collisionPadding={8} data-rightmenu="" className={wheelContentClass} onCloseAutoFocus={(e) => e.preventDefault()}>
            {target ? <MenuGuard id="list" resetKey={seq} onError={() => setOpen(false)}><MenuEntries entries={entries} target={target} ctx={ctx} M={prims} /></MenuGuard> : null}
          </D.Content>
        </D.Portal>
      </D.Root>
    </>
  );
}
