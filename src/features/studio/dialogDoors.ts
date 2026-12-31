"use client";
/** Whether each dialog the top bar holds is open, apart from the dialogs: they load the first time they open (`DialogHosts.tsx`). */
import { create } from "zustand";
import type { Problem } from "./send-out/run";

export const useCheck = create<{ open: boolean; problems: Problem[]; go: (() => void) | null }>(() => ({ open: false, problems: [], go: null }));

export const useExportDialog = create<{ open: boolean }>(() => ({ open: false }));
export const openExportDialog = () => useExportDialog.setState({ open: true });
