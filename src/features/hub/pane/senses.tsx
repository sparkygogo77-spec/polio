"use client";
/** 🗂 PANE3 section · Creature tab: the selected creature's sight, cone width, hearing and reach (👁 SENSES). */
import { Eye } from "lucide-react";
import { SensesPane } from "@/features/creatures/sensesPane";
import type { PaneSection } from "./types";

export const sensesSection: PaneSection = {
  id: "senses", title: "Senses", tab: "creature", icon: Eye,
  shown: (c) => c.world && !c.item,
  render: (c) => <SensesPane key={c.sel ?? "main"} stage={c.stage} id={c.sel ?? "main"} />,
};
