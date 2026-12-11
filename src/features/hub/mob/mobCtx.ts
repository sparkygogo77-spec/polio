"use client";
/** 🐂 SANDLAB: the sandbox's context, handed from the icon column to the big tools (drawn beside the pane, not inside it). */
import { create } from "zustand";
import type { PaneCtx } from "../pane/types";

export const useMobCtx = create<{ c: PaneCtx | null }>(() => ({ c: null }));
