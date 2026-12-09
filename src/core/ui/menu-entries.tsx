"use client";
/**
 * Shared renderer that turns declarative MenuEntry[] into Radix menu items.
 * Used by both the context menu and dropdown menus so modules describe menus
 * once and never touch Radix directly.
 */
import * as React from "react";
import { Check, ChevronRight } from "lucide-react";
import { cn } from "@/core/lib/cn";
import { play } from "@/core/audio/engine";
import type { ActionContext, ContextTarget, MenuEntry, MenuItemDef } from "@/core/types";
import { Kbd } from "./kbd";

type AnyProps = { className?: string; children?: React.ReactNode };
type TriggerProps = AnyProps & { disabled?: boolean };
type ItemProps = TriggerProps & { onSelect?: (e: Event) => void };
type CheckProps = ItemProps & { checked?: boolean; onCheckedChange?: (v: boolean) => void };

/** The subset of a Radix menu namespace we need. Both ContextMenu and DropdownMenu satisfy it. */
export interface MenuPrimitives {
  Item: React.ComponentType<ItemProps>;
  CheckboxItem: React.ComponentType<CheckProps>;
  ItemIndicator: React.ComponentType<AnyProps>;
  Separator: React.ComponentType<AnyProps>;
  Label: React.ComponentType<AnyProps>;
  Sub: React.ComponentType<{ children?: React.ReactNode }>;
  SubTrigger: React.ComponentType<TriggerProps>;
  SubContent: React.ComponentType<AnyProps & { sideOffset?: number; alignOffset?: number }>;
  Portal: React.ComponentType<{ children?: React.ReactNode }>;
  /** The right-click menu's look: the part wheel's blue and red buttons. */
  wheel?: boolean;
}

export const menuContentClass =
  "z-[70] min-w-[190px] max-w-[320px] overflow-hidden rounded-md border border-border glass p-1 text-xs text-fg shadow-pop animate-pop";
export const menuItemClass =
  "relative flex h-[26px] cursor-default select-none items-center gap-2 rounded-sm px-2 text-xs outline-none data-[highlighted]:bg-hover data-[highlighted]:text-fg data-[disabled]:opacity-40 data-[disabled]:pointer-events-none [&_svg]:size-3.5 [&_svg]:text-fg-muted data-[highlighted]:[&_svg]:text-fg";
/* The right-click menu wears the part wheel's colours (blue 205, crimson 18) and its bigger buttons. */
export const wheelContentClass =
  "z-[70] flex w-[272px] max-h-[var(--radix-dropdown-menu-content-available-height)] flex-col gap-1 overflow-y-auto overflow-x-hidden rounded-xl border border-[oklch(0.44_0.14_205)] glass p-1.5 text-xs text-fg shadow-pop animate-pop";
export const wheelItemClass =
  "relative flex min-h-9 shrink-0 cursor-default select-none items-center gap-2 rounded-lg border border-[oklch(0.44_0.14_205)] bg-[oklch(0.66_0.155_205)] px-2.5 py-1 text-xs font-semibold text-[oklch(0.99_0_0)] [text-shadow:0_1px_2px_oklch(0.25_0.08_205/0.75)] outline-none data-[highlighted]:bg-[oklch(0.74_0.17_205)] data-[disabled]:opacity-40 data-[disabled]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0";
const wheelDangerClass = "border-[oklch(0.44_0.14_18)] bg-[oklch(0.62_0.19_18)] data-[highlighted]:bg-[oklch(0.68_0.2_18)]";

export const menuLabelClass = "px-2 pt-1.5 pb-1 text-small font-medium uppercase tracking-wider text-fg-faint";
export const menuSeparatorClass = "-mx-1 my-1 h-px bg-border";

export function MenuEntries({
  entries,
  target,
  ctx,
  M,
}: {
  entries: MenuEntry[];
  target: ContextTarget;
  ctx: ActionContext;
  M: MenuPrimitives;
}) {
  const contentClass = M.wheel ? wheelContentClass : menuContentClass;
  const itemClass = M.wheel ? wheelItemClass : menuItemClass;
  return (
    <>
      {entries.map((entry, i) => {
        if ("type" in entry && entry.type === "separator") return <M.Separator key={entry.id ?? `sep-${i}`} className={menuSeparatorClass} />;
        if ("type" in entry && entry.type === "label")
          return (
            <M.Label key={entry.id ?? `label-${i}`} className={menuLabelClass}>
              {entry.label}
            </M.Label>
          );
        const item = entry as MenuItemDef;
        const Icon = item.icon;
        const body = (
          <>
            {Icon ? <Icon /> : item.checked !== undefined ? <span className="size-3.5" /> : null}
            {M.wheel ? (
              <span data-menu-words="" className="flex min-w-0 flex-1 flex-col leading-tight">
                <span data-menu-label="">{item.label}</span>
                {item.hint ? <span data-menu-hint="" className="text-small font-normal opacity-90">{item.hint}</span> : null}
              </span>
            ) : (
              <>
                <span className={cn("flex-1 truncate", item.danger && "text-down")}>{item.label}</span>
                {item.hint ? <span className="text-small text-fg-faint">{item.hint}</span> : null}
              </>
            )}
            {item.shortcut ? <Kbd className="ml-2">{item.shortcut}</Kbd> : null}
          </>
        );
        if (item.children?.length) {
          return (
            <M.Sub key={item.id}>
              <M.SubTrigger className={itemClass} disabled={item.disabled}>
                {body}
                <ChevronRight className="ml-auto" />
              </M.SubTrigger>
              <M.Portal>
                <M.SubContent className={contentClass} sideOffset={4} alignOffset={-5}>
                  <MenuEntries entries={item.children} target={target} ctx={ctx} M={M} />
                </M.SubContent>
              </M.Portal>
            </M.Sub>
          );
        }
        if (item.checked !== undefined) {
          return (
            <M.CheckboxItem
              key={item.id}
              className={cn(itemClass, "pl-7")}
              checked={item.checked}
              disabled={item.disabled}
              onSelect={() => {
                play(item.checked ? "toggleOff" : "toggleOn");
                item.onSelect?.(target, ctx);
              }}
            >
              <M.ItemIndicator className="absolute left-2 inline-flex items-center">
                <Check className={M.wheel ? undefined : "text-accent!"} />
              </M.ItemIndicator>
              {body}
            </M.CheckboxItem>
          );
        }
        return (
          <M.Item
            key={item.id}
            className={cn(itemClass, item.danger && (M.wheel ? wheelDangerClass : "data-[highlighted]:bg-down/15"))}
            disabled={item.disabled}
            onSelect={() => {
              play(item.danger ? "deny" : "select");
              item.onSelect?.(target, ctx);
            }}
          >
            {body}
          </M.Item>
        );
      })}
    </>
  );
}
