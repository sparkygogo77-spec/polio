"use client";
/** 🧬 New mob as a workspace tab (🧺 LEFTOVERS): the same console, in a box of its own so it fills the tab. */
import * as React from "react";
import type { RouteProps } from "@/core/types";
import { closePage, useWorkspaceOwner } from "@/core/shell/workspacePages";
import { MobConsole } from "./MobConsole";
import { OpenInSandbox } from "@/features/hub/sandui/OpenInSandbox";

export const MOB_PATH = "/mob";

export function MobPage(_: RouteProps) {
  useWorkspaceOwner("🧬 MOBMAKER", "🧬 New mob");
  return (
    <div data-mob-page="" style={{ position: "relative", minHeight: "100%", height: "100%", overflowY: "auto", background: "#07051a" }}>
      {/* 🧭 SANDUI (J, 11 Dec): where this page lives in the sandbox, and a button that opens it there as a pop-up */}
      <div style={{ padding: "6px 14px 0" }}><OpenInSandbox id="mob" onOpened={() => closePage(MOB_PATH)} /></div>
      <MobConsole onClose={() => closePage(MOB_PATH)} />
    </div>
  );
}
