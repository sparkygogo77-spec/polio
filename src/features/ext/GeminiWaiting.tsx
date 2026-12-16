"use client";
/**
 * 🧳 GEMPACK (J, 11 Dec: "DO NOT prompt gemini until we have setup a proper permissory state for this through the builder",
 * "just as bare bone simplistic"): every prompt a chat prepared for Gemini, waiting for J. One line each; a press opens it:
 * the words (he can change them), every picture and file that would go with them, then Send or Not now. Nothing else in
 * the Builder or the Helper sends a chat's prompt (helper/server/geminiGate.ts).
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../agents/context";

const INK = "#f6f1ff", DIM = "#a9b6c8", BAN = "#facc15", WARN = "#ffb020";
const chip: React.CSSProperties = { height: 26, padding: "0 10px", borderRadius: 7, fontSize: 11.5, fontWeight: 800, color: INK, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.28)", cursor: "pointer", whiteSpace: "nowrap" };

type HeldFile = { name: string; kind: "picture" | "text"; bytes: number };
export type Held = { id: string; road: string; to: string; title: string; note: string; from: string; at: string; prompt: string; rev: string; attached: HeldFile[]; parts: { name: string; attached: HeldFile[] }[]; fresh: boolean; chatUrl?: string; lastError?: string; stop?: string };
type Call = (path: string, body?: unknown, waitMs?: number) => Promise<Record<string, unknown> & { ok?: boolean; error?: string }>;

export const sizeWord = (b: number) => (b >= 1 << 20 ? `${(b / (1 << 20)).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const filesOf = (h: Held) => [...h.attached, ...h.parts.flatMap((p) => p.attached)];
/** What one press does, in plain words. */
export function sendWill(h: Held): string {
  const files = filesOf(h), bytes = files.reduce((n, f) => n + f.bytes, 0);
  const what = files.length ? `the words and ${files.length} file${files.length > 1 ? "s" : ""} (${sizeWord(bytes)})` : "the words";
  if (h.parts.length) return `Send opens ${h.parts.length} new chats in ${h.to}, one per part, with ${what} shared out between them.`;
  return `Send puts ${what} into ${h.road !== "nano" ? h.to : h.fresh ? `a new chat in ${h.to}` : h.chatUrl ? `an earlier chat in ${h.to}` : `the chat open in ${h.to}`}.`;
}

/** ♊ NEONLEAD: the prompts that can go together in one Send all (pictures and words for Gemini in Brave; a code review keeps its own Send). */
export const together = (held: Held[]) => held.filter((h) => h.road === "nano" && !h.stop && !h.parts.length && !h.attached.some((f) => f.kind === "text"));

export function GeminiWaiting({ held, call, onSaid, onChanged }: { held: Held[]; call: Call; onSaid: (s: string) => void; onChanged: () => void }) {
  const [open, setOpen] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);
  const all = together(held);
  /* J, 16 Dec: "send all of our design requests at once … have one neon chat sort it out". One press, one message, one chat. */
  const sendAll = async () => {
    setSending(true);
    const j = await call("/neon/send-all", {}, 60_000);
    setSending(false);
    onSaid(j.ok ? String(j.says ?? "") : `Not sent: ${j.error}.`);
    onChanged();
  };
  return (
    <section data-gemini-waiting={held.length} aria-label="Prompts waiting for your yes" className="flex shrink-0 flex-col gap-1.5">
      <span className="flex flex-wrap items-center gap-2" style={{ fontSize: 11.5, color: DIM }}>{held.length ? <><b style={{ color: BAN }}>Waiting for your yes: {held.length}</b> · nothing goes to Gemini until you press Send</> : "Nothing is waiting for your yes. Prompts chats prepare for Gemini show here first."}
        {all.length > 1 ? <button type="button" data-gemini-send-all={all.length} disabled={sending} title="One message into the Neon chat: Neon sorts them, writes each picture prompt and makes them there, one after another" onClick={() => void sendAll()}
          style={{ ...chip, marginLeft: "auto", color: "#04121c", background: BAN, borderColor: BAN, opacity: sending ? 0.5 : 1 }}>{sending ? "Sending…" : `Send all ${all.length} to Neon`}</button> : null}
      </span>
      {held.map((h) => <Row key={h.id} h={h} open={open === h.id} onOpen={() => setOpen((o) => (o === h.id ? null : h.id))} call={call} onSaid={onSaid} onChanged={onChanged} />)}
    </section>
  );
}

function Row({ h, open, onOpen, call, onSaid, onChanged }: { h: Held; open: boolean; onOpen: () => void; call: Call; onSaid: (s: string) => void; onChanged: () => void }) {
  const [edit, setEdit] = React.useState<string | null>(null); // J's own wording, when he changes it
  /* The version he opened is the one a press sends: if the chat changes it meanwhile, the Helper refuses and it is shown again. */
  const [seen, setSeen] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [text, setText] = React.useState<{ n: number; text: string } | null>(null);
  const changed = open && seen !== null && seen !== h.rev;
  const press = () => { if (!open) { setSeen(h.rev); setEdit(null); setText(null); } onOpen(); };
  const answer = async (door: "/send" | "/no") => {
    setBusy(true);
    const j = await call(door, { id: h.id, rev: seen, ...(door === "/send" && edit !== null ? { prompt: edit } : {}) });
    setBusy(false);
    onSaid(j.ok ? String(j.says ?? "") : `Not sent: ${j.error}.`);
    onChanged();
  };
  const read = async (n: number) => {
    if (text?.n === n) return setText(null);
    const j = await call(`/held/text?id=${encodeURIComponent(h.id)}&n=${n}`);
    setText({ n, text: j.ok ? String(j.text ?? "") : `Not read: ${j.error}.` });
  };
  /* The Helper counts pictures first, then text files, then each part's files: the same order here. */
  const flat = filesOf(h).map((f, n) => ({ ...f, n }));
  const own = flat.slice(0, h.attached.length);
  let at = h.attached.length;
  const parts = h.parts.map((p) => { const files = flat.slice(at, at + p.attached.length); at += p.attached.length; return { name: p.name, files }; });
  const line = (f: HeldFile & { n: number }) => f.kind === "picture"
    ? <img key={f.n} src={`${HELPER_ORIGIN}/ext/nano/held/pic?id=${encodeURIComponent(h.id)}&n=${f.n}`} alt={f.name} title={f.name} className="rounded object-cover" style={{ width: 72, height: 72, border: "1px solid rgba(255,255,255,.3)" }} />
    : <button key={f.n} type="button" data-gemini-file={f.name} aria-expanded={text?.n === f.n} title="Read it here" style={{ ...chip, height: 22, fontSize: 10.5, fontWeight: 600 }} onClick={() => void read(f.n)}>{f.name} · {sizeWord(f.bytes)}</button>;
  return (
    <div data-gemini-held={h.id} className="flex flex-col rounded-md" style={{ border: `1px solid ${h.stop || h.lastError ? WARN : BAN}`, background: "rgba(250,204,21,.06)" }}>
      <button type="button" data-gemini-open="" aria-expanded={open} onClick={press} className="flex min-w-0 items-baseline gap-2 px-2 py-1.5 text-left" style={{ color: INK, fontSize: 12.5, background: "none", border: "none", cursor: "pointer" }}>
        <b className="min-w-0 flex-1 truncate">{h.title}</b>
        <span className="shrink-0" style={{ fontSize: 10.5, color: DIM }}>{h.from}{h.parts.length ? ` · ${h.parts.length} chats` : ""}{flat.length ? ` · ${flat.length} file${flat.length > 1 ? "s" : ""}` : ""}</span>
      </button>
      {open ? (
        <div className="flex flex-col gap-2 px-2 pb-2">
          {h.note ? <span style={{ fontSize: 11.5, color: DIM }}>{h.note}</span> : null}
          <textarea data-gemini-words="" aria-label="The words that will be sent" rows={9} value={edit ?? h.prompt} onChange={(e) => setEdit(e.target.value)} onKeyDown={(e) => e.stopPropagation()}
            style={{ boxSizing: "border-box", width: "100%", resize: "vertical", fontFamily: "inherit", fontSize: 12, color: INK, background: "rgba(0,0,0,.45)", border: "1px solid rgba(255,255,255,.22)", borderRadius: 6, padding: "6px 8px" }} />
          {own.length ? <span className="flex flex-wrap gap-1.5">{own.map(line)}</span> : null}
          {parts.map((p, i) => <span key={i} data-gemini-part={p.name} className="flex flex-wrap items-center gap-1.5" style={{ fontSize: 11.5 }}><span style={{ color: DIM }}>{p.name}</span>{p.files.map(line)}</span>)}
          {text ? <pre data-gemini-text="" className="m-0 overflow-auto" style={{ maxHeight: 280, padding: 8, fontSize: 11, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: INK, background: "rgba(0,0,0,.45)", borderRadius: 6 }}>{text.text.length > 200_000 ? `${text.text.slice(0, 200_000)}\n… (the first 200 KB of it)` : text.text}</pre> : null}
          {h.lastError ? <span style={{ fontSize: 11.5, color: WARN }}>Last time it did not go: {h.lastError}.</span> : null}
          {h.stop ? <span data-gemini-stop="" style={{ fontSize: 11.5, color: WARN }}>It cannot go: {h.stop}.</span> : null}
          {changed ? <span data-gemini-changed="" className="flex items-center gap-2" style={{ fontSize: 11.5, color: WARN }}>It changed while you had it open.<button type="button" style={{ ...chip, height: 22 }} onClick={() => { setSeen(h.rev); setEdit(null); setText(null); }}>Show the new one</button></span> : null}
          <span className="flex flex-wrap items-center gap-2">
            <span data-gemini-will="" className="min-w-0 flex-1" style={{ fontSize: 11.5, color: INK }}>{sendWill(h)}</span>
            <button type="button" data-gemini-no="" disabled={busy} style={chip} title="Put it away without sending (it is kept on your PC)" onClick={() => void answer("/no")}>Not now</button>
            <button type="button" data-gemini-send="" disabled={busy || changed || !!h.stop || !(edit ?? h.prompt).trim()} onClick={() => void answer("/send")}
              style={{ ...chip, height: 30, color: "#04121c", background: BAN, borderColor: BAN, opacity: busy || changed || h.stop ? 0.5 : 1 }}>{busy ? "Sending…" : "Send"}</button>
          </span>
        </div>
      ) : null}
    </div>
  );
}
