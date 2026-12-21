"use client";
/**
 * 🛰️ MP_SYNC_HARNESS: the floating two-player sync box. It runs the real loopback (mpSyncHarness.ts) live: host and peer
 * play the scripted session on a loop over a fake network with J's latency / jitter / packet-loss / out-of-order sliders,
 * and each of the six mod channels shows a drift badge (in sync / behind / repairing) plus its bytes per second.
 * "Run 2-player stress test" plays the full session headless and settles it; "Break the peer's copy" corrupts one
 * channel to show the checksum catching and repairing it; the replication spec copies as JSON for Fabric + Unreal.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Copy, GripVertical, Pause, Play, RotateCcw, X } from "lucide-react";
import { Button } from "@/core/ui";
import {
  CHANNELS, CHANNEL_HZ, CHANNEL_LABEL, CLIENTS, MP_REPLICATION_SPEC, MpSyncHarness, runDesyncDemo, runStressTest, scriptInputs,
  type ChannelId, type NetOptions, type StressReport,
} from "./mpSyncHarness";

const TICK_MS = 50;
const SCRIPT_LEN = 160; // the scripted session loops every 8 s
const BUDGET = 16000; // bytes/sec the meter treats as "full"

const fmtBytes = (b: number) => (b >= 1000 ? `${(b / 1000).toFixed(1)} KB/s` : `${b} B/s`);

export function MpSyncPanel({ onClose }: { onClose: () => void }) {
  const [net, setNet] = React.useState<NetOptions>({ latencyMs: 80, jitterMs: 30, lossPct: 10, reorderPct: 10 });
  const harness = React.useRef<MpSyncHarness | null>(null);
  const tick = React.useRef(0);
  const make = React.useCallback((n: NetOptions) => { harness.current = new MpSyncHarness({ seed: 1, ...n }); tick.current = 0; }, []);
  if (!harness.current) make(net);
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const [running, setRunning] = React.useState(true);
  const [at, setAt] = React.useState({ x: 0, y: 0 });
  const [stress, setStress] = React.useState<StressReport | null>(null);
  const [note, setNote] = React.useState("");

  // live loop: the scripted session, 20 ticks a second, real time
  React.useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const h = harness.current!;
      for (const [who, inp] of scriptInputs(tick.current % SCRIPT_LEN)) h.input(who, inp);
      tick.current++;
      h.step(TICK_MS);
      redraw();
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [running]);

  const change = (k: keyof NetOptions, v: number) => {
    const n = { ...net, [k]: v };
    setNet(n); harness.current!.setNet(n);
  };
  const drag = (e: React.PointerEvent) => {
    const sx = e.clientX - at.x, sy = e.clientY - at.y;
    const move = (m: PointerEvent) => setAt({ x: m.clientX - sx, y: m.clientY - sy });
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const copy = async (what: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setNote(`${what} copied.`); } catch { setNote("Couldn't reach the clipboard (browser blocked it)."); }
  };
  const runStress = () => {
    const { report } = runStressTest({ seed: 7, ...net });
    setStress(report);
    setNote(report.settled
      ? `Stress test: both players matched the server ${report.settleMs} ms after play stopped. ${report.netStats.dropped} of ${report.netStats.sent} packets lost.`
      : `Stress test: still ${report.driftAfterSettle} channel copies out of sync after settling.`);
  };
  const desync = () => {
    const d = runDesyncDemo({ ...net, seed: 5, ch: "doom_boss" });
    setNote(d.recoveredMs > 0
      ? `Broke the peer's Doom boss "${d.field}": checksum caught it in ${d.detectedMs} ms, fixed in ${d.recoveredMs} ms.`
      : `Broke the peer's Doom boss "${d.field}": not repaired within 4 s.`);
    // also break the live copy so the badge visibly goes red, then green
    harness.current!.forceDesync("peer", "doom_boss"); redraw();
  };

  const h = harness.current!;
  const el = h.elapsedSec();
  const detail = h.driftDetail();
  const liveBps = Math.round(h.net.stats.bytes / el);
  const rows = stress ? stress.channels : CHANNELS.map((c) => ({ ch: c, hz: CHANNEL_HZ[c], bytesPerSec: Math.round(h.stats[c].bytes / el), ...h.stats[c], seq: h.pub[c].seq, drift: detail.filter((d) => d.ch === c).length }));
  const badge = (c: ChannelId) => {
    const ds = detail.filter((d) => d.ch === c);
    const repairing = CLIENTS.some((id) => h.client(id).ch[c].want);
    if (!ds.length) return { text: "in sync", color: "#7dff8a" };
    if (repairing || ds.some((d) => !d.sumOk && d.seqBehind === 0)) return { text: "repairing", color: "#ff6a5a" };
    return { text: `behind ${Math.max(...ds.map((d) => d.seqBehind))}`, color: "#ffd27a" };
  };
  const slider = (k: keyof NetOptions, label: string, max: number, unit: string) => (
    <label className="flex items-center gap-2 text-[11px]">
      <span className="w-24 opacity-80">{label}</span>
      <input type="range" min={0} max={max} step={1} value={net[k]} data-mp-slider={k}
        onChange={(e) => change(k, Number(e.target.value))} className="flex-1 accent-[#7dff8a]" />
      <span className="w-12 text-right tabular-nums">{net[k]}{unit}</span>
    </label>
  );

  const box = <div role="dialog" aria-label="Multiplayer sync" data-mp-sync-panel onWheel={(ev) => ev.stopPropagation()}
    onPointerDown={(ev) => ev.stopPropagation()}
    style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
    className="fixed right-4 top-20 z-[60] flex max-h-[80vh] w-80 flex-col overflow-hidden rounded-xl border border-white/10 bg-black/70 text-small text-white shadow-2xl backdrop-blur-md">
    <div className="flex cursor-grab items-center gap-1 border-b border-white/10 px-2 py-1.5" onPointerDown={drag}>
      <GripVertical className="size-3.5 opacity-60" />
      <span className="font-bold text-[#7dff8a]">🛰️ 2-player sync</span>
      <button aria-label={running ? "Pause" : "Run"} className="ml-auto rounded p-0.5 hover:bg-white/10" onClick={() => setRunning((r) => !r)}>
        {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      </button>
      <button aria-label="Restart" className="rounded p-0.5 hover:bg-white/10" onClick={() => { make(net); setStress(null); setNote(""); redraw(); }}><RotateCcw className="size-3.5" /></button>
      <button aria-label="Close" className="rounded p-0.5 hover:bg-white/10" onClick={onClose}><X className="size-3.5" /></button>
    </div>
    <div className="space-y-2 overflow-y-auto p-2">
      <div className="space-y-1">
        {slider("latencyMs", "Delay (latency)", 300, " ms")}
        {slider("jitterMs", "Wobble (jitter)", 150, " ms")}
        {slider("lossPct", "Lost packets", 40, "%")}
        {slider("reorderPct", "Out of order", 30, "%")}
      </div>

      <div>
        <div className="flex items-baseline justify-between text-[11px]">
          <span className="font-semibold">Bandwidth (both players)</span>
          <span className="opacity-70" data-mp-bandwidth={stress ? stress.totalBytesPerSec : liveBps}>{fmtBytes(stress ? stress.totalBytesPerSec : liveBps)}</span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded bg-white/10">
          <div className="h-full rounded bg-[#4ad8ff]" style={{ width: `${Math.min(100, ((stress ? stress.totalBytesPerSec : liveBps) / BUDGET) * 100)}%` }} />
        </div>
      </div>

      <div className="space-y-0.5" data-mp-channels="">
        <div className="flex text-[10px] uppercase opacity-50"><span className="flex-1">{stress ? "Stress test result" : "Live channels"}</span><span className="w-16 text-right">rate</span><span className="w-20 text-right">state</span></div>
        {rows.map((r) => {
          const b = stress ? (r.drift ? { text: "drifted", color: "#ff6a5a" } : { text: "0 drift", color: "#7dff8a" }) : badge(r.ch);
          return (
            <div key={r.ch} className="flex items-center gap-1 text-[11px]" data-mp-channel={r.ch} data-mp-drift={r.drift}>
              <span className="flex-1 truncate" title={`${r.hz} Hz · #${r.seq} · stale ${r.staleRejected} · resyncs ${r.snapshotsApplied}`}>{CHANNEL_LABEL[r.ch]}</span>
              <span className="w-16 text-right tabular-nums opacity-70">{fmtBytes(r.bytesPerSec)}</span>
              <span className="w-20 rounded px-1.5 py-0.5 text-center" style={{ background: `${b.color}33`, color: b.color }}>{b.text}</span>
            </div>
          );
        })}
        {stress && <div className="pt-1 text-[11px] opacity-70">
          settled in {stress.settleMs} ms · lost {stress.netStats.dropped}/{stress.netStats.sent} · out of order {stress.netStats.reordered} · resyncs {stress.channels.reduce((a, c) => a + c.snapshotsApplied, 0)}
        </div>}
      </div>

      <div className="grid grid-cols-2 gap-1">
        <Button size="xs" data-mp-stress="" onClick={runStress}>Run 2-Player Stress Test</Button>
        <Button size="xs" variant="ghost" data-mp-desync="" onClick={desync}>Break the peer&apos;s copy</Button>
        {stress && <Button size="xs" variant="ghost" onClick={() => setStress(null)}>Back to live</Button>}
        <Button size="xs" variant="ghost" data-mp-copy-spec="" onClick={() => copy("Replication spec", JSON.stringify(MP_REPLICATION_SPEC, null, 2))}><Copy className="size-3" />Fabric + Unreal spec</Button>
      </div>
      {note && <p role="status" className="text-[11px] opacity-70">{note}</p>}
    </div>
  </div>;
  return typeof document === "undefined" ? box : createPortal(box, document.body);
}

export default MpSyncPanel;
