/**
 * 🧭 WORKSPACE3: the project the Library has open (its folder tree's top), so the C-Panel's Files can follow it while
 * the Library is in the workspace. Empty until the Library has read the folders.
 */
import { create } from "zustand";

export const useLibraryAt = create<{ project: string }>(() => ({ project: "" }));
export const setLibraryAt = (project: string) => { if (useLibraryAt.getState().project !== project) useLibraryAt.setState({ project }); };
