"use client";
/**
 * 📈 USAGEGRAPH (J, 11 Dec 2026): two Builder pages that open as workspace tabs beside the C-Panel.
 * - /builder/usage: the Usage page on its own (Home's Usage key used to open the old whole-screen manager first).
 * - /builder/pages: every Builder page as a grid of keys, each with where its own key lives (`home/AllPages.tsx`).
 */
import * as React from "react";
import type { RouteProps } from "@/core/types";
import { closePage } from "@/core/shell/workspacePages";
import { GraphsPage } from "../agents/graphs/GraphsPage";
import { BuilderPagesGrid } from "../home/AllPages";

export function UsageRoute(_: RouteProps) {
  return <GraphsPage onClose={() => closePage("/builder/usage")} />;
}

export function PagesRoute(_: RouteProps) {
  return <BuilderPagesGrid />;
}
