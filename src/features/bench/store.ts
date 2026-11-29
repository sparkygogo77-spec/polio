import { create } from "zustand";

/** 📊 BENCH: whether the view is open. Nothing is kept between visits: every number is read fresh. */
export const useBench = create<{ open: boolean }>(() => ({ open: false }));
export const toggleBench = () => useBench.setState((s) => ({ open: !s.open }));
