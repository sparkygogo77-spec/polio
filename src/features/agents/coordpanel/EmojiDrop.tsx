"use client";
/**
 * 🪟 PANEPOLISH2 (J's 21:34 mark 1, 29 Nov 2026: "icon should be before the C number and should dropdown a menu of
 * emojis and icons to select"): the coordinator's emoji, first in the head; a press opens a menu of emojis and icon
 * marks in groups, plus a box for any emoji he types or pastes. A pick is saved with the coordinator's name (the
 * Helper's /lanes/name, the same route Rename uses), so every view shows it.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { readLanes } from "../feed";
import { renameCoordinator } from "./RenameLabel";

/** The menu: groups J reads at a glance. "Marks" are the icon-like symbols. */
export const EMOJI_GROUPS: readonly { name: string; list: readonly string[] }[] = [
  { name: "Guides", list: ["🧭", "🗺️", "🔭", "🛰️", "🪐", "🌙", "⭐", "☀️", "🌋", "🌊", "🌲", "🏔️"] },
  { name: "Makers", list: ["🛠️", "⚙️", "🔧", "🧰", "🧪", "🧬", "🧱", "🏗️", "🎨", "🖌️", "✏️", "📐"] },
  { name: "Creatures", list: ["🕷️", "🦉", "🦊", "🐺", "🦅", "🐉", "🦋", "🐝", "🐙", "🦈", "🐢", "🦁"] },
  { name: "Things", list: ["🖥️", "📚", "🗂️", "📦", "🧩", "🎯", "🎛️", "🕹️", "💡", "🔮", "🏮", "🗝️"] },
  { name: "Marks", list: ["◆", "●", "▲", "■", "★", "✦", "✚", "⬢", "⬣", "◉", "☰", "∞"] },
  { name: "Faces", list: ["😀", "😎", "🤖", "👾", "👻", "🧠", "👁️", "🔥", "⚡", "❄️", "🌈", "💎"] },
];

/** One emoji (or mark) from what J typed: the first grapheme, or "" when there is none. */
export function firstEmoji(s: string): string {
  const t = s.trim();
  if (!t) return "";
  try {
    const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    for (const { segment } of seg.segment(t)) return /[A-Za-z0-9]/.test(segment) ? "" : segment;
  } catch { /* no Segmenter: the first code point */ }
  const c = Array.from(t)[0] ?? "";
  return /[A-Za-z0-9]/.test(c) ? "" : c;
}

export function EmojiDrop({ id, label, emoji, tone, size = 24, face }: { id: string; label: string; emoji: string; tone: string; size?: number; face: (e: string, size: number) => React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const [shown, setShown] = React.useState(emoji || "🧭");
  const [says, setSays] = React.useState("");
  const [typed, setTyped] = React.useState("");
  const [spot, setSpot] = React.useState<{ left: number; top: number } | null>(null);
  const btn = React.useRef<HTMLButtonElement>(null);
  const menu = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => setShown(emoji || "🧭"), [emoji]);
  React.useLayoutEffect(() => {
    if (!open) { setSpot(null); return; }
    const r = btn.current?.getBoundingClientRect();
    if (r) setSpot({ left: Math.max(8, Math.min(r.left, window.innerWidth - 300)), top: r.bottom + 6 });
  }, [open]);
  React.useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { const t = e.target as Node; if (!menu.current?.contains(t) && !btn.current?.contains(t)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", away, true); window.addEventListener("keydown", esc, true);
    return () => { window.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", esc, true); };
  }, [open]);
  const pick = async (e: string) => {
    if (!e || e === shown) { setOpen(false); return; }
    const was = shown;
    setShown(e); setOpen(false); setSays(""); setTyped("");
    const why = await renameCoordinator(id, label, e);
    if (why) { setShown(was); setSays(why); return; }
    void readLanes();
  };
  const list = open && spot ? createPortal(
    <div ref={menu} data-emoji-menu="" role="menu" aria-label="Pick this coordinator's emoji" className="fixed flex flex-col"
      style={{ ...spot, width: 288, zIndex: 2147483000, padding: 8, gap: 6, borderRadius: 10, background: "rgba(10,6,20,.97)", border: `1px solid ${tone}`, boxShadow: "0 8px 24px rgba(0,0,0,.5)", fontFamily: "Inter, system-ui, sans-serif" }}>
      <input data-emoji-type="" aria-label="Type or paste any emoji" placeholder="Type or paste any emoji, Enter" value={typed}
        onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); void pick(firstEmoji(typed)); } }} onKeyUp={(e) => e.stopPropagation()}
        style={{ height: 26, padding: "0 8px", borderRadius: 6, border: "1px solid rgba(255,255,255,.25)", background: "rgba(0,0,0,.5)", color: "#f6f1ff", fontSize: 12, outline: "none" }} />
      {EMOJI_GROUPS.map((g) => (
        <section key={g.name} data-emoji-group={g.name} className="flex flex-col" style={{ gap: 2 }}>
          <h4 className="m-0" style={{ fontSize: 10, letterSpacing: ".05em", textTransform: "uppercase", color: tone }}>{g.name}</h4>
          <div className="flex flex-wrap" style={{ gap: 2 }}>
            {g.list.map((e) => (
              <button key={e} type="button" role="menuitem" data-emoji-pick={e} aria-label={`Use ${e}`} aria-current={e === shown ? "true" : undefined} onClick={() => void pick(e)}
                className="tactile" style={{ width: 22, height: 22, borderRadius: 5, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 14, lineHeight: 1, color: "#f6f1ff",
                  background: e === shown ? tone : "rgba(255,255,255,.06)", border: 0 }}>{e}</button>
            ))}
          </div>
        </section>
      ))}
    </div>, document.body) : null;
  return (
    <>
      <button ref={btn} type="button" data-manager-emoji-pick="" data-manager-emoji={shown} aria-haspopup="menu" aria-expanded={open} aria-label={`${shown}: press to pick this coordinator's emoji`}
        title={says || "Pick this coordinator's emoji"} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
        className="tactile inline-flex shrink-0 items-center justify-center rounded-md"
        style={{ width: size + 6, height: size + 6, padding: 0, background: open ? "rgba(255,255,255,.12)" : "transparent", border: 0, textDecoration: says ? "underline wavy #ff5a52" : undefined }}>
        {face(shown, size)}
      </button>
      {list}
    </>
  );
}
