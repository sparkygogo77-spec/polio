"use client";
/**
 * 🌳 SKILLTREE: the skill tree page, open or shut, and its look. `owner` is the C-Panel head whose button opened it
 * (several coordinator columns each draw the button; only the one that opened it draws the page).
 * Look: "tree" (J's pick from the design round wins; the round's pick until then).
 */
import { create } from "zustand";

export type TreeLook = "tree" | "grid" | "orbit";
export const LOOKS: TreeLook[] = ["tree", "grid", "orbit"];

type Tree = { owner: string | null; look: TreeLook; openKit: string | null };
export const useSkillTree = create<Tree>()(() => ({ owner: null, look: "tree", openKit: null }));

export const toggleSkillTree = (owner: string) => useSkillTree.setState((s) => ({ owner: s.owner ? null : owner, openKit: null }));
export const closeSkillTree = () => useSkillTree.setState({ owner: null, openKit: null });
export const setLook = (look: TreeLook) => useSkillTree.setState({ look });
export const openKitNode = (id: string | null) => useSkillTree.setState((s) => ({ openKit: s.openKit === id ? null : id }));

if (typeof window !== "undefined") {
  (window as unknown as { __skillTree?: unknown }).__skillTree = {
    state: () => useSkillTree.getState(),
    open: () => { if (!useSkillTree.getState().owner) document.querySelector<HTMLButtonElement>("[data-head-skilltree]")?.click(); },
    close: closeSkillTree,
    look: (l?: TreeLook) => { if (l && LOOKS.includes(l)) setLook(l); return useSkillTree.getState().look; },
    kit: (id: string | null) => useSkillTree.setState({ openKit: id }),
  };
}
