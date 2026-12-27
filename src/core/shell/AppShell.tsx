"use client";
import * as React from "react";
import { installAtRest } from "@/core/lib/atRest";
import { BuildGuard } from "./BuildGuard";
import { ActionsProvider } from "@/core/actions";
import { TooltipProvider } from "@/core/ui/tooltip";
import { ContextMenuProvider } from "@/core/context-menu/ContextMenuProvider";
import { ThemeProvider } from "@/core/theme/ThemeProvider";
import { AppBootstrap } from "@/core/bootstrap";
import { useShortcuts } from "@/core/commands/useShortcuts";
import { Toaster } from "@/core/toasts/Toaster";
import { SettingsDrawer } from "@/core/settings/SettingsDrawer";
import { KeysPanel } from "@/features/keys/KeysPanel";
import dynamic from "next/dynamic";
import { useSettingValue } from "@/core/settings/useSetting";
import { useUi } from "@/core/ui-state/store";
import { cn } from "@/core/lib/cn";
import { TopBar } from "./TopBar";
import { Sidebar } from "./Sidebar";
import { ConfirmDialog } from "./ConfirmDialog";
import { PageGuard } from "./PageGuard";
import { installSmoothSliders } from "@/core/ui/smoothSliders";

/*
 * Mounted closed on every Builder page and opened by a key or a press, so
 * none of them is needed to draw the page: they load after it, not with it.
 * (`SettingsDrawer` stays: `OwnSettings` draws with its controls. `KeysPanel`
 * stays: its button is in the top bar, from the same file.)
 */
const CommandPalette = dynamic(() => import("@/core/commands/CommandPalette").then((m) => m.CommandPalette), { ssr: false });
const ShortcutsSheet = dynamic(() => import("@/core/commands/ShortcutsSheet").then((m) => m.ShortcutsSheet), { ssr: false });
const TweetConsole = dynamic(() => import("@/features/tweets/TweetConsole").then((m) => m.TweetConsole), { ssr: false });
const Tour = dynamic(() => import("@/features/tour/Tour").then((m) => m.Tour), { ssr: false });
/* New controls pointed out once after an update (`features/whatsnew`): the one place it is mounted. */
const WhatsNew = dynamic(() => import("@/features/whatsnew/WhatsNew").then((m) => m.WhatsNew), { ssr: false });
/* 📺 TESTBOX: the game-test box, over any page; nothing drawn until it is opened. */
const TestBoxMount = dynamic(() => import("@/features/testbox/Mount").then((m) => m.TestBoxMount), { ssr: false });
/* 📄 PAPERVIEW: floating research tabs, over any page; nothing drawn until a paper floats. */
const FloatPaperSlot = dynamic(() => import("@/features/research/FloatPaperSlot").then((m) => m.FloatPaperSlot), { ssr: false });
/* 🔷 BOXEDIT: hold Alt over any box to size it (edges: the box; corner: the box and its words); kept at once. */
const BoxSizer = dynamic(() => import("@/features/boxsize/BoxSizer").then((m) => m.BoxSizer), { ssr: false });
/* 🎚 EQUALIZER: floating Sony 10-band EQ over any page; zero bytes loaded until opened via /equalizer, ?equalizer, or Systems Host. */
const EqualizerMount = dynamic(() => import("@/systems/equalizer/Mount").then((m) => m.EqualizerMount), { ssr: false });

function Shortcuts() {
  useShortcuts();
  return null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const width = useSettingValue<string>("appearance.contentWidth");
  const panelOpen = useUi((s) => s.panels.settings);
  /* 🧰 SANDPANELS: every slider in the Builder hands its drag over at most once a frame (J: "dont cause lag"). */
  React.useEffect(() => installSmoothSliders(), []);
  /* ⚡ BUILDERFAST: untouched for a while, the rings and glows hold; the first move wakes them. */
  React.useEffect(() => installAtRest(), []);
  return (
    <ActionsProvider>
      <TooltipProvider>
        <ContextMenuProvider>
          <AppBootstrap />
          <ThemeProvider />
          <Shortcuts />
          <div className="relative z-[1] flex h-dvh flex-col">
            <BuildGuard />
            <TopBar />
            <div className="flex min-h-0 flex-1">
              <Sidebar />
              <main className={cn("relative min-w-0 flex-1 overflow-auto transition-[padding] duration-(--motion-base)", panelOpen && "xl:pr-(--panel-w)")}>
                <div className={cn("min-h-full", width === "narrow" && "mx-auto max-w-3xl", width === "wide" && "mx-auto max-w-7xl")}>
                  {/* 🖱 RIGHTCRASH: a throw on the page redraws the page, never Next's black "This page couldn't load". */}
                  <PageGuard id="page">{children}</PageGuard>
                </div>
              </main>
            </div>
          </div>
          <SettingsDrawer />
          <TweetConsole />
          <KeysPanel />
          <Tour />
          <WhatsNew />
          <TestBoxMount />
          <FloatPaperSlot scope="shell" />
          <BoxSizer />
          <EqualizerMount />
          <CommandPalette />
          <ShortcutsSheet />
          <ConfirmDialog />
          <Toaster />
        </ContextMenuProvider>
      </TooltipProvider>
    </ActionsProvider>
  );
}
