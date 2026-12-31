"use client";
/** 📖 TERMTABS: the "Words" key in a chat's header: the three ways new words show, and Off. */
import * as React from "react";
import { Popover } from "@/core/ui/popover";
import { openPage } from "@/core/shell/workspacePages";
import { MODES, type Mode } from "./rules";
import { setMode, showWords, useTerms } from "./store";

export const MODE_WORDS: Record<Mode, [name: string, does: string]> = {
  inline: ["In the text", "New words are underlined. Point at one to open it."],
  strip: ["Under the message", "A line under each message lists its new words."],
  quiet: ["Quiet", "Underlined, and nothing opens until you press."],
  off: ["Off", "No words are marked."],
};

export function ModePick() {
  const { terms } = useTerms();
  return (
    <div role="radiogroup" aria-label="How new words show" className="flex flex-col gap-1">
      {MODES.map((m) => (
        <button key={m} type="button" role="radio" aria-checked={terms.mode === m} data-words-mode={m} onClick={() => setMode(m)}
          className="rounded px-2 py-1 text-left outline-none hover:bg-white/10 focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
          style={{ border: `1px solid ${terms.mode === m ? "var(--accent)" : "transparent"}`, color: "#f6f1ff", cursor: "pointer" }}>
          <b style={{ display: "block", fontSize: 13 }}>{MODE_WORDS[m][0]}</b>
          <span style={{ display: "block", fontSize: 12, color: "#b9b3cc" }}>{MODE_WORDS[m][1]}</span>
        </button>
      ))}
    </div>
  );
}

export function WordsKey({ height = 26 }: { height?: number }) {
  const [open, setOpen] = React.useState(false);
  const { terms } = useTerms();
  return (
    <Popover open={open} onOpenChange={setOpen} side="top" align="start" className="w-64"
      contentProps={{ onClick: (e) => e.stopPropagation(), onKeyDown: (e) => e.stopPropagation() }}
      content={<div data-words-menu="">
        <ModePick />
        <button type="button" data-words-open="" onClick={() => { setOpen(false); showWords(true); openPage("/learn"); }} className="mt-2 rounded px-2 py-1 outline-none hover:underline focus-visible:underline"
          style={{ border: 0, background: "transparent", color: "var(--accent)", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>My words and level →</button>
      </div>}>
      <button type="button" data-words-key="" data-words-now={terms.mode} title={`New words: ${MODE_WORDS[terms.mode][0]}`} onClick={(e) => e.stopPropagation()}
        style={{ height, padding: "0 7px", borderRadius: height < 22 ? 5 : 7, fontSize: height < 22 ? 11 : 11.5, fontWeight: 800, color: "#f6f1ff", opacity: terms.mode === "off" ? 0.6 : 1, background: open ? "rgba(255,255,255,.12)" : "transparent", border: "1px solid rgba(255,255,255,.22)", cursor: "pointer" }}>Words</button>
    </Popover>
  );
}
