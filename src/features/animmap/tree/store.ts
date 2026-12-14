"use client";
/** 🌳 ANIMTREE: the map that stands in the sandbox now, the place he is at, and the branch picked at each fork. */
import { create } from "zustand";
import { TREES, startOf, type AnimTree, type Picks } from "./treeRules";

export const useTree = create<{ tree: AnimTree | null; at: string; picks: Picks; playing: boolean }>()(() => ({ tree: null, at: "", picks: {}, playing: false }));
export const openTree = (id = TREES[0]!.id) => { const tree = TREES.find((t) => t.id === id) ?? TREES[0]!; useTree.setState({ tree, at: startOf(tree), picks: {}, playing: false }); };
export const closeTree = () => useTree.setState({ tree: null, playing: false });
