"use client";
/**
 * 🗂️ SIDEPAGE (J, 26 Nov 2026: "make the side bar settings a whole new coordinator panel page that isnt a coordinator
 * and is where the side panel wil l leave and we will discard the original design, use the thematic boxes we have here").
 *
 * THE SETTINGS PAGE. It stands where the Builder's side panel stood and holds everything that panel held: the six
 * groups (Parts, Look, Motion, Pages, Site, Draw) as keys in its head, and each group's sections as glowing boxes
 * (`ThemedBox`, `agents/panel/Themed.tsx`). It wears the coordinator column's frame, head band and rim, in a colour no
 * coordinator has, and it is not one: no chats, no seat, no line to type on. Transparent outside its rim, so it
 * stands on the board's own nebula (StudioPage spreads the one ground under it).
 *
 * The hooks everything else finds the side panel by are kept on purpose (`data-side-panel`, `data-side-tab`, the
 * radio group named "Side panel"): the board, the tour, the what's-new spotlights and the checks ask for a panel by
 * those names, and what they ask for is still here.
 */
import * as React from "react";
import { ToggleGroup } from "radix-ui";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useSetting, useSettingValue } from "@/core/settings/useSetting";
import { useSettings } from "@/core/settings/store";
import { Button, Segmented, Switch } from "@/core/ui";
import { availablePanel, contrastKey, motionKey, motionOptions, panelKey, resetPreferences } from "./preferences";
import { HIDE_DRAW } from "@/features/agents/gen";
import { cn } from "@/core/lib/cn";
import { play } from "@/core/audio/engine";
import { HEAD_FONT } from "@/features/agents/panel/PanePolish";
import { PAGE_LOOK, ThemedColumn } from "@/features/agents/panel/Themed";
import { RING } from "@/features/agents/manager";
import { useInterfaceOpen } from "../interface/onBoard";
import { SIDE_DEFAULT, SIDE_TABS, SITE_ONLY_TABS, SideEdge, SheetHandle, tabOf } from "../page/side";

/** Where the page stands: a column beside the board, or (under 768px) a sheet over the board's foot. */
const COLUMN = "relative hidden min-h-0 shrink-0 flex-col md:flex";
const SHEET_NARROW = "fixed inset-x-0 bottom-0 z-40 flex max-h-[62dvh] min-h-0 flex-col";

/**
 * EVERY GROUP IS A BOX. A section a panel folds (`PanelSection`) is a `ThemedBox` already; the groups the panels lay
 * out themselves (Look's Colours, Motion's Moving parts, Pages' site card, Site's features, Draw's form) take the same
 * frame here: the pane's thin border in the page's colour, its radius, and the blue nebula face turned to the page's
 * hue behind the controls. A wrapper that only holds boxes is left alone.
 */
const GROUP = `[data-settings-body] > :not([data-preferences]) > :is(section, div, details, p):not([data-themed-box]):not([data-site-tabs]):not(:has([data-themed-box], [data-format-section])), [data-settings-body] [data-format-section]`;
export const SETTINGS_CSS = `${GROUP}{position:relative;isolation:isolate;box-sizing:border-box;margin:6px 8px;border:${RING.pane}px solid ${PAGE_LOOK.outer};border-radius:${RING.paneRadius}px;box-shadow:0 2px 5px rgba(0,0,0,.5);overflow:clip}
:is(${GROUP})::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit;background:var(--nebula-azure, none) 0 0 / var(--nebula-period, 180px) auto repeat, rgba(10,10,44,.72);filter:hue-rotate(${PAGE_LOOK.turn}deg);opacity:.9}
[data-settings-body] > * > p:not([data-themed-box]){padding:6px 10px}
[data-settings-body]{scrollbar-width:none;padding:2px 0 8px}
/* Six keys in a row while each has room for its word; two rows of three on a narrow page. */
[data-settings-page] [data-themed-head]{container-type:inline-size}
[data-settings-keys]{display:grid;grid-template-columns:repeat(auto-fit,minmax(40px,1fr));gap:2px}
@container (max-width: 255px){[data-settings-keys]{grid-template-columns:repeat(3,minmax(0,1fr))}}`;

/** The six groups as keys in the head: an icon in the group's own hue over its word; the one in hand is lit. */
function GroupKeys({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const lit = tabOf(value);
  const iface = useInterfaceOpen();
  /* 🎞 GENFEED: Draw is phased out for the chats' pane feeds, behind a switch (Settings › Behaviour, or the command "Draw: bring it back"). */
  const hideDraw = useSettingValue<boolean>(HIDE_DRAW) !== false;
  const tabs = React.useMemo(() => SIDE_TABS.filter(t => (!iface || !SITE_ONLY_TABS.includes(t.value)) && !(hideDraw && t.value === "pictures")), [iface, hideDraw]);
  const hydrated = useSettings(s => s.hydrated);
  const restored = React.useRef(false);
  React.useEffect(() => {
    if (!hydrated) return;
    const visible = tabs.map(t => t.value);
    let next = lit;
    if (!restored.current && value === "look") {
      try { next = localStorage.getItem(panelKey) || lit; } catch { /* session only */ }
    }
    restored.current = true;
    const panel = availablePanel(next, visible);
    if (panel !== lit) onChange(panel);
  }, [hydrated, lit, value, tabs, onChange]);
  return (
    <ToggleGroup.Root type="single" value={lit} onValueChange={(v) => {
      if (!v) return;
      play("select");
      onChange(v);
      try { localStorage.setItem(panelKey, v); } catch { /* session only */ }
    }}
      aria-label="Side panel" data-side-tabs="" data-settings-keys="" className="mt-1.5">
      {tabs.map((t) => (
        <ToggleGroup.Item key={t.value} value={t.value} title={t.label} aria-label={t.label} data-side-tab={t.value}
          className={cn(
            "tactile flex h-9 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-0.5 [&_svg]:size-3.5 [&_svg]:shrink-0",
            "border-white/15 bg-black/35 text-[#d9d0ee] hover:border-white/40 hover:bg-black/50",
            "data-[state=on]:border-white data-[state=on]:bg-black/65 data-[state=on]:text-white data-[state=on]:shadow-[0_0_10px_var(--key-hue)]",
          )}
          style={{ ["--key-hue" as string]: `oklch(0.78 0.17 ${t.hue})` }}>
          <span aria-hidden className="flex" style={{ color: `oklch(0.82 0.16 ${t.hue})` }}>{t.icon}</span>
          <span data-tab-word="" className="whitespace-nowrap text-[9.5px] font-semibold leading-none">{t.label}</span>
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

function Preferences({ onReset }: { onReset: () => void }) {
  const [contrast, setContrast] = useSetting<boolean>(contrastKey);
  const [motion, setMotion] = useSetting<string>(motionKey);
  const [hideDraw, setHideDraw] = useSetting<boolean>(HIDE_DRAW);
  const reset = useSettings(s => s.reset);
  const [message, report] = React.useState("");
  return (
    <details data-preferences="" className="mx-2 my-1 rounded-md border border-border bg-panel p-2 text-large text-fg">
      <summary className="cursor-pointer font-semibold">Builder preferences</summary>
      <div className="mt-2 grid gap-2">
        <label className="flex items-center justify-between">High contrast
          <Switch size="sm" checked={contrast} onCheckedChange={v => { setContrast(v); report(v ? "High contrast on" : "High contrast off"); }} />
        </label>
        <label className="flex items-center justify-between">Show Draw tab
          <Switch size="sm" checked={hideDraw === false} onCheckedChange={v => { setHideDraw(!v); report(v ? "Draw shown" : "Draw hidden"); }} />
        </label>
        <span>Interface motion</span>
        <Segmented size="xs" aria-label="Interface motion" options={motionOptions} value={motion}
          onChange={v => { setMotion(v); report("Motion set to " + v); }} />
        <Button size="xs" onClick={() => {
          resetPreferences(reset, HIDE_DRAW);
          onReset();
          report("Defaults restored");
        }}>Reset to Defaults</Button>
        <span role="status" className="text-plain text-fg-muted">{message}</span>
      </div>
    </details>
  );
}

export function SettingsPage({ narrow, width, onWidth, onClose, tab, onTab, card, hidden, inPanel, children }: {
  narrow: boolean; width: number; onWidth: (w: number) => void; onClose: () => void;
  /** The group in hand, and how a key changes it. */
  tab: string; onTab: (v: string) => void;
  /** Timeline mode: the page carries the card that was pressed instead of the board's groups. */
  card?: boolean; hidden?: boolean;
  /** 🕹 CONSOLE Part 2 (J, 28 Nov 2026: "the entirety of the non coordinator side panel to actually always live in the
   *  coordinator"): drawn as a section inside the C-Panel instead of a column beside the board; its fold key is onClose. */
  inPanel?: boolean;
  children: React.ReactNode;
}) {
  const iface = useInterfaceOpen();
  const body = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { if (body.current) body.current.scrollTop = 0; }, [tab]);
  return (
    <aside data-settings-page="" data-side-panel={hidden ? undefined : ""} data-side-panel-timeline={card ? "" : undefined} data-side-sheet={narrow ? "" : undefined}
      data-settings-in-panel={inPanel ? "" : undefined}
      hidden={hidden} aria-label="Settings" className={cn(inPanel ? "relative flex min-h-0 flex-1 flex-col" : narrow ? SHEET_NARROW : COLUMN)}
      style={inPanel ? { background: "transparent", padding: "2px 4px 4px" } : narrow ? { background: "oklch(0.12 0.035 var(--void-h))" } : { width, background: "transparent", padding: "4px 2px 4px 4px" }}>
      <style data-settings-css="">{SETTINGS_CSS}</style>
      {inPanel ? null : <SheetHandle narrow={narrow} onClose={onClose} />}
      {narrow || inPanel ? null : <SideEdge width={width} onWidth={onWidth} />}
      <ThemedColumn seed="settings" look={PAGE_LOOK} head={(
        <>
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal aria-hidden style={{ width: 15, height: 15 }} />
            <b data-settings-name="" style={{ fontFamily: HEAD_FONT, fontSize: 17, letterSpacing: ".02em", color: "#fff" }}>Settings</b>
            {card ? <span className="ml-auto text-[10.5px] uppercase tracking-[0.14em]" style={{ color: "#d9d0ee" }}>This card</span> : null}
            {inPanel ? (
              <button type="button" data-settings-fold="" title="Fold the settings (the coordinator gets the room)" aria-label="Fold the settings" onClick={() => { play("tap"); onClose(); }}
                className="tactile ml-auto inline-flex size-6 items-center justify-center rounded-md border border-white/15 bg-black/35 text-[#d9d0ee] hover:text-white [&_svg]:size-3.5"><ChevronDown /></button>
            ) : null}
          </div>
          {card ? null : <GroupKeys value={tab} onChange={onTab} />}
        </>
      )}>
        <div ref={body} data-settings-body="" className="no-bars min-h-0 flex-1 overflow-y-auto">
          {!card && <Preferences onReset={() => {
            try { localStorage.removeItem(panelKey); } catch { /* session only */ }
            onWidth(SIDE_DEFAULT);
            onTab(iface ? "inspector" : "look");
          }} />}
          {children}
        </div>
      </ThemedColumn>
    </aside>
  );
}
