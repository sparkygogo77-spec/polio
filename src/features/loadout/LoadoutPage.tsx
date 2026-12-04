"use client";
import * as React from "react";
import { useSetting } from "@/core/settings/useSetting";
import { Button } from "@/core/ui";
import type { RouteProps } from "@/core/types";
import { Bench } from "./Bench";
import { DEMO } from "./demo";
import { LoadoutMenu } from "./LoadoutMenu";
import * as m from "./menu";

const KEY = "polio.loadout";

export function LoadoutPage(_props: RouteProps) {
  const [side, setSide] = useSetting<"left" | "right">("loadout.benchSide");
  const [state, setState] = React.useState<m.MenuState | null>(null);

  /* Read after mount (the server has no store), then keep it written. */
  React.useEffect(() => {
    let text: string | null = null;
    try { text = localStorage.getItem(KEY); } catch { /* private window: a fresh menu */ }
    setState(m.restore(DEMO, text));
  }, []);
  React.useEffect(() => {
    if (!state) return;
    try { localStorage.setItem(KEY, m.serialise(state)); } catch { /* not saved */ }
  }, [state]);
  /* Keys work as soon as the page is up, unless something else already holds them. */
  const ready = !!state;
  React.useEffect(() => {
    if (ready && document.activeElement === document.body) document.querySelector<HTMLElement>("[data-loadout-menu] [data-cursor]")?.focus({ preventScroll: true });
  }, [ready]);

  if (!state) return null;
  const shown = m.preview(DEMO, state);
  const item = DEMO.items.find((i) => i.id === shown?.item.id);
  const bars = shown ? m.stats(shown.item, shown.attachments) : {};

  return (
    <div data-loadout="" data-bench-side={side} className="mx-auto max-w-5xl px-4 py-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h1 className="text-lg font-semibold text-fg">🎒 Loadout</h1>
        <Button data-swap-side="" onClick={() => setSide(side === "right" ? "left" : "right")}>Swap sides</Button>
      </div>
      <div className={`flex flex-wrap items-start gap-4 ${side === "right" ? "flex-row-reverse" : ""}`}>
        <section aria-label="Workbench" className="min-w-0 flex-[1.3_1_22rem]">
          {item && <Bench id={item.id} boxes={item.boxes} attachments={shown!.attachments} />}
          {item && (
            <div data-stats="" className="mt-2">
              <p className="text-xs font-medium text-fg">{item.name}</p>
              {Object.entries(bars).map(([name, v]) => (
                <div key={name} className="mt-1 flex items-center gap-2 text-[11px] text-fg-muted">
                  <span className="w-12">{name}</span>
                  <span role="meter" aria-label={name} aria-valuenow={v} aria-valuemin={0} aria-valuemax={10} className="h-1.5 flex-1 overflow-hidden rounded bg-fg/10">
                    <span className="block h-full rounded bg-accent transition-[width]" style={{ width: `${v * 10}%` }} />
                  </span>
                  <span className="w-4 text-right">{v}</span>
                </div>
              ))}
            </div>
          )}
        </section>
        <section aria-label="Class menu" className="min-w-0 flex-[1_1_18rem]">
          <LoadoutMenu catalogue={DEMO} state={state} onChange={setState} />
        </section>
      </div>
    </div>
  );
}
