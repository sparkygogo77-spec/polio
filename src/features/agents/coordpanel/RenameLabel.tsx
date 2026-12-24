"use client";
/**
 * 🎛️ PANEL2 (J, 24 Nov, his e4: "the C26 which i also thought was a button for something or maybe it should be
 * renamable"): the coordinator's big label is a press. It opens a box in its place with the label in it; Enter (or a
 * press away) saves it as the coordinator's name on its row through the Helper (`/lanes/name`, the naming card's own
 * rename), Escape puts it back. The label shows the new name from the next read on.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../context";
import { readLanes } from "../feed";

/** What the Helper takes as a name: 2 to 16 letters or digits. */
export const cleanName = (s: string) => s.replace(/[^A-Za-z0-9]/g, "").slice(0, 16);

export async function renameCoordinator(id: string, code: string, emoji: string): Promise<string> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), 4000);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/name`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, code, emoji }), signal: stop.signal, cache: "no-store" });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    return r.ok && j?.ok ? "" : `Not renamed: ${j?.error ?? `the Helper answered ${r.status}`}.`;
  } catch { return "Not renamed: the Helper on your PC did not answer."; } finally { clearTimeout(t); }
}

export function RenameLabel({ id, label, emoji, tone, style }: { id: string; label: string; emoji: string; tone: string; style: React.CSSProperties }) {
  const [editing, setEditing] = React.useState(false);
  const [text, setText] = React.useState(label);
  const [says, setSays] = React.useState("");
  const [shown, setShown] = React.useState(label);
  React.useEffect(() => setShown(label), [label]);
  const box = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { if (editing) { box.current?.focus(); box.current?.select(); } }, [editing]);
  /* ♊ NEONFIX: the box was already left (Escape, or Enter's own save): the blur that follows as it goes saves nothing. */
  const left = React.useRef(false);
  const save = async () => {
    if (left.current) return;
    left.current = true;
    const code = cleanName(text);
    setEditing(false);
    if (!code || code === shown) return;
    if (code.length < 2) { setSays("Not renamed: a name is 2 to 16 letters or digits."); return; }
    const was = shown;
    setShown(code); setSays("");
    const why = await renameCoordinator(id, code, emoji || "🧭");
    if (why) { setShown(was); setSays(why); return; }
    void readLanes();
  };
  if (editing) {
    return (
      <input ref={box} data-manager-rename="" aria-label="Rename this coordinator" value={text} maxLength={16}
        onChange={(e) => setText(cleanName(e.target.value))}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); void save(); } else if (e.key === "Escape") { e.preventDefault(); left.current = true; setEditing(false); setText(shown); } }}
        onKeyUp={(e) => e.stopPropagation()} onBlur={() => void save()} onClick={(e) => e.stopPropagation()}
        style={{ ...style, width: `${Math.max(3, text.length + 1)}ch`, minWidth: 60, padding: "0 4px", border: `1px solid ${tone}`, borderRadius: 6, background: "rgba(0,0,0,.55)", outline: "none" }} />
    );
  }
  return (
    <button type="button" data-manager-cnumber="" data-manager-rename-press="" aria-label={`${shown}: press to rename this coordinator`} title={says || "Press to rename this coordinator"}
      onClick={(e) => { e.stopPropagation(); left.current = false; setText(shown); setSays(""); setEditing(true); }}
      className="tactile rounded-md" style={{ ...style, padding: "0 2px", background: "transparent", border: 0, cursor: "text", textDecoration: says ? `underline wavy #ff5a52` : undefined }}>
      {shown}
    </button>
  );
}
