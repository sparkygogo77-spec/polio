"use client";
/**
 * 🧩 CPANELLEFT (J, 8 Dec: "I need to be able to prompt fix each update because some are flat out wrong"): a small Fix
 * key on every What's new line. It opens a one-line box; Enter (or Send) tells the chat that made the line what is
 * wrong with it (`fixTarget.ts`). Presses and keys stay inside the box, so the card neither clears nor runs the line.
 */
import * as React from "react";
import { VOID } from "@/core/ui/void";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { useLive } from "@/features/agents/feed";
import { chatOfLane, fixPress, laneOfEntry } from "./fixTarget";

const stop = (e: React.SyntheticEvent) => e.stopPropagation();

async function send(body: Record<string, unknown>): Promise<string> {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: ctl.signal });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    return r.ok && j?.ok ? "" : `Not sent: ${j?.error ?? `the Helper answered ${r.status}`}.`;
  } catch {
    return "Not sent: the Helper on your PC did not answer (it takes presses from the live Builder while it runs).";
  } finally { clearTimeout(t); }
}

export function FixLine({ entry, line }: { entry: string | undefined; line: string }) {
  const [open, setOpen] = React.useState(false);
  const [words, setWords] = React.useState("");
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const code = laneOfEntry(entry);
  const chat = useLive((s) => chatOfLane(s.lanes.feed?.coordinators, code));
  const who = chat ? `${chat.emoji ? `${chat.emoji} ` : ""}${chat.code ?? code}` : code || "the coordinator";
  const go = async () => {
    if (!words.trim() || busy) return;
    setBusy(true);
    const no = await send(fixPress(line, words, code, chat));
    setBusy(false);
    if (no) { setSaid(no); return; }
    setWords(""); setOpen(false); setSaid(`Sent to ${who}.`);
  };
  const key: React.CSSProperties = { height: 18, padding: "0 6px", borderRadius: 4, fontSize: 10.5, fontWeight: 700, lineHeight: "16px", border: `1px solid ${VOID.rim}`, background: "transparent", color: VOID.muted, cursor: "pointer" };
  return (
    <span data-merge-news-fix={code || "coordinator"} className="inline-flex flex-wrap items-center gap-1" style={{ marginLeft: 4, verticalAlign: "1px" }}
      onClick={stop} onPointerDown={stop} onKeyDown={stop} onMouseEnter={stop}>
      {open ? (
        <form className="flex w-full items-center gap-1" style={{ marginTop: 2 }} onSubmit={(e) => { e.preventDefault(); void go(); }}>
          <input data-merge-news-fix-words="" autoFocus value={words} onChange={(e) => setWords(e.target.value)} placeholder={`What is wrong? Goes to ${who}`} aria-label={`What is wrong with this line: goes to ${who}`}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") setOpen(false); }}
            className="min-w-0 flex-1 rounded px-1.5" style={{ height: 22, fontSize: 11.5, background: "rgba(0,0,0,.35)", color: VOID.text, border: `1px solid ${VOID.rim}` }} />
          <button type="submit" data-merge-news-fix-send="" disabled={busy || !words.trim()} className="tactile rounded px-2 font-medium"
            style={{ height: 22, fontSize: 11, background: "var(--accent)", color: "var(--accent-fg)", opacity: busy || !words.trim() ? 0.5 : 1 }}>Send</button>
        </form>
      ) : (
        <button type="button" data-merge-news-fix-open="" title={`This line is wrong? Tell ${who} what to fix`} onClick={() => { setSaid(""); setOpen(true); }} className="tactile" style={key}>Fix</button>
      )}
      {said ? <span data-merge-news-fix-said="" role="status" className="text-fine" style={{ color: said.startsWith("Not") ? "#ffc9c9" : "#b8f5c8" }}>{said}</span> : null}
    </span>
  );
}
