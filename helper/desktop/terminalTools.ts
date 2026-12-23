/* The message line in src/features/agents reads these tools once its own `panel/terminalTools.ts` is merged; bundle.mjs
   then points this file at that one, so both sides share one context. Until then the panel opens without the hints and
   the Dictate key, and nothing else changes. */
import { createContext, useEffect, useState, type ComponentType } from "react";
import type { HistoryStep } from "@/features/agents/lanes";
import type { SentNote } from "@/features/agents/coordpanel/sentNotes";
import type { SaidLine } from "@/features/agents/panel/voidFeed";

// Only the standalone host supplies local dictation and next-step hints.
export const TerminalTools = createContext<{
  context: (target: string, lines: SaidLine[], notes: SentNote[], replies: HistoryStep[]) => string;
  suggest: Suggest;
  haiku: boolean;
  toggle: () => void;
  Voice: ComponentType<{ onWords: (words: string) => void; disabled: boolean }>;
} | null>(null);

type Suggest = (request: string, signal: AbortSignal, preview: (words: string) => void) => Promise<{ words: string; source: string }>;

// An old completion must never become the Tab action for a different exchange.
export function useHint(request: string, suggest?: Suggest) {
  const [result, setResult] = useState({ request: "", words: "", source: "" });
  useEffect(() => {
    if (!request || !suggest) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(() => {
      void suggest(request, signal, words => {
        if (!signal.aborted) setResult({ request, words, source: "pending" });
      }).then(hint => {
        if (!signal.aborted) setResult({ ...hint, request });
      }).catch(() => { if (!signal.aborted) setResult({ request, words: "", source: "" }); });
    }, 120);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [request, suggest]);
  return request && request === result.request ? result : { words: "", source: request ? "pending" : "" };
}
