"use client";
/**
 * 📱 PHONEBUILD (J, 14 Dec: "how will i start the new chats? … I cant start task cards most importantly"): every prepared
 * chat as one card with one Start. A phone cannot open a chat on the PC's folder itself, so Start leaves the same press the
 * Builder's queue leaves and the coordinator starts it on its next turn; "On my PC" opens the app's new chat there.
 */
import * as React from "react";
import { press, readPhone, usePhone } from "./data";
import { PcOffline } from "../PcOffline";
import type { HomeStart } from "./homeFeed";
import { Page } from "./parts";
import { startPress, type QueueChat } from "../../agents/queue/queue";

function Card({ s, onSaid }: { s: HomeStart; onSaid: (w: string) => void }) {
  const [done, setDone] = React.useState(false), [busy, setBusy] = React.useState(false);
  const start = async (here: boolean) => {
    setBusy(true);
    const why = here ? await press("/lanes/start", { code: s.code }) : await press("/lanes/press", startPress({ id: s.id, code: s.code, emoji: s.emoji } as QueueChat));
    setBusy(false);
    onSaid(why || (here ? `${s.emoji} ${s.code} is open on your PC. Press Send there.` : `${s.emoji} ${s.code} is next: your coordinator starts it on its next turn. Send it any message in the Claude app to make that now.`));
    if (!why) { setDone(true); void readPhone(); }
  };
  return (
    <article className="ph-card" data-ph-start={s.code}>
      <b style={{ fontSize: 17 }}>{s.emoji} {s.code}</b>
      <p style={{ margin: "4px 0 10px", fontSize: 15 }}>{s.title}</p>
      {s.model ? <p className="ph-soft" style={{ margin: "0 0 10px" }}>{[s.model, s.effort].filter(Boolean).join(" · ")}</p> : null}
      <div className="ph-row">
        <button type="button" className="go" data-ph-go={s.code} disabled={busy || done} onClick={() => void start(false)} style={{ flex: 2 }}>{done ? "Asked" : "Start"}</button>
        <button type="button" data-ph-onpc={s.code} disabled={busy || done} onClick={() => void start(true)} style={{ flex: 1 }}>On my PC</button>
      </div>
    </article>
  );
}

export function StartPage() {
  const { home, off } = usePhone();
  const [said, setSaid] = React.useState(""), [text, setText] = React.useState(""), [busy, setBusy] = React.useState(false);
  const lead = home?.chats.find((c) => c.lead);
  const fresh = async () => {
    const words = text.trim();
    if (!words || !lead || busy) return;
    setBusy(true);
    const why = await press("/lanes/press", { kind: "new-chat", target: lead.id, text: words });
    setBusy(false);
    setSaid(why || `${lead.badge} starts a new chat for this on its next turn.`);
    if (!why) setText("");
  };
  return (
    <Page name="start" title="Start a chat" right={<a className="k" href="https://claude.ai/code" target="_blank" rel="noreferrer" data-ph-claude="">Claude</a>} foot={
      <>
        <div className="ph-said" role="status" data-ph-said="">{said}</div>
        <form className="ph-foot" onSubmit={(e) => { e.preventDefault(); void fresh(); }}>
          <textarea rows={Math.min(4, Math.max(1, Math.ceil(text.length / 34)))} value={text} onChange={(e) => setText(e.target.value)} aria-label="What a new chat should do" placeholder="Or say what a new chat should do" />
          <button className="go" type="submit" data-ph-new="" disabled={busy || !text.trim() || !lead}>Start</button>
        </form>
      </>
    }>
      <div className="ph-body">
        {off ? <div data-ph-off=""><PcOffline onRetry={() => void readPhone(true)} /></div> : !home ? <p>Reading your PC…</p> : home.starts.length ? home.starts.map((s) => <Card key={s.id} s={s} onSaid={setSaid} />) : <p>No prepared chats. Say below what a new one should do.</p>}
      </div>
    </Page>
  );
}
