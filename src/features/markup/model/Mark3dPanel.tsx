"use client";
/**
 * 🎯 MARK3D: the side of the Models view. The meter (which angles were looked at and marked from, how deep the
 * mark-up is, and at most three nudges), every correction as its one sentence J can rewrite, and Send: one press
 * `markup-model` through the Helper, like Mark up's. Nothing blocks a send; the nudges only ask.
 */
import * as React from "react";
import { Send, X } from "lucide-react";
import { Button } from "@/core/ui/button";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { autoSentence, sentence, STOPS } from "./correction";
import { INKS, type Mark3d } from "./session";

const LIVE_BUILDER = "https://polio-two.vercel.app";

async function post(body: unknown): Promise<string> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 30_000);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (r.ok && j?.ok) return "";
    return r.status === 403 ? "Not saved: the Helper on your PC is older than this Builder. It takes model mark-ups once it is updated." : `Not saved: ${j?.error ?? `the Helper answered ${r.status}`}.`;
  } catch {
    if (window.location.origin !== LIVE_BUILDER) return "Not saved: the Helper takes presses from the live Builder only.";
    return "Not saved: the Helper isn't running, or is older than this Builder. Start it from the dock's Helper tab, then press again.";
  } finally { clearTimeout(timer); }
}

const ANGLE_WORD: Record<(typeof STOPS)[number], string> = { front: "Front", back: "Back", left: "Left", right: "Right", top: "Top", "three-quarter": "¾" };

export function Mark3dPanel({ session, note, onSent }: { session: Mark3d; note: string; onSent: () => void }) {
  React.useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const m = session.meter();
  const cs = session.corrections;

  const send = async () => {
    if (!cs.length || busy) return;
    setBusy(true);
    setSaid("Saving…");
    try {
      const body = await session.payload(note);
      (window as unknown as { __mark3dLastPress?: unknown }).__mark3dLastPress = body;
      const r = await post(body);
      if (r) { setSaid(r); return; }
      /* 🗂 QCARDS: the small Mark up number on this model's answer in the Lanterns boxes. */
      window.dispatchEvent(new CustomEvent("polio:markup-model", { detail: { name: (body as { model?: { name?: string } }).model?.name ?? "" } }));
      setSaid(`Sent ${cs.length} ${cs.length === 1 ? "correction" : "corrections"}: the coordinator passes them to the Blender chat.`);
      session.clear();
      onSent();
    } finally { setBusy(false); }
  };

  return (
    <div className="flex flex-col gap-2" data-mark3d-panel="">
      {/* The meter: angles, depth, nudges. */}
      <div className="flex flex-col gap-1 rounded-md border border-border p-2" data-mark3d-meter={m.score}>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-fg">Depth</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded bg-elevated" aria-hidden>
            <div className="h-full rounded bg-accent transition-[width]" style={{ width: `${m.score}%` }} />
          </div>
          <span className="text-xs tabular-nums text-fg-muted">{m.score}%</span>
        </div>
        <div className="flex flex-wrap gap-1" aria-label="Angles looked at and marked">
          {STOPS.map((s) => (
            <span key={s} data-mark3d-angle={s} data-state={m.angles[s]} title={m.angles[s] === "marked" ? "marked from here" : m.angles[s] === "looked" ? "looked at, nothing marked from here" : "not looked at yet"}
              className="rounded px-1.5 py-0.5 text-[11px]"
              style={m.angles[s] === "marked" ? { background: "var(--accent)", color: "var(--accent-fg)" } : m.angles[s] === "looked" ? { border: "1px solid var(--accent)", color: "var(--fg)" } : { border: "1px dashed var(--border-strong, #666)", color: "var(--fg-muted)" }}>
              {ANGLE_WORD[s]}
            </span>
          ))}
        </div>
        {m.nudges.length > 0 && (
          <ul className="flex flex-col gap-0.5" data-mark3d-nudges="">
            {m.nudges.map((t) => <li key={t} className="text-[11.5px] text-[#d9a400] dark:text-[#ffd23f]">{t}</li>)}
          </ul>
        )}
        {cs.length > 0 && m.zones.unmarked.length > 0 && (
          <span className="text-[11px] text-fg-muted" data-mark3d-unmarked="">Not marked yet: {m.zones.unmarked.length} of {m.zones.marked.length + m.zones.unmarked.length} areas{m.parts.unmarked.length ? `, ${m.parts.unmarked.length} named parts` : ""}</span>
        )}
      </div>

      {/* Every correction as its sentence: click to fill its chips, rewrite to fix it. */}
      <ol className="flex flex-col gap-1.5" data-mark3d-list={cs.length}>
        {cs.map((c) => {
          const gaps = m.corrections.find((x) => x.n === c.n)?.gaps ?? [];
          const ink = INKS[(c.n - 1) % INKS.length];
          return (
            <li key={c.n} data-mark3d-correction={c.n} className="flex items-start gap-1.5 rounded-md p-1" style={{ outline: session.current === c.n ? `1px solid ${ink}` : undefined }}>
              <button type="button" className="mt-1 size-4 shrink-0 rounded-full text-[10px] font-bold text-black" style={{ background: ink }} aria-label={`Open correction ${c.n}'s chips`} onClick={() => session.select(c.n)}>{c.n}</button>
              <textarea
                data-mark3d-sentence={c.n}
                className="min-h-10 flex-1 resize-y rounded border border-transparent bg-transparent p-0.5 text-xs leading-snug text-fg hover:border-border focus:border-border"
                value={sentence(c)}
                title={c.sentence ? `Your wording. Made from the chips: ${autoSentence(c)}` : "Rewrite it if it is not what you mean"}
                onFocus={() => session.current !== c.n && session.select(c.n)}
                onChange={(e) => session.setSentence(c.n, e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
              />
              <span className="flex flex-col items-center gap-1">
                <button type="button" aria-label={`Remove correction ${c.n}`} data-mark3d-remove={c.n} className="text-fg-muted hover:text-fg" onClick={() => session.remove(c.n)}><X className="size-3.5" /></button>
                {gaps.length > 0 && <span className="size-2 rounded-full bg-[#ffb000]" title={`Lacks: ${gaps.join(", ")}`} data-mark3d-gap={gaps.join(",")} />}
              </span>
            </li>
          );
        })}
      </ol>
      <Button size="sm" variant="primary" disabled={!cs.length || busy} onClick={() => void send()} data-mark3d-send={cs.length} title="Save the corrections, their pictures and cameras for the coordinator">
        <Send />
        {cs.length ? `Send ${cs.length} to the coordinator` : "Send to the coordinator"}
      </Button>
      {said && <p className="text-xs text-fg-muted" data-mark3d-said="">{said}</p>}
    </div>
  );
}
