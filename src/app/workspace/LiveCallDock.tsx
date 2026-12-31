"use client";
import * as React from "react";
import type { CallSpeaker, VoiceCall } from "../api/live-call/voice-call";

/** The call is on this PC only, so nothing is asked for elsewhere or while the tab is hidden. */
export function mayPoll(hostname: string, visibility: string) {
  return (hostname === "localhost" || hostname === "127.0.0.1") && visibility === "visible";
}

const clock = (iso: string) =>
  iso ? new Date(iso).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";

/** What can honestly be said about the call. */
export function callStatus(call: VoiceCall | null, local: boolean): string {
  if (!local) return "Calls only show in the Builder running on your PC.";
  if (!call) return "Checking for a call…";
  const from = clock(call.startedAt);
  const to = clock(call.endedAt);
  switch (call.state) {
    case "live":
      return "Call looks live: its file changed in the last two minutes and has no end time.";
    case "ended":
      return `No live call found. Last call${from ? ` started ${from},` : ""} ended ${to}. A new call's lines may only arrive after it ends.`;
    case "unclear":
      return `Can't tell if a call is live: the last one${from ? ` (started ${from})` : ""} has no end time, but nothing new has been saved lately.`;
    case "none":
      return "No live call found, and no saved calls. A call's lines may only arrive after it ends.";
    default:
      return "Can't read the call right now, so can't tell if one is live.";
  }
}

const SPEAKER_COLOUR: Record<CallSpeaker, string> = { J: "#38bdf8", Voice: "#a78bfa", unclear: "#94a3b8" };
const RECENT_LINES = 6;

export function CallLines({ call, local }: { call: VoiceCall | null; local: boolean }) {
  const [all, setAll] = React.useState(false);
  const lines = local && call ? call.lines : [];
  return (
    <>
      <div role="status" style={{ fontSize: 11.5, color: local && call?.state === "live" ? "#86efac" : "#94a3b8" }}>
        {callStatus(call, local)}
      </div>
      {lines.length > RECENT_LINES && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll((v) => !v)}
          style={{
            alignSelf: "flex-start",
            padding: "2px 8px",
            borderRadius: 6,
            border: "1px solid #334155",
            background: "transparent",
            color: "#94a3b8",
            fontSize: 11,
            cursor: "pointer",
          }}
        >
          {all ? `Show last ${RECENT_LINES} lines` : `Show all ${lines.length} lines`}
        </button>
      )}
      {(all ? lines : lines.slice(-RECENT_LINES)).map((l) => (
        <div key={l.id} title={clock(l.at)} style={{ fontSize: 12, lineHeight: 1.35, display: "flex", gap: 7, alignItems: "baseline" }}>
          <span style={{ fontSize: 10.5, fontWeight: 800, color: SPEAKER_COLOUR[l.speaker], flexShrink: 0 }}>{l.speaker}</span>
          <span style={{ color: "#e2e8f0" }}>
            {l.text}
            {l.cutOff && <span style={{ color: "#94a3b8" }}> (cut off before the end)</span>}
          </span>
        </div>
      ))}
    </>
  );
}

interface LiveCallEntry {
  id: string;
  at: string;
  speaker: "J" | "Neon" | "Opus";
  text: string;
}

interface CoordStatus {
  id: string;
  name: string;
  colour: string;
  state: string;
  statusLine: string;
}

interface RoutedTask {
  id: string;
  at: string;
  text: string;
  target: "neon" | "astra" | "opus" | "fable";
  reason: string;
  status: "queued" | "running" | "done";
}

export function LiveCallDock() {
  const [open, setOpen] = React.useState(true);
  const [entries, setEntries] = React.useState<LiveCallEntry[]>([]);
  const [call, setCall] = React.useState<VoiceCall | null>(null);
  const [local, setLocal] = React.useState(true);
  const [waitingOnJ, setWaitingOnJ] = React.useState<string[]>([]);
  const [coords, setCoords] = React.useState<CoordStatus[]>([]);
  const [tasks, setTasks] = React.useState<RoutedTask[]>([]);
  const [draft, setDraft] = React.useState("");
  const [routeTarget, setRouteTarget] = React.useState<"" | "neon" | "astra" | "opus" | "fable">("");

  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState("");
  const revision = React.useRef(0);

  React.useEffect(() => {
    let alive = true;
    let pending: AbortController | undefined;
    setLocal(mayPoll(window.location.hostname, "visible"));
    const lostCall = () => setCall({ state: "unreadable", startedAt: "", endedAt: "", lines: [] });
    const poll = () => {
      if (!mayPoll(window.location.hostname, document.visibilityState)) return;
      pending?.abort();
      pending = new AbortController();
      const signal = pending.signal;
      const version = revision.current;
      fetch("/api/live-call", { cache: "no-store", signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (!alive || signal.aborted || version !== revision.current) return;
          // Never leave an old "live" on screen once the call can't be read.
          if (!j?.ok || !Array.isArray(j.call?.lines)) lostCall();
          else setCall(j.call);
          if (!j?.ok) return;
          setEntries(Array.isArray(j.entries) ? j.entries : []);
          setWaitingOnJ(Array.isArray(j.waitingOnJ) ? j.waitingOnJ : []);
        })
        .catch(() => { if (alive && !signal.aborted) lostCall(); });

      fetch("/api/coord-router", { cache: "no-store", signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (!alive || signal.aborted || version !== revision.current || !j?.ok) return;
          setTasks(Array.isArray(j.tasks) ? j.tasks : []);
        })
        .catch(() => {});

      fetch("http://127.0.0.1:47821/lanes/groupchat", { cache: "no-store", signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (!alive || signal.aborted) return;
          if (!Array.isArray(j?.coordinators)) return setCoords([]);
          setCoords(
            j.coordinators
              .filter((c: CoordStatus) => typeof c?.id === "string" && typeof c.name === "string" &&
                typeof c.state === "string" && (c.statusLine == null || typeof c.statusLine === "string"))
              .slice(0, 5),
          );
        })
        .catch(() => { if (alive && !signal.aborted) setCoords([]); });
    };
    poll();
    const id = window.setInterval(poll, 3000);
    const onVisibility = () => { if (document.visibilityState === "visible") poll(); else pending?.abort(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisibility);
      pending?.abort();
      window.clearInterval(id);
    };
  }, []);

  const clearLog = () => {
    fetch("/api/live-call", {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "clear" }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j?.ok) throw new Error();
        revision.current++;
        setEntries([]);
        setError("");
      })
      .catch(() => setError("Could not clear the notes."));
  };

  const sendTask = () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError("");
    fetch("/api/coord-router", {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "enqueue", text, target: routeTarget || undefined }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j?.ok || !Array.isArray(j.tasks)) throw new Error();
        revision.current++;
        setTasks(j.tasks);
        setDraft((current) => current === draft ? "" : current);
      })
      .catch(() => setError("Could not confirm the task. Check the queue before retrying."))
      .finally(() => setSending(false));
  };

  const stateDot = (s: string) => (s === "work" ? "#22c55e" : s === "wait" ? "#f59e0b" : "#64748b");

  return (
    <div
      data-live-call-dock=""
      style={{
        borderTop: "1px solid #1e293b",
        background: "#0a0e17",
        color: "#e2e8f0",
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Header + Real-time Lane Status Pills */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "5px 12px",
          background: "#0d1321",
          borderBottom: open ? "1px solid #1e293b" : "none",
          flexWrap: "wrap",
        }}
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          style={{
            padding: "2px 8px",
            borderRadius: 6,
            border: "1px solid #334155",
            background: "rgba(99,102,241,0.18)",
            color: "#c7d2fe",
            fontSize: 11,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          {open ? "▾ Live Call & Lanes" : "▸ Live Call & Lanes"}
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", flex: 1, minWidth: 0 }}>
          {coords.map((c) => (
            <span
              key={c.id}
              title={c.statusLine}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "2px 7px",
                borderRadius: 999,
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.09)",
                fontSize: 11,
                maxWidth: 260,
                overflow: "hidden",
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: stateDot(c.state), flexShrink: 0 }} />
              <strong style={{ color: c.colour || "#e2e8f0", flexShrink: 0 }}>{c.name}</strong>
              <span style={{ color: "#94a3b8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {c.statusLine || c.state}
              </span>
            </span>
          ))}
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={clearLog}
            style={{
              padding: "2px 8px",
              borderRadius: 6,
              border: "1px solid #334155",
              background: "transparent",
              color: "#94a3b8",
              fontSize: 11,
              cursor: "pointer",
            }}
          >
            Clear Notes
          </button>
        )}
      </div>

      {open && (
        <div style={{ padding: "6px 12px", maxHeight: 150, overflowWrap: "anywhere", overflowY: "auto", display: "flex", flexDirection: "column", gap: 5 }}>
          {waitingOnJ.length > 0 && (
            <div
              style={{
                padding: "5px 9px",
                borderRadius: 8,
                background: "rgba(245,158,11,0.12)",
                border: "1px solid rgba(245,158,11,0.35)",
                color: "#fde68a",
                fontSize: 11.5,
                display: "flex",
                flexDirection: "column",
                gap: 2,
              }}
            >
              <strong style={{ fontSize: 11, letterSpacing: 0.3 }}>WAITING ON YOU</strong>
              {waitingOnJ.map((w, idx) => (
                <div key={idx}>• {w}</div>
              ))}
            </div>
          )}

          <CallLines call={call} local={local} />

          {entries.length > 0 && (
            <strong style={{ fontSize: 11, color: "#94a3b8", paddingTop: 2 }}>Notes, typed by hand (not from the call)</strong>
          )}
          {entries.slice(-6).map((e) => (
              <div key={e.id} style={{ fontSize: 12, lineHeight: 1.35, display: "flex", gap: 7, alignItems: "baseline" }}>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 800,
                    color: e.speaker === "J" ? "#38bdf8" : e.speaker === "Opus" ? "#fb923c" : "#a78bfa",
                    flexShrink: 0,
                  }}
                >
                  Note · {e.speaker}
                </span>
                <span style={{ color: "#e2e8f0" }}>{e.text}</span>
              </div>
          ))}
          {tasks.length > 0 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", paddingTop: 2 }}>
              {tasks.slice(-4).map((t) => (
                <span
                  key={t.id}
                  title={t.reason}
                  style={{
                    fontSize: 11,
                    padding: "2px 7px",
                    borderRadius: 6,
                    background: "rgba(99,102,241,0.12)",
                    border: "1px solid rgba(99,102,241,0.3)",
                    color: "#cbd5e1",
                  }}
                >
                  <strong style={{ color: "#a5b4fc", textTransform: "uppercase", marginRight: 4 }}>{t.target}</strong>
                  {t.text.slice(0, 56)} ({t.status})
                </span>
              ))}
            </div>
          )}

          {error && <div role="alert">{error}</div>}
          <div style={{ display: "flex", gap: 6, paddingTop: 3 }}>
            <select
              value={routeTarget}
              onChange={(e) => setRouteTarget(e.currentTarget.value as "" | "neon" | "astra" | "opus" | "fable")}
              style={{
                background: "#0f172a",
                color: "#cbd5e1",
                border: "1px solid #334155",
                borderRadius: 6,
                fontSize: 11,
                padding: "3px 6px",
              }}
            >
              <option value="">Auto-Route</option>
              <option value="neon">Neon</option>
              <option value="astra">Astra (QA)</option>
              <option value="opus">Opus</option>
              <option value="fable">Fable</option>
            </select>
            <input
              maxLength={600}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) sendTask(); }}
              placeholder="Queue parallel task into multi-coordinator router..."
              style={{
                flex: 1, minWidth: 0,
                padding: "4px 8px",
                borderRadius: 6,
                border: "1px solid #334155",
                background: "#090d16",
                color: "#f8fafc",
                fontSize: 11.5,
              }}
            />
            <button
              type="button"
              disabled={sending}
              onClick={sendTask}
              style={{
                padding: "4px 10px",
                borderRadius: 6,
                border: "1px solid #6366f1",
                background: "rgba(99,102,241,0.24)",
                color: "#e0e7ff",
                fontSize: 11.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Route
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
