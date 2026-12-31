"use client";

import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Mic, Square } from "lucide-react";
import { Button } from "@/core/ui";
import { measurePromptBudget, mergeTranscript } from "./voicePrompt";

interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: (event: { results: SpeechRecognitionResultList }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
}

type Constructor = new () => Recognition;

function speechApi() {
  if (typeof window === "undefined") return;
  const browser = window as Window & { SpeechRecognition?: Constructor; webkitSpeechRecognition?: Constructor };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

export interface VoicePromptButtonProps {
  draft: string;
  setDraft: Dispatch<SetStateAction<string>>;
  lang?: string;
  /** Only the mic and what it hears: no size of the prompt beside it. */
  bare?: boolean;
}

export function VoicePromptButton({ draft, setDraft, lang, bare = false }: VoicePromptButtonProps) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const session = useRef<Recognition | null>(null);
  const press = useRef<{ id: number; started: number } | null>(null);
  const update = useRef(setDraft);
  useLayoutEffect(() => { update.current = setDraft; }, [setDraft]);

  useEffect(() => {
    setSupported(Boolean(speechApi()));
    return () => {
      const current = session.current;
      session.current = null;
      try { current?.abort(); } catch { /* Already ended. */ }
    };
  }, []);

  function stop() {
    const current = session.current;
    if (!current) return;
    // Keep receiving the last final result until the browser signals end.
    try { current.stop(); } catch { current.onend(); }
  }

  function start() {
    const Api = speechApi();
    if (!Api || session.current) return;
    setError("");
    try {
      const current = new Api();
      current.lang = lang || navigator.language || "en-US";
      current.continuous = true;
      current.interimResults = true;
      // Each result list repeats the finalized prefix from earlier events.
      let committed = 0;
      current.onresult = ({ results }) => {
        if (session.current !== current) return;
        let interim = "";
        for (let i = committed; i < results.length; i++) {
          const result = results[i];
          const words = result?.[0]?.transcript ?? "";
          if (result?.isFinal) {
            committed = i + 1;
            update.current(previous => mergeTranscript(previous, words, true));
          } else {
            interim = mergeTranscript(interim, words, true);
          }
        }
        setPreview(interim);
      };
      current.onend = () => {
        if (session.current !== current) return;
        session.current = null;
        setListening(false);
        setPreview("");
      };
      current.onerror = ({ error }) => {
        if (session.current !== current) return;
        setError(error === "not-allowed" ? "Allow microphone access to dictate." :
          error === "no-speech" ? "No speech heard. Try again." : "Dictation failed. Try again or type.");
        current.onend();
      };
      session.current = current;
      setListening(true);
      current.start();
    } catch {
      session.current = null;
      setListening(false);
      setError("Couldn’t start dictation. Check microphone access.");
    }
  }

  const { chars, words, tokens, tier, hints } = measurePromptBudget(draft);
  const help = !supported ? "Voice input unavailable in this browser. You can still type." :
    listening ? "Stop dictation" : "Tap to dictate or hold to talk";
  const details = [chars + " characters", words + " words", "~" + tokens + " tokens", ...hints].join(" · ");
  return (
    <span data-voice-prompt={listening ? "listening" : ""} className={`inline-flex min-w-0 items-center gap-1 text-plain ${bare ? "shrink-0" : "flex-wrap"}`}>
      <span title={help}>
        <Button type="button" size="iconXs" variant={listening ? "danger" : "ghost"}
          className="touch-none" disabled={!supported} aria-label={help} aria-pressed={listening}
          onPointerDown={event => {
            if (event.button !== 0 || !event.isPrimary) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            if (session.current) return stop();
            press.current = { id: event.pointerId, started: event.timeStamp };
            start();
          }}
          onPointerUp={event => {
            if (press.current?.id !== event.pointerId) return;
            const held = event.timeStamp - press.current.started >= 350;
            press.current = null;
            if (held) stop();
          }}
          onLostPointerCapture={event => {
            if (press.current?.id !== event.pointerId) return;
            press.current = null;
            stop();
          }}
          onContextMenu={event => event.preventDefault()}
          onClick={event => {
            // Pointer taps already ran on press. Keyboard and assistive clicks have no tap count.
            if (event.detail === 0) session.current ? stop() : start();
          }}>
          {listening ? <Square /> : <Mic />}
        </Button>
      </span>
      {chars > 0 && !bare && <span title={details} aria-label={details} className={`rounded-full bg-elevated px-2 py-1 tabular-nums ${
        tier === "too_long" ? "text-down" : tier === "heavy" ? "text-accent" : "text-fg-muted"
      }`}>
        {tier.replace("_", " ")} · {chars} chars · ~{tokens} tokens
      </span>}
      <span role="status" title={error || preview} className={`min-w-0 truncate rounded-md bg-panel text-fg-muted empty:hidden ${bare ? "max-w-28" : "max-w-56"}`}>
        {error || preview}
      </span>
    </span>
  );
}
