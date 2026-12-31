export type CarTileId = "agents" | "pc-hud" | "bmw-drive" | "media-eq" | "quick-nav";

export type CarLayoutMode = "split-3" | "focus-2" | "single" | "android-auto";
export type BmwDriveMode = "COMFORT" | "SPORT" | "SPORT+" | "ECO PRO";
export type CarScreenSize = "12.3-ultrawide" | "10.25-wide";

export interface CarScreenConfig {
  enabledTiles: CarTileId[];
  tileOrder: CarTileId[];
  layout: CarLayoutMode;
  screenSize: CarScreenSize;
  highContrastDrive: boolean;
  showIdriveBar: boolean;
  showIdriveDial: boolean;
  driveMode: BmwDriveMode;
  eqPreset: "Harman Car" | "Bass Boost" | "Vocal Clear" | "Flat";
  builderEndpoint: string;
}

export interface CarTileMeta {
  id: CarTileId;
  title: string;
  subtitle: string;
  accent: string;
  icon: string;
  /** Shows sample content only: the tile wears a PREVIEW badge and this line. */
  preview?: string;
}

export const ALL_CAR_TILES: readonly CarTileMeta[] = [
  { id: "agents", title: "Builder Agents & Voice", subtitle: "Live chats, voice prompt & quick actions", accent: "#6366f1", icon: "⚡" },
  { id: "pc-hud", title: "PC Control & Benchmark HUD", subtitle: "PC CPU/RAM, processes & estimated savings", accent: "#22c55e", icon: "📊" },
  { id: "bmw-drive", title: "2022 BMW 540i (B58)", subtitle: "Drive mode & sample engine readings", accent: "#38bdf8", icon: "🏎", preview: "Sample engine readings. Nothing is read from or sent to the car." },
  { id: "media-eq", title: "Media & 10-Band EQ", subtitle: "Sample player & Harman Kardon presets", accent: "#a78bfa", icon: "🎵", preview: "Sample tracks. No music plays and the car's sound does not change." },
  { id: "quick-nav", title: "Quick Nav & Status", subtitle: "Sample 1-tap routes", accent: "#f59e0b", icon: "🧭", preview: "Sample places and times. No real route or traffic." },
];

export const DEFAULT_CAR_CONFIG: CarScreenConfig = {
  enabledTiles: ["agents", "pc-hud", "bmw-drive", "media-eq", "quick-nav"],
  tileOrder: ["agents", "pc-hud", "bmw-drive", "media-eq", "quick-nav"],
  layout: "split-3",
  screenSize: "10.25-wide",
  highContrastDrive: false,
  showIdriveBar: true,
  showIdriveDial: true,
  driveMode: "SPORT",
  eqPreset: "Harman Car",
  builderEndpoint: "https://polio-two.vercel.app",
};
