export type UiWidgetKind =
  | "panel"
  | "button"
  | "slider"
  | "toggle"
  | "label"
  | "input"
  | "slot"
  | "tab_bar"
  | "card"
  | "portrait"
  | "progress"
  | "list";

export type UiSourceKind =
  | "minecraft_java"
  | "game_json"
  | "html_css"
  | "unreal_umg"
  | "builder";

export type UiPinAnchor =
  | "top-left"
  | "top-center"
  | "top-right"
  | "center-left"
  | "center"
  | "center-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right"
  | "stretch";

export interface UiStyleTokens {
  bg?: string;
  fg?: string;
  border?: string;
  radius?: number;
  opacity?: number;
  accent?: string;
  fontSize?: number;
  fontWeight?: "normal" | "medium" | "bold";
}

export interface UiWidget {
  id: string;
  kind: UiWidgetKind;
  label: string;
  /** Normalized 0..1 coordinates relative to canvas [x, y, w, h] */
  rect: [number, number, number, number];
  z: number;
  style: UiStyleTokens;
  pin?: UiPinAnchor;
  hotkey?: string;
  action?: string;
  icon?: string;
  value?: string | number | boolean;
  items?: string[];
  parentId?: string | null;
  groupId?: string | null;
  locked?: boolean;
  hidden?: boolean;
  meta?: Record<string, string | number | boolean>;
}

export interface UiLayoutDoc {
  schema: "lantern-ui-layout-v1";
  id: string;
  name: string;
  source: UiSourceKind;
  canvas: {
    width: number;
    height: number;
    gridSize?: number;
  };
  widgets: UiWidget[];
  sourceMeta?: {
    className?: string;
    packageName?: string;
    originFile?: string;
    notes?: string;
  };
}
