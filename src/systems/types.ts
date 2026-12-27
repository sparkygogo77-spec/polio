import type { ComponentType } from "react";

export type SystemCategory = "audio" | "ai-studio" | "hardware" | "automotive" | "vfx" | "physics";

export interface SystemMountProps {
  systemId: string;
  onExit?: () => void;
}

export interface SystemManifest {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  category: SystemCategory;
  accent: string;
  estBundleKb: number;
  runtimeTech: string[];
  defaultEnabled: boolean;
  supportsFloat?: boolean;
  routeAlias?: string;
  safetyNote?: string;
  /** Lazy dynamic loader: module code is never downloaded until this system is opened. */
  load: () => Promise<{ default: ComponentType<SystemMountProps> }>;
  /** Optional lazy floating overlay loader invoked only when user floats the system over Builder. */
  loadFloat?: () => Promise<{ default: ComponentType<SystemMountProps> }>;
}

export const SYSTEM_CATEGORIES: { id: SystemCategory | "all"; label: string }[] = [
  { id: "all", label: "All Systems" },
  { id: "audio", label: "Audio" },
  { id: "ai-studio", label: "AI Studio" },
  { id: "hardware", label: "Hardware" },
  { id: "automotive", label: "Automotive" },
  { id: "vfx", label: "Live VFX" },
  { id: "physics", label: "Physics & Aero" },
];
