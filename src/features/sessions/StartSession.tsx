"use client";
/**
 * 🎬 SESSIONS item 1: Home's one Start session control. One press starts a session now (named by its day and time);
 * while one runs it reads how long, lit, and a press opens its summary page. It goes back to Start session once the
 * coordinator has closed the session (the page sees the record say so).
 */
import * as React from "react";
import { Clapperboard } from "lucide-react";
import { useActions } from "@/core/actions";
import { leaveHome } from "@/features/home/store";
import { spanWords } from "./format";
import { startSession, useSessionRun } from "./start";

const INK = "#f6f1ff", EDGE = "rgba(190,200,255,0.16)", GOLD = "#ffcf6a";
const SANS = "Inter, system-ui, sans-serif";

export function StartSession() {
  const running = useSessionRun((s) => s.running);
  const busy = useSessionRun((s) => s.busy);
  const error = useSessionRun((s) => s.error);
  const ctx = useActions();
  const [, tick] = React.useState(0);
  React.useEffect(() => { if (!running) return; const t = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(t); }, [running]);
  const open = (id: string) => leaveHome(() => ctx.navigate(`/session/${id}`));
  const onPress = async () => {
    if (busy) return;
    if (running) return open(running.id);
    await startSession();
  };
  const title = running
    ? `Session running since ${new Date(running.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}: ${running.name}. Press for its page; the coordinator closes it at the end.${error ? `\n${error}` : ""}`
    : "Start a session: everything from now until the coordinator closes it lands on one summary page";
  return (
    <button type="button" data-session-start={running ? "running" : "idle"} data-session-id={running?.id} aria-busy={busy || undefined} title={title} onClick={() => void onPress()}
      onPointerDown={(e) => { e.currentTarget.style.transform = "scale(0.97)"; }} onPointerUp={(e) => { e.currentTarget.style.transform = ""; }} onPointerLeave={(e) => { e.currentTarget.style.transform = ""; }}
      style={{ cursor: "pointer", transition: "transform 90ms ease, border-color 120ms ease", display: "flex", alignItems: "center", gap: 6, height: 28, padding: "0 10px", borderRadius: 8,
        border: `1px solid ${running ? GOLD : EDGE}`, boxShadow: running ? `0 0 12px ${GOLD}44` : undefined, background: running ? "rgba(255,207,106,0.10)" : "transparent", color: running ? GOLD : INK, font: `700 12px ${SANS}`, whiteSpace: "nowrap" }}>
      <Clapperboard size={14} />
      {running ? <span>Session · {spanWords(running.at, null)}</span> : <span>{busy ? "Starting…" : "Start session"}</span>}
      {running && error ? <span style={{ width: 6, height: 6, borderRadius: 3, background: "#ff7a7a" }} /> : null}    </button>
  );
}
