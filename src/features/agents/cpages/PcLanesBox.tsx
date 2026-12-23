"use client";
/** 🖥 C117 wave 6: the C-Panel's All-PC Lanes box: what runs on this PC, with Stop, Pause and Wake (rules in `pcLanes.ts`). */
import * as React from "react";
import { Button, Input, VirtualList } from "@/core/ui";
import { mbWords } from "../running/running";
import { controlLane, kindName, readLanes, stopIdle, whyNot, type LaneAction, type LaneRead, type PcLane, type Said } from "./pcLanes";

const EVERY_MS = 15_000, SURE_MS = 4_000;
const KEYS: { action: LaneAction; label: string }[] = [{ action: "pause", label: "Pause" }, { action: "wake", label: "Wake" }, { action: "stop", label: "Stop" }];
/* The key stays in this tab's memory: never in storage, gone on reload. */
let sessionKey = "";

const Badge = ({ tone, children, ...rest }: { tone: string; children: React.ReactNode } & React.HTMLAttributes<HTMLSpanElement>) =>
  <span {...rest} className="shrink-0 rounded-full px-1.5" style={{ fontSize: 10, fontWeight: 700, color: tone, border: `1px solid ${tone}55`, background: `${tone}18` }}>{children}</span>;

export function PcLanesBox() {
  const [read, setRead] = React.useState<LaneRead | null>(null);
  const [key, setKey] = React.useState(sessionKey);
  const [typed, setTyped] = React.useState("");
  const [asking, setAsking] = React.useState(false);
  const [busy, setBusy] = React.useState("");
  const [sure, setSure] = React.useState("");
  const [said, setSaid] = React.useState<Said | null>(null);
  const turn = React.useRef(0), reading = React.useRef(0);

  const look = React.useCallback(async () => {
    const mine = ++turn.current;
    reading.current = mine;
    const r = await readLanes(key);
    if (reading.current === mine) reading.current = 0;
    if (turn.current === mine) setRead(r);
  }, [key]);
  React.useEffect(() => {
    void look();
    /* A slow look is not asked again on top of itself: the Helper takes one PC request at a time. */
    const next = () => { if (!document.hidden && !reading.current) void look(); };
    const t = window.setInterval(next, EVERY_MS);
    document.addEventListener("visibilitychange", next);
    return () => { turn.current++; window.clearInterval(t); document.removeEventListener("visibilitychange", next); };
  }, [look]);
  /* Stop asks once more, on the same key; left alone, it forgets. */
  React.useEffect(() => { if (!sure) return; const t = window.setTimeout(() => setSure(""), SURE_MS); return () => window.clearTimeout(t); }, [sure]);

  const press = async (id: string, confirm: boolean, act: () => Promise<Said>) => {
    if (busy) return;
    if (confirm && sure !== id) { setSure(id); return; }
    setSure(""); setBusy(id); setSaid(null);
    try { setSaid(await act()); await look(); } finally { setBusy(""); }
  };
  const takeKey = (k: string) => { sessionKey = k; setKey(k); setTyped(""); setAsking(false); };

  if (!read) return <p className="text-small text-fg-muted">Looking at this PC…</p>;
  const { lanes } = read, door = read.door === "off" ? null : read.door;
  const idle = lanes.filter((l) => l.idle), mb = lanes.reduce((a, l) => a + l.mb, 0);
  const row = (l: PcLane) => {
    const tone = l.status === "idle" ? "#ffc46b" : l.status === "paused" ? "#94a3b8" : "#34e3a2";
    return (
      <div data-pc-lane={l.pid} data-pc-kind={l.kind} className="flex flex-wrap items-center gap-1 py-1" style={{ borderBottom: "1px solid rgba(255,255,255,.07)" }}>
        <span className="min-w-0 flex-1 truncate font-semibold" style={{ flexBasis: 110, fontSize: 11.5 }} title={`${l.name} · program ${l.pid}`}>{l.name}{l.port ? ` :${l.port}` : ""}</span>
        <Badge tone="#93c5fd">{kindName(l.kind)}</Badge>
        <Badge tone={tone} data-pc-status={l.status}>{l.status === "idle" ? `idle ${l.idleMin} min` : l.status}</Badge>
        <Badge tone="#cbd5e1" data-pc-mem="">{mbWords(l.mb)}</Badge>
        {l.coord ? <Badge tone="#ffd447" data-pc-coord="" title="A coordinator: it cannot be stopped from here">👑 protected</Badge> : l.blocked ? <Badge tone="#ffd447" data-pc-blocked="" title="The Helper or a coordinator runs under it">🔒 protected</Badge> : null}
        {door && !l.coord && !l.blocked ? <span className="ml-auto flex gap-1">
          {KEYS.filter((k) => k.action === "stop" || (k.action === "wake") === (l.status === "paused")).map((k) => {
            const id = `${k.action}:${l.pid}:${l.startMs ?? ""}`, no = whyNot(l, k.action, door);
            return <Button key={k.action} size="xs" variant="outline" data-pc-act={k.action} disabled={!!no || !!busy} aria-label={`${k.label} ${l.name}`} title={no ?? `${k.label} this and everything under it`}
              onClick={() => void press(id, k.action === "stop", () => controlLane(l, k.action, door, key))}>{busy === id ? "…" : sure === id ? "Sure?" : k.label}</Button>;
          })}
        </span> : null}
      </div>
    );
  };
  return (
    <div data-pc-lanes={read.door} className="flex min-h-0 flex-col gap-1.5">
      {door ? <div className="flex flex-wrap items-center gap-1.5 tabular-nums" style={{ fontSize: 11 }}>
        <span data-pc-total="" className="flex-1">{lanes.length} {lanes.length === 1 ? "lane" : "lanes"} · {mbWords(mb)}</span>
        <Button size="xs" variant="outline" data-pc-stop-idle="" disabled={!idle.length || !!busy} title="Stops lanes with nothing left to do. Coordinators and working lanes stay."
          onClick={() => void press("idle", true, () => stopIdle(lanes, door, key))}>{busy === "idle" ? "…" : sure === "idle" ? `Stop ${idle.length}, sure?` : `Stop idle (${idle.length})`}</Button>
      </div> : null}
      {said ? <p role="status" data-pc-said={said.ok ? "ok" : "bad"} className="[overflow-wrap:anywhere]" style={{ fontSize: 11, color: said.ok ? "#34e3a2" : "#ff8f8f" }}>{said.words}</p> : null}
      {lanes.length ? <VirtualList className="h-auto max-h-[36vh]" items={lanes} estimateSize={34} getKey={(l) => `${l.pid}:${l.startMs ?? ""}`} renderItem={row} />
        : door ? <p className="text-small text-fg-muted">Nothing is running.</p> : null}
      {read.note ? <p data-pc-note="" className="text-small text-fg-muted [overflow-wrap:anywhere]">{read.note}</p> : null}
      {read.door === "full" || key ? <Button size="xs" variant="ghost" className="self-start" data-pc-forget="" onClick={() => takeKey("")}>Forget key</Button>
        : door && (asking ? <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) takeKey(typed.trim()); }}>
          <Input type="password" autoComplete="off" aria-label="Coordinator key" placeholder="Coordinator key (kept until reload)" value={typed} onChange={(e) => setTyped(e.target.value)} className="min-w-0 flex-1" />
          <Button size="xs" type="submit" disabled={!typed.trim()}>Use</Button>
        </form> : <Button size="xs" variant="ghost" className="self-start" data-pc-key="" onClick={() => setAsking(true)}>Add coordinator key</Button>)}
    </div>
  );
}
