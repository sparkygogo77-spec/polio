"use client";
/** 🎨 CHATLOOK: every chat's own colour, by id (`chatLook.ts#chatColours`), handed down to its pane, icon and question. */
import * as React from "react";
import { chatColour } from "./chatLook";

export const ChatColours = React.createContext<Map<string, string>>(new Map());

/** The chat's colour as the panel worked it out, else its own pick alone. */
export function useChatColour(x?: { id: string; code?: string; lane?: string; name?: string; colour?: string | null } | null): string | null {
  const m = React.useContext(ChatColours);
  return x ? m.get(x.id) ?? chatColour(x) : null;
}
