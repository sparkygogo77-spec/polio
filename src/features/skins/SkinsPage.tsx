"use client";
import * as React from "react";
import type { RouteProps } from "@/core/types";
import { Key, Row } from "@/features/samples/ui";
import { SkinEditor } from "./SkinEditor";
import { DoomStage } from "./doom/DoomStage";

type View = "paint" | "live";
const KEEP = "polio.skins.view";

/** Skins: paint one, or take the Iron Monarch out and use him. `?live` in the address opens him straight away. */
export function SkinsPage(p: RouteProps) {
  const [view, setView] = React.useState<View>(() => { try { return new URLSearchParams(location.search).has("live") || localStorage.getItem(KEEP) === "live" ? "live" : "paint"; } catch { return "paint"; } });
  const go = (v: View) => { setView(v); try { localStorage.setItem(KEEP, v); } catch { /* private window */ } };
  return (
    <div data-skins-page={view} style={{ containerType: "inline-size", minHeight: "100%" }}>
      <Row style={{ padding: "12px 18px 12px" }}><Key data-skins-view="paint" on={view === "paint"} colour="#ffd84d" onClick={() => go("paint")}>Paint</Key><Key data-skins-view="live" on={view === "live"} colour="#5dff8f" onClick={() => go("live")}>The Iron Monarch, live</Key></Row>
      {view === "paint" ? <SkinEditor {...p} /> : <DoomStage />}
    </div>
  );
}
