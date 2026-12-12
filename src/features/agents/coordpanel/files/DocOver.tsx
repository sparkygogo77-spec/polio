"use client";
/**
 * 🎯 CROSSCHIP (J, 11 Dec 2026 22:40: "i want mini document icons that show mini document preview chips in the prompt line that on
 * hover shows the entire document over the workspace, clicking it left click would keep it open for editing"): a file or folder
 * dropped in the prompt (`[files 2]`), whole, over the workspace. A hover shows it; a press keeps it open to edit, and what is
 * typed is what Send carries.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";
import { create } from "zustand";
import { LAYERS } from "@/core/layers";
import { keepRef, readRefs } from "@/features/agents/panel/mention/refs";
import { roomNow } from "@/features/studio/pastepic/room";
import { dropChip } from "@/features/studio/interface/pick/dropChip";

export const useDocOver = create<{ token: string | null; pinned: boolean }>(() => ({ token: null, pinned: false }));
const shut = () => useDocOver.setState({ token: null, pinned: false });

/** A small page with a folded corner and its lines: the document's mark on its chip. */
export function DocGlyph({ size = 12 }: { size?: number }) {
  return (
    <svg aria-hidden data-doc-glyph="" width={Math.round(size * 0.8)} height={size} viewBox="0 0 10 12.5" fill="#fff" stroke="#04121c" strokeWidth="1" strokeLinejoin="round" style={{ flex: "none" }}>
      <path d="M.8.8h5.600l2.800 2.800v8.100H.8z" /><path d="M6.400.8v2.800h2.800M2.600 6h4.800M2.600 8h4.800M2.600 10h3" fill="none" />
    </svg>
  );
}

export function DocOver() {
  const { token, pinned } = useDocOver();
  return token ? <Doc key={token} token={token} pinned={pinned} /> : null;
}

function Doc({ token, pinned }: { token: string; pinned: boolean }) {
  const refs = readRefs();
  const name = refs[`${token}#name`] ?? token.replace(/[[\]]/g, "");
  const [text, setText] = React.useState(refs[token] ?? "");
  const room = roomNow();
  const write = (v: string) => { setText(v); keepRef(token, v); keepRef(`${token}#name`, name); };
  React.useEffect(() => {
    if (!pinned) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); shut(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [pinned]);
  const btn: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 4, height: 26, padding: "0 9px", borderRadius: 7, fontSize: 12, fontWeight: 800, color: "#f6f1ff", background: "rgba(255,255,255,.08)", border: "1px solid rgba(127,211,255,.55)", cursor: "pointer" };
  return createPortal(
    <section data-doc-over={token} data-doc-pinned={pinned ? "1" : "0"} role="dialog" aria-label={`${name}, over your workspace`} className="fixed flex flex-col"
      style={{ zIndex: LAYERS.pasteup - 1, left: room.left, top: room.top, width: room.width, height: room.height, boxSizing: "border-box", padding: 12, gap: 8, background: "rgba(4,2,10,.82)", pointerEvents: pinned ? "auto" : "none" }}>
      <header className="flex shrink-0 items-center" style={{ gap: 6, color: "#f6f1ff", fontSize: 13, fontWeight: 800 }}>
        <DocGlyph size={16} /><span className="min-w-0 flex-1 truncate">{name}</span>
        {pinned ? (
          <>
            <button type="button" data-doc-done="" title="Done: your changes are in the prompt's copy (the file itself is not touched)" style={{ ...btn, color: "#04121c", background: "#3ddc84", borderColor: "#3ddc84" }} onClick={shut}><Check size={14} />Done</button>
            <button type="button" data-doc-remove="" title="Remove: out of your prompt" style={{ ...btn, borderColor: "#ff5a6e", color: "#ff8a9a" }} onClick={() => { shut(); dropChip(token); }}><X size={14} />Remove</button>
          </>
        ) : null}
      </header>
      <textarea data-doc-text="" aria-label={`${name}: its words`} readOnly={!pinned} value={text} spellCheck={false} onChange={(e) => write(e.target.value)} onKeyDown={(e) => { if (e.key !== "Escape") e.stopPropagation(); }}
        style={{ flex: 1, minHeight: 0, width: "min(100%, 900px)", alignSelf: "center", boxSizing: "border-box", resize: "none", padding: "28px 34px", borderRadius: 4, border: 0, outline: "none", background: "#fbfaf6", color: "#16141c", font: "13px/1.55 ui-monospace, Menlo, Consolas, monospace", boxShadow: "0 10px 40px rgba(0,0,0,.6)" }} />
    </section>,
    document.body,
  );
}
