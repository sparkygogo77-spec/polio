import { openPage } from "@/core/shell/workspacePages";

/** 🎛 STUDIO: the tab's address, and its opener (kept apart so the tab itself loads only with its route). */
export const STUDIO_LIVE_PATH = "/live-studio";
export const openStudioLive = () => openPage(STUDIO_LIVE_PATH, "Studio");
