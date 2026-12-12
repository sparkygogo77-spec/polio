"use client";
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { createPortal } from "react-dom";
import { CORNER_MAX, LAYERS, cornerRoom, setCornerSlot, useCorner, type CornerRoom } from "@/core/layers";
import { AlertTriangle, Bell, CheckCircle2, ChevronDown, ChevronUp, X, XCircle } from "lucide-react";
import { useToasts } from "./store";
import { useSettingValue } from "@/core/settings/useSetting";
import { cn } from "@/core/lib/cn";
import { Button } from "@/core/ui/button";
import { useFlashOnChange } from "@/core/feedback/useFlashOnChange";
import type { Level, ToastItem } from "@/core/types";

const LEVEL_ICON = { info: Bell, success: CheckCircle2, warn: AlertTriangle, error: XCircle } as const;
const LEVEL_COLOR: Record<Level, string> = { info: "text-info", success: "text-up", warn: "text-warn", error: "text-down" };
const LEVEL_STRIPE: Record<Level, string> = { info: "bg-info", success: "bg-up", warn: "bg-warn", error: "bg-down" };

function Toast({ t }: { t: ToastItem }) {
  const dismiss = useToasts((s) => s.dismissToast);
  const hold = useToasts((s) => s.holdToast);
  const release = useToasts((s) => s.releaseToast);
  const pauseOnHover = useSettingValue<boolean>("behaviour.pauseOnHover");
  const Icon = t.icon ?? LEVEL_ICON[t.level];
  const ref = useFlashOnChange(t.rev);
  const [hover, setHover] = React.useState(false);
  /*
   * A LONG MESSAGE CAN BE OPENED. The body was one truncated line with no way
   * to read the rest — the import's report, a refusal's reason — and the one
   * control on the card, Dismiss, sat where anything else would have gone.
   * The card now has a column of its own on the right: Dismiss at the top,
   * Open below it, never over each other, and an open card holds still until
   * it is closed again (`tests/toast-reach.mjs`).
   */
  const [open, setOpen] = React.useState(false);
  const long = !!t.body && !t.diff && (t.body.length > 44 || t.body.includes("\n"));
  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) hold(t.id); else release(t.id);
  };
  const total = Math.max(1, t.expiresAt - t.createdAt);
  return (
    <div
      ref={ref}
      role="status"
      onMouseEnter={() => { setHover(true); if (pauseOnHover) hold(t.id); }}
      onMouseLeave={() => { setHover(false); release(t.id); }}
      className="pointer-events-auto relative w-80 overflow-hidden rounded-md border border-border glass shadow-pop animate-toast-in"
    >
      <div className={cn("absolute inset-y-0 left-0 w-0.5", LEVEL_STRIPE[t.level])} />
      <div className="flex items-start gap-2 py-2 pl-3 pr-2">
        <Icon className={cn("mt-0.5 size-3.5 shrink-0", LEVEL_COLOR[t.level])} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {/* Somewhere to go — a commit, a live site — used to be reachable
                by clicking the feed row. There is no feed, so the card's own
                title is the link. */}
            {t.href ? (
              <a href={t.href} target="_blank" rel="noopener noreferrer" className="truncate text-xs font-medium text-fg underline decoration-dotted underline-offset-2 hover:text-accent">
                {t.title}
              </a>
            ) : (
              <span className="truncate text-xs font-medium text-fg">{t.title}</span>
            )}
            {t.count > 1 ? <span className="num rounded-xs bg-elevated px-1 text-small text-fg-muted">×{t.count}</span> : null}
          </div>
          {t.diff ? <div className="num mt-0.5 text-plain text-fg-muted">{`${t.diff.fromLabel} → ${t.diff.toLabel}`}</div> : t.body ? (
            <div
              data-toast-body={open ? "open" : "closed"}
              className={cn("mt-0.5 text-plain text-fg-muted", open ? "max-h-[50vh] overflow-y-auto whitespace-pre-wrap break-words" : "truncate", long && !open && "cursor-pointer")}
              onClick={long && !open ? toggle : undefined}
              title={long && !open ? "Open the whole message" : undefined}
            >
              {t.body}
            </div>
          ) : null}
          {t.action ? (
            <Button variant="link" size="xs" className="mt-1 h-auto" onClick={t.action.onClick}>
              {t.action.label}
            </Button>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-col items-center gap-0.5">
          <Button variant="ghost" size="iconXs" aria-label="Dismiss" data-toast-dismiss="" sound="close" onClick={() => dismiss(t.id)}>
            <X />
          </Button>
          {long ? (
            <Button variant="ghost" size="iconXs" aria-label={open ? "Close the message" : "Open the whole message"} aria-expanded={open} data-toast-expand="" onClick={toggle}>
              {open ? <ChevronUp /> : <ChevronDown />}
            </Button>
          ) : null}
        </div>
      </div>
      <div
        key={t.rev}
        className={cn("h-px bg-accent/60 origin-left", hover && pauseOnHover && "[animation-play-state:paused]")}
        style={{ animation: `toast-drain ${total}ms linear forwards` }}
      />
      <style>{`@keyframes toast-drain{from{transform:scaleX(1)}to{transform:scaleX(0)}}`}</style>
    </div>
  );
}

export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  const position = useSettingValue<string>("feed.toastPosition");
  const pos =
    position === "top-right"
      ? "top-[calc(var(--topbar-h)+8px)] right-3 items-end"
      : position === "top-left"
        ? "top-[calc(var(--topbar-h)+8px)] left-3 items-start"
        : position === "bottom-left"
          ? "bottom-2 left-3 items-start"
          : position === "bottom-center"
            ? "bottom-2 left-1/2 -translate-x-1/2 items-center"
            : "bottom-2 right-3 items-end";
  const corner = !position || position === "bottom-right";
  const bottom = position?.startsWith("bottom");
  /*
   * 🧱 LAYERS: ONE STACK IN THE CORNER. Toasts and the naming cards used to
   * keep two piles in the same bottom-right corner and lie over each other's
   * buttons, and both lay over an open round's Choose / Tweak / Grid row.
   * Now the corner is one stack, drawn at the page root on its own rung
   * (`core/layers.ts`): naming cards on top (they wait for you), toasts under
   * them, newest highest, at most three rows and the rest folded into
   * "N more". The whole stack stands above any button in its column (the
   * round's foot row, the phone preview, the prompt box).
   */
  const cards = useCorner((s) => s.cards);
  const [all, setAll] = React.useState(false);
  const room = Math.max(0, CORNER_MAX - Math.min(cards, 2));
  const shown = corner && !all && toasts.length > room ? toasts.slice(toasts.length - room) : toasts;
  const folded = toasts.length - shown.length;
  React.useEffect(() => { if (!folded) setAll(false); }, [folded]);
  const stack = React.useRef<HTMLDivElement | null>(null);
  const { lift, ceil } = useRoom(stack);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  const list = shown.map((t) => <Toast key={t.id} t={t} />);
  return createPortal(
    <>
      {!corner ? (
        <div data-toaster="" className={cn("pointer-events-none fixed flex flex-col gap-2", pos, bottom ? "flex-col-reverse" : "")} style={{ zIndex: LAYERS.notices }}>{list}</div>
      ) : null}
      <div ref={stack} data-notice-stack="" data-toaster={corner ? "" : undefined} data-notice-lift={lift} data-notice-ceil={ceil}
        className="pointer-events-none fixed right-3 flex flex-col-reverse items-end gap-2"
        style={{ zIndex: LAYERS.notices, bottom: lift, maxHeight: `calc(100dvh - ${lift + ceil}px)`, overflowY: "auto" }}>
        {corner ? list : null}
        {corner && folded ? (
          <button type="button" data-notice-more={folded} onClick={() => setAll(true)} title="Show every message"
            className="pointer-events-auto rounded-md border border-border glass px-2 py-0.5 text-small text-fg-muted shadow-pop hover:text-fg">
            {folded} more
          </button>
        ) : null}
        <div ref={setCornerSlot} data-notice-slot="" className="flex flex-col items-end gap-2 empty:hidden" />
      </div>
    </>,
    document.body,
  );
}

/** Where the corner stack may stand (`cornerRoom`), read again as things move. */
function useRoom(stack: React.RefObject<HTMLDivElement | null>): CornerRoom {
  const [room, setRoom] = React.useState<CornerRoom>({ lift: 8, ceil: 56 });
  React.useEffect(() => {
    const read = () => {
      /* 🚀 RENDERFIX: nothing in the corner, nothing to place: the page's buttons are not measured (~17 ms a second, always). */
      if (!stack.current?.offsetHeight) return;
      const r = stack.current.getBoundingClientRect();
      const next = cornerRoom(r?.width || undefined, r?.height ?? 0);
      setRoom((was) => (was.lift === next.lift && was.ceil === next.ceil ? was : next));
    };
    read();
    const id = shownInterval(read, 400);
    window.addEventListener("resize", read);
    /* A card arriving (or leaving) changes the stack's size: placed at once. */
    const ro = stack.current ? new ResizeObserver(() => read()) : null;
    if (stack.current) ro!.observe(stack.current);
    return () => { window.clearInterval(id); window.removeEventListener("resize", read); ro?.disconnect(); };
  }, [stack]);
  return room;
}
