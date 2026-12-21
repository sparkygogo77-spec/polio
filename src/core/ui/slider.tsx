"use client";
import * as React from "react";
import { Slider as S } from "radix-ui";
import { cn } from "@/core/lib/cn";
import { play } from "@/core/audio/engine";

export interface SliderProps extends React.ComponentPropsWithoutRef<typeof S.Root> {
  /** Render the current value to the right. */
  readout?: (v: number) => string;
  silent?: boolean;
}

/**
 * 🧹 WAVE22 (J: "make sure all slider bars in the biulder dont cause lag when using them"): a drag can fire many value changes
 * between two painted frames. The thumb follows the hand at once (its own value, kept here), but the page hears at most one
 * change per frame, with the newest value. The release (pointer-up) and a key press (Radix commits those at once) flush the
 * waiting value straight away, so the last value always lands; unmounting mid-drag flushes too.
 */
export const Slider = React.forwardRef<React.ComponentRef<typeof S.Root>, SliderProps>(function Slider(
  { className, readout, silent, onValueChange, onValueCommit, value, defaultValue, ...props },
  ref,
) {
  const [live, setLive] = React.useState<number[] | null>(null);
  const pending = React.useRef<number[] | null>(null);
  const raf = React.useRef(0);
  const lastTick = React.useRef(0);
  const sink = React.useRef(onValueChange);
  sink.current = onValueChange;
  const controlled = value !== undefined;
  const ctl = React.useRef(controlled);
  ctl.current = controlled;

  const flush = React.useCallback(() => {
    if (raf.current) { cancelAnimationFrame(raf.current); raf.current = 0; }
    const v = pending.current;
    pending.current = null;
    if (!v) return;
    sink.current?.(v);
    /* batched with the page's own update: its (maybe clamped) value takes over from the hand's */
    if (ctl.current) setLive(null);
  }, []);

  /* the page caught up with the hand: the controlled value leads again */
  React.useEffect(() => { if (!pending.current) setLive(null); }, [value]);
  React.useEffect(() => () => flush(), [flush]);

  const current = live ?? value ?? defaultValue ?? [0];
  return (
    <div className={cn("flex w-full items-center gap-3", className)}>
      <S.Root
        ref={ref}
        className="relative flex h-5 w-full touch-none select-none items-center"
        value={controlled ? live ?? value : undefined}
        defaultValue={defaultValue}
        onValueChange={(v) => {
          if (!silent) { const t = performance.now(); if (t - lastTick.current > 40) { lastTick.current = t; play("tick"); } }
          setLive(v);
          pending.current = v;
          if (!raf.current) raf.current = requestAnimationFrame(() => { raf.current = 0; flush(); });
        }}
        onValueCommit={(v) => {
          flush();
          onValueCommit?.(v);
        }}
        {...props}
      >
        <S.Track className="relative h-1 w-full grow overflow-hidden rounded-full bg-active">
          <S.Range className="absolute h-full bg-accent" />
        </S.Track>
        {current.map((_, i) => (
          <S.Thumb
            key={i}
            className="tactile block size-3.5 rounded-full border border-border-strong bg-fg shadow-[0_1px_3px_oklch(0_0_0/0.4)] hover:scale-110 focus-visible:outline-2"
          />
        ))}
      </S.Root>
      {readout ? <span className="num w-12 shrink-0 text-right text-plain text-fg-muted">{readout(current[0] ?? 0)}</span> : null}
    </div>
  );
});
