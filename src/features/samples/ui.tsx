"use client";
import * as React from "react";
import made from "./data/made.json";

export const INK = "#f6f1ff", DIM = "#b9c6e6", EDGE = "rgba(190,200,255,0.2)", SANS = "Inter, system-ui, sans-serif", MONO = "ui-monospace, Consolas, monospace";
export const PIC = "/samples/picture.webp", RATIO = made.size[0]! / made.size[1]!;
export const MADE = made;

const keyStyle = (on: boolean, colour: string): React.CSSProperties => ({ cursor: "pointer", minHeight: 28, padding: "3px 11px", borderRadius: 8, border: `1px solid ${on ? colour : EDGE}`, background: on ? `color-mix(in srgb, ${colour} 22%, transparent)` : "transparent", color: INK, font: `700 12.5px ${SANS}`, transition: "transform 90ms ease, background 120ms ease" });
export function Key({ on = false, colour = INK, style, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { on?: boolean; colour?: string }) {
  return <button type="button" aria-pressed={on} {...p} className="active:scale-95" style={{ ...keyStyle(on, colour), ...(p.disabled ? { opacity: 0.4, cursor: "default" } : null), ...style }} />;
}
export const Row = ({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) => <div style={{ display: "flex", flexWrap: "wrap", gap: 7, alignItems: "center", ...style }}>{children}</div>;

export function Slide({ label, value, min, max, step = 1, set, say }: { label: string; value: number; min: number; max: number; step?: number; set: (n: number) => void; say?: string }) {
  return (
    <label style={{ display: "grid", gridTemplateColumns: "minmax(64px, auto) minmax(0, 1fr) minmax(28px, auto)", gap: 9, alignItems: "center", font: `600 12.5px ${SANS}`, width: "100%" }}>
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} style={{ width: "100%", accentColor: "#ffd84d" }} />
      <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{say ?? value}</span>
    </label>
  );
}

/** Copies, and says so on the thing pressed for a moment. */
export function useCopy(): [string, (id: string, words: string) => void] {
  const [done, setDone] = React.useState("");
  const t = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => { if (t.current) clearTimeout(t.current); }, []);
  return [done, (id, words) => {
    const say = (s: string) => { setDone(s); if (t.current) clearTimeout(t.current); t.current = setTimeout(() => setDone(""), 1300); };
    navigator.clipboard.writeText(words).then(() => say(id), () => say(`no:${id}`));
  }];
}
export const copyWord = (done: string, id: string, idle: string) => (done === id ? "Copied" : done === `no:${id}` ? "Could not copy" : idle);

export const picBox: React.CSSProperties = { position: "relative", width: "100%", aspectRatio: String(RATIO), overflow: "hidden", borderRadius: 8 };
/** For a card that takes the whole row: never taller than a window. */
export const bigPic: React.CSSProperties = { ...picBox, maxWidth: 860, margin: "0 auto" };
export const fill: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" };

/** Where things are in the picture, as parts of 100 (x, y from the top left). */
export const SPOTS = [
  { id: "towers", name: "Towers", x: 47, y: 41, box: [43, 34, 41, 14] },
  { id: "trees", name: "Acacia trees", x: 20, y: 29, box: [13, 24, 40, 20] },
  { id: "ground", name: "Sand", x: 70, y: 54, box: [35, 47, 53, 14] },
  { id: "cave", name: "Cave", x: 38, y: 68, box: [28, 62, 24, 12] },
  { id: "spider", name: "Spider", x: 49, y: 69, box: [46, 63, 6, 10] },
  { id: "stone", name: "Stone", x: 66, y: 85, box: [14, 74, 80, 25] },
] as const;
