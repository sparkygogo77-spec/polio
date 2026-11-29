"use client";
/**
 * 📁 CPFILES: the C-Panel's files view, open or shut, and how deep J is in it: `at` is the folder ids from the top
 * ([] = every project; [project] = its groups or builds; [project, group] = that group's models). Kept in this tab only.
 */
import { create } from "zustand";

type Files = { open: boolean; at: string[] };
export const useFiles = create<Files>()(() => ({ open: false, at: [] }));

export const toggleFiles = () => useFiles.setState((s) => ({ open: !s.open }));
export const closeFiles = () => useFiles.setState({ open: false });
export const goInto = (id: string) => useFiles.setState((s) => ({ at: [...s.at, id] }));
export const goUp = (n = 1) => useFiles.setState((s) => ({ at: s.at.slice(0, Math.max(0, s.at.length - n)) }));
export const goTop = () => useFiles.setState({ at: [] });

if (typeof window !== "undefined") (window as unknown as { __cpanelFiles?: unknown }).__cpanelFiles = { state: () => useFiles.getState(), toggle: toggleFiles, goInto, goTop };
