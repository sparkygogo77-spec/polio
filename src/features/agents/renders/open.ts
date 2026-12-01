import { openPage } from "@/core/shell/workspacePages";

/** 🎬 LIVE RENDERS: the tab's address, and its opener (kept apart so the tile itself loads only with its route). */
export const RENDERS_PATH = "/renders";
export const openLiveRenders = () => openPage(RENDERS_PATH, "Live renders");
