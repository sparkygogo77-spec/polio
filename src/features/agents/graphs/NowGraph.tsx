"use client";
/**
 * 📈 USAGEVIEW (J, 29 Nov 2026): the "now" graph on the usage page. Every chat under a coordinator is a bar on one shared
 * token scale, in its own colour; each coordinator is a stack, oldest left, newest right (the live coordinators'), and
 * inside a stack the bars stand front to back smallest to largest, so the big ones rise behind. A chat with a program
 * on this PC glows and carries its "Running on this PC" line under the stack. Each bar wears its kit icons; the kit
 * strip under the graph lights the chats that use a kit on hover and names them. Numbers: now.ts.
 */
import * as React from "react";
import { KitIcon } from "../skilltree/KitIcon";
import { kitById } from "../skilltree/kits";
import { barsUsing, kitsOnGraph, runLine, type NowStack } from "./now";
import { short } from "./model";

const INK = "#ece6ff", MUTED = "#a99fc4", LINE = "rgba(190,170,255,0.22)";
const H = 240, BAR_W = 26, DEPTH = 15;

export function NowGraph({ stacks }: { stacks: NowStack[] }) {
  const [kit, setKit] = React.useState<string | null>(null);
  const [tick, setTick] = React.useState(() => Date.now());
  React.useEffect(() => { const t = window.setInterval(() => setTick(Date.now()), 30_000); return () => window.clearInterval(t); }, []);
  if (!stacks.length) return <p style={{ color: MUTED, fontSize: 13 }}>No coordinator has been measured yet.</p>;
  const top = Math.max(1, ...stacks.flatMap((s) => s.bars.map((b) => b.tokens)));
  const lit = kit ? new Set(barsUsing(stacks, kit)) : null;
  const strip = kitsOnGraph(stacks);
  const names = kit ? stacks.flatMap((s) => s.bars.filter((b) => lit!.has(b.id)).map((b) => `${b.emoji} ${b.label}`)) : [];
  return (
    <div data-usage-now="" style={{ marginTop: 10 }}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 18, overflowX: "auto", padding: "8px 4px 0", borderBottom: `1px solid ${LINE}` }}>
        {stacks.map((s) => {
          const n = s.bars.length, depth = Math.min(DEPTH, 160 / Math.max(1, n));
          const w = BAR_W + depth * (n - 1) + 8;
          return (
            <section key={s.id} data-now-stack={s.label} data-live={s.live ? "on" : "off"} style={{ flex: "0 0 auto", display: "flex", flexDirection: "column", alignItems: "center", minWidth: 90 }}>
              <div style={{ position: "relative", width: w, height: H + depth * 0.6 * (n - 1) + 24 }}>
                {/* Back (largest) first, so the smaller ones stand in front of it. */}
                {[...s.bars].reverse().map((b) => {
                  const i = s.bars.indexOf(b), h = Math.max(3, Math.round((b.tokens / top) * H));
                  const on = lit ? lit.has(b.id) : null;
                  return (
                    <div key={b.id} data-now-bar={b.label} data-tokens={b.tokens} data-lit={on === null ? undefined : on ? "on" : "off"} data-running={b.run ? "on" : undefined}
                      title={`${b.emoji} ${b.label}: ${b.measured ? `${b.tokens.toLocaleString()} tokens` : "not read for tokens yet"}${b.run ? `\nRunning on this PC: ${runLine(b.run, tick)}` : ""}${b.kits.length ? `\nKits: ${b.kits.map((k) => kitById(k)?.name ?? k).join(", ")}` : ""}`}
                      style={{
                        position: "absolute", left: i * depth, bottom: i * depth * 0.6, width: BAR_W, height: h, borderRadius: "4px 4px 0 0",
                        background: `linear-gradient(90deg, ${b.colour}, ${b.colour}b0)`, border: b.run ? "1.5px solid #fff" : `1px solid ${b.colour}`,
                        boxShadow: `${b.run ? `0 0 14px ${b.colour}` : `0 0 6px ${b.colour}55`}, 4px -3px 0 ${b.colour}55`,
                        opacity: on === false ? 0.18 : b.measured ? 1 : 0.55, transition: "opacity .15s", display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 2, gap: 1, overflow: "visible",
                      }}>
                      <span style={{ position: "absolute", top: -17, fontSize: 12, lineHeight: "14px", whiteSpace: "nowrap", textShadow: "0 1px 2px #000" }}>{b.emoji || "·"}</span>
                      {b.kits.map((k) => <span key={k} data-bar-kit={k} style={{ display: "grid", placeItems: "center", background: "rgba(10,6,24,.7)", borderRadius: 4, padding: 1 }}><KitIcon id={k} size={11} /></span>)}
                    </div>
                  );
                })}
              </div>
              <div style={{ fontSize: 12, fontWeight: 800, color: INK, marginTop: 4 }}><span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 9, background: s.colour, marginRight: 5 }} />{s.emoji} {s.label}{s.live ? <span style={{ color: "#7dffb0", marginLeft: 5, fontSize: 10.5 }}>live</span> : null}</div>
              <div style={{ fontSize: 10.5, color: MUTED }}>{n} chat{n === 1 ? "" : "s"} · {short(s.tokens)} tokens</div>
              {s.bars.filter((b) => b.run).map((b) => (
                <div key={b.id} data-now-run={b.label} style={{ fontSize: 10.5, color: INK, whiteSpace: "nowrap", marginTop: 2 }}>
                  <span style={{ display: "inline-block", width: 7, height: 7, borderRadius: 7, background: b.colour, marginRight: 4 }} />{b.emoji} {b.label} <span style={{ color: MUTED }}>{runLine(b.run!, tick)}</span>
                </div>
              ))}
            </section>
          );
        })}
      </div>
      <div style={{ fontSize: 10.5, color: MUTED, marginTop: 3 }}>One scale for every bar · front to back smallest to largest · white edge: a program on this PC · faint: not read for tokens yet</div>
      <div data-now-kits="" style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }} onMouseLeave={() => setKit(null)}>
        {strip.map((k) => (
          <button key={k.id} type="button" data-now-kit={k.id} aria-pressed={kit === k.id} onMouseEnter={() => setKit(k.id)} onFocus={() => setKit(k.id)} onClick={() => setKit(kit === k.id ? null : k.id)}
            style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 8px", borderRadius: 8, border: `1px solid ${kit === k.id ? kitById(k.id)?.colour ?? INK : LINE}`, background: "rgba(14,8,30,.6)", color: INK, fontSize: 11.5, cursor: "pointer" }}>
            <KitIcon id={k.id} size={13} /> {kitById(k.id)?.name ?? k.id} <span style={{ color: MUTED }}>{k.count}</span>
          </button>
        ))}
        {kit ? <div data-now-kit-tip="" style={{ flexBasis: "100%", fontSize: 11.5, color: INK }}><b>{kitById(kit)?.name ?? kit}</b> <span style={{ color: MUTED }}>is used by</span> {names.join(", ")}</div> : null}
      </div>
    </div>
  );
}
