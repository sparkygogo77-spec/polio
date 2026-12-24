"use client";
import { create } from "zustand";
import type { GroupId } from "./rules";

/** `live`: the button is on screen (a gun is in hand in Play). Everything else that used to open gun settings sends you there. */
export const useGunSettings = create<{ live: boolean; open: boolean; group: GroupId; query: string }>(() => ({ live: false, open: false, group: "size", query: "" }));
export const openGunSettings = (group?: GroupId) => useGunSettings.setState((s) => ({ open: true, query: "", group: group ?? s.group }));
export const closeGunSettings = () => useGunSettings.setState({ open: false });
