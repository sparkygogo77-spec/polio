"use client";
import * as React from "react";
import { Button, Kbd, Textarea } from "@/core/ui";
import { useLive } from "../feed";
import { ASK_OPUS_ON } from "./lineRules";
import { readReply } from "./pane";

export default function PaneTools({ asking, ask, scrub }: {
  asking: boolean; ask: () => void; scrub: (value: string) => string;
}) {
  const box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { if (asking) box.current?.querySelector("textarea")?.focus(); }, [asking]);
  return <>
    <div data-task-line-tools="" className="flex flex-wrap items-center gap-1 px-2 py-1">
      {ASK_OPUS_ON ? <Button size="xs" aria-expanded={asking} onClick={ask} shortcut="alt+i">Ask Opus</Button> : null}
      <details className="text-small">
        <summary className="cursor-pointer">Keys</summary>
        <Kbd>alt+j</Kbd> Next <Kbd>alt+k</Kbd> Previous <Kbd>alt+a</Kbd> Active <Kbd>alt+n</Kbd> Needs you <Kbd>alt+t</Kbd> Hide work
      </details>
    </div>
    {ASK_OPUS_ON ? <div ref={box} hidden={!asking}><AskOpus scrub={scrub} /></div> : null}
  </>;
}

function AskOpus({ scrub }: { scrub: (value: string) => string }) {
  const paired = useLive(s => s.helper.state === "paired");
  const [prompt, setPrompt] = React.useState("");
  const [answer, setAnswer] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const current = React.useRef<AbortController | null>(null);
  React.useEffect(() => () => { current.current?.abort(); current.current = null; }, []);
  async function ask() {
    if (!paired || current.current || !prompt.trim()) return;
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    setNotice("");
    setAnswer("");
    try {
      const response = await fetch("http://127.0.0.1:47831/ask-opus", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt }),
        signal: controller.signal, credentials: "omit", redirect: "error",
      });
      await readReply(response, text => {
        if (!controller.signal.aborted) setAnswer(previous => previous + text);
      });
    } catch (error) {
      if (!controller.signal.aborted) setNotice(error instanceof TypeError
        ? "Check the paired Helper and run node helper/claude/local.ts on this PC."
        : error instanceof Error ? error.message : "Opus could not reply.");
    } finally {
      if (current.current === controller) {
        current.current = null;
        setBusy(false);
      }
    }
  }
  return <div className="grid gap-1 p-2 text-plain">
    <Textarea data-opus-input="" aria-label="Question for Opus" placeholder="Ask Opus a question…" rows={2}
      maxLength={8000} value={prompt} onChange={e => setPrompt(e.target.value)} />
    <div className="flex items-center gap-2">
      {busy ? <Button size="xs" variant="danger" onClick={() => { current.current?.abort(); setNotice("Stopped."); }}>Stop</Button>
        : <Button size="xs" disabled={!paired || !prompt.trim()} onClick={ask}>Send to Opus</Button>}
      <span role="status">{notice || (busy ? "Replying…" : paired ? "Only your question is sent." : "Pair the local Helper first.")}</span>
    </div>
    {answer && <div className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-large">{scrub(answer)}</div>}
  </div>;
}
