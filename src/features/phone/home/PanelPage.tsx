"use client";
/** 📱 PHONEBUILD: the coordinator panel at a phone's width: who works, their last words, what he sent, and one line to type in. */
import * as React from "react";
import { STATE_COLOUR, STATE_WORD } from "../../agents/lanes";
import { press, readPhone, usePhone } from "./data";
import { PcOffline } from "../PcOffline";
import type { HomeChat } from "./homeFeed";
import { Page, ago } from "./parts";

function Chat({ c, open, aimed, onOpen, onAim }: { c: HomeChat; open: boolean; aimed: boolean; onOpen: () => void; onAim: () => void }) {
  const tint = STATE_COLOUR[c.state], lines = open ? c.lines : c.lines.slice(-1);
  return (
    <article className="ph-card" data-ph-chat={c.id} style={{ borderColor: tint, borderWidth: c.lead ? 2 : 1 }}>
      <button type="button" aria-expanded={open} onClick={onOpen} style={{ width: "100%", justifyContent: "flex-start", textAlign: "left", background: "none", border: 0, padding: 0 }}>
        <span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 17 }}>{c.badge}</b>{c.title ? <span className="ph-soft" style={{ display: "block", fontWeight: 500 }}>{c.title}</span> : null}</span>
        <span style={{ color: tint, fontSize: 14, flex: "0 0 auto" }}>{STATE_WORD[c.state]}</span>
      </button>
      {lines.map((l, i) => <p key={i} data-ph-line="" style={{ margin: "8px 0 0", fontSize: 15 }}>{l.text}{ago(l.at) ? <span className="ph-soft" style={{ whiteSpace: "nowrap" }}> · {ago(l.at)}</span> : null}</p>)}
      {open ? <button type="button" data-ph-aim={c.id} aria-pressed={aimed} onClick={onAim} style={{ marginTop: 10, width: "100%" }}>{aimed ? "Your line goes to this chat" : "Write to this chat"}</button> : null}
    </article>
  );
}

export function PanelPage() {
  const { home, off } = usePhone();
  const [open, setOpen] = React.useState(""), [aim, setAim] = React.useState(""), [text, setText] = React.useState(""), [said, setSaid] = React.useState(""), [busy, setBusy] = React.useState(false), [notes, setNotes] = React.useState(false);
  const chats = home?.chats ?? [], lead = chats.find((c) => c.lead), to = chats.find((c) => c.id === aim) ?? lead;
  const send = async () => {
    const words = text.trim();
    if (!words || !to || busy) return;
    setBusy(true);
    const why = await press("/lanes/press", { kind: "say", target: to.id, text: words });
    setBusy(false);
    if (why) { setSaid(why); return; }
    setText(""); setSaid(`Kept for ${to.badge}. It reads it on its next turn.`);
    void readPhone();
  };
  return (
    <Page name="panel" title="Coordinator panel" foot={
      <>
        <div className="ph-said" role="status" data-ph-said="">{said}</div>
        <form className="ph-foot" data-ph-prompt="" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <textarea rows={Math.min(4, Math.max(1, text.split("\n").length, Math.ceil(text.length / 34)))} value={text} onChange={(e) => setText(e.target.value)} aria-label="Your line" placeholder={to ? `Write to ${to.badge}` : "No coordinator is working"} />
          <button className="go" type="submit" data-ph-send="" disabled={busy || !text.trim() || !to}>Send</button>
        </form>
      </>
    }>
      <div className="ph-body">
        {off ? <div data-ph-off=""><PcOffline onRetry={() => void readPhone(true)} /></div> : !home ? <p>Reading your PC…</p> : null}
        {chats.map((c) => <Chat key={c.id} c={c} open={open === c.id} aimed={to?.id === c.id} onOpen={() => setOpen(open === c.id ? "" : c.id)} onAim={() => setAim(c.id)} />)}
        {home ? <button type="button" data-ph-notes="" aria-expanded={notes} onClick={() => setNotes(!notes)} style={{ width: "100%", justifyContent: "space-between", margin: "4px 0 10px" }}><span>Your notes</span><span>{home.notes.length}</span></button> : null}
        {notes ? home?.notes.map((n, i) => <article key={i} className="ph-card" data-ph-note=""><p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{n.text}</p><span className="ph-soft">{[n.to, ago(n.at), n.read ? "read" : "not read yet"].filter(Boolean).join(" · ")}</span></article>) : null}
      </div>
    </Page>
  );
}
