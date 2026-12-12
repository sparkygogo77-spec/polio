"use client";
/** 📑 PROPERPAGES: what every page of the panel shares: one row as small as a chat pane, a quiet line, a small key. */
import * as React from "react";
import { paneFill, PANE_DEEP } from "../panel/paneFill";

export const INK = "#f6f1ff", SOFT = "#c9c2dd", DIM = "#9aa6b8";
export const SANS = "Inter, system-ui, sans-serif";

/** One row: the pane's own dark ground in its colour, its edge `edge`. */
export const rowLook = (tone: string, edge = `${tone}88`): React.CSSProperties => ({ minWidth: 0, padding: "6px 8px", borderRadius: 9, background: paneFill(tone, PANE_DEEP), border: `1px solid ${edge}`, color: INK, fontFamily: SANS, fontSize: 12, lineHeight: "16px" });
export const smallKey = (tone: string, on = false): React.CSSProperties => ({ minHeight: 22, padding: "2px 8px", borderRadius: 6, fontFamily: SANS, fontSize: 11, lineHeight: "15px", fontWeight: 700, textAlign: "left", cursor: "pointer", color: on ? "#06080f" : INK, background: on ? tone : "rgba(255,255,255,.08)", border: `1px solid ${on ? tone : "rgba(255,255,255,.24)"}` });
export const Quiet = ({ children }: { children: React.ReactNode }) => <p data-cpage-quiet="" className="m-0" style={{ padding: "8px 4px", fontFamily: SANS, fontSize: 12, color: SOFT }}>{children}</p>;
export const Part = ({ children }: { children: React.ReactNode }) => <div className="shrink-0" style={{ padding: "2px 3px 0", fontFamily: SANS, fontSize: 10.5, fontWeight: 800, color: DIM }}>{children}</div>;
export const List = ({ name, children }: { name: string; children: React.ReactNode }) => <div data-cpage-page={name} className="flex shrink-0 flex-col" style={{ gap: 5 }}>{children}</div>;
