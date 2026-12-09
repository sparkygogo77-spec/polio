"use client";
/**
 * 📈 TOKENGRAPH job 2 (J, 8 Dec 2026: "let me get another format for how many tokens a chat is using … lets make it
 * extend from each chat pane"): the chat's own token line in its pane's info line, in one of six looks (round 1 of
 * TOKENGRAPH; J picks; `polio.tokenLook` keeps the pick). Every look hovers to the same words: its total, its turns and
 * its last step; a press opens the Usage page, where every chat's line is one live graph (graph/TokenGraph.tsx).
 */
import * as React from "react";
import { bumpWords, isLook, LOOK_WORDS, spentWithin, tok, turnBars, type Look, type TokenChat } from "../graph/tokenLay";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { toggleUsageOne } from "../../usage/UsageStrip";

const KEY = "polio.tokenLook";
const W = 64, H = 14;

export function readTokenLook(): Look {
  try { const v = localStorage.getItem(KEY); return isLook(v) ? v : "spark"; } catch { return "spark"; }
}
export function setTokenLook(v: Look) {
  try { localStorage.setItem(KEY, v); } catch { /* private window */ }
  window.dispatchEvent(new Event("polio-tokenlook"));
}

function useLook(): Look {
  const [look, setLook] = React.useState<Look>("spark");
  React.useEffect(() => { setLook(readTokenLook()); const on = () => setLook(readTokenLook()); window.addEventListener("polio-tokenlook", on); return () => window.removeEventListener("polio-tokenlook", on); }, []);
  return look;
}

export function TokenLine({ id, colour = "#c9b8ff", look: forced }: { id: string; colour?: string; look?: Look }) {
  useTokensLive();
  const c = useTokenStore((s) => s.byId[id] ?? null);
  const all = useTokenStore((s) => (s.read && s.read.ok ? s.read.chats.reduce((a, x) => a + x.total, 0) : 0));
  const picked = useLook();
  const look = forced ?? picked;
  if (!c || !c.steps.length) return null;
  const last = c.steps.length - 1;
  const title = `${tok(c.total)} tokens in ${c.steps.length} steps over ${c.turns.length} turn${c.turns.length === 1 ? "" : "s"} · ${LOOK_WORDS[look]}\nLast step:\n${bumpWords(c, last)}\nPress: this chat's usage, right of the panel`;
  return (
    <button type="button" data-token-line-pane={id} data-token-look={look} title={title} aria-label={`${tok(c.total)} tokens`}
      onClick={(e) => { e.stopPropagation(); toggleUsageOne(id); }}
      className="inline-flex shrink-0 items-center" style={{ gap: 4, height: 16, padding: 0, border: 0, background: "transparent", color: colour, cursor: "pointer", font: "inherit" }}>
      <Shape c={c} look={look} colour={colour} all={all} />
      {look === "ring" || look === "pulse" || look === "turns" || look === "spark" || look === "strip" ? <span data-token-line-total="">{tok(c.total)}</span> : null}
    </button>
  );
}

function Shape({ c, look, colour, all }: { c: TokenChat; look: Look; colour: string; all: number }) {
  if (look === "spark") {
    let cum = 0;
    const t0 = c.steps[0]!.at, t1 = Math.max(t0 + 1, c.steps.at(-1)!.at);
    const pts = c.steps.map((s) => { cum += s.tokens; return `${(((s.at - t0) / (t1 - t0)) * W).toFixed(1)},${(H - (cum / Math.max(1, c.total)) * (H - 1)).toFixed(1)}`; });
    return <svg width={W} height={H} aria-hidden><polyline points={`0,${H} ${pts.join(" ")}`} fill="none" stroke={colour} strokeWidth={1.4} strokeLinejoin="round" /></svg>;
  }
  if (look === "turns") {
    const bars = turnBars(c).slice(-12), top = Math.max(1, ...bars.map((b) => b.tokens)), bw = Math.max(2, Math.floor(W / Math.max(bars.length, 1)) - 1);
    return <svg width={W} height={H} aria-hidden>{bars.map((b, k) => { const h = Math.max(1.5, (b.tokens / top) * H); return <rect key={b.n} x={k * (bw + 1)} y={H - h} width={bw} height={h} rx={0.8} fill={colour} opacity={b.by === "J" ? 1 : 0.55} />; })}</svg>;
  }
  if (look === "ring") {
    const share = all > 0 ? Math.min(1, c.total / all) : 0, r = 6, L = 2 * Math.PI * r;
    return <svg width={H} height={H} aria-hidden viewBox="0 0 14 14"><circle cx={7} cy={7} r={r} fill="none" stroke={colour} strokeOpacity={0.22} strokeWidth={2} /><circle cx={7} cy={7} r={r} fill="none" stroke={colour} strokeWidth={2} strokeDasharray={`${share * L} ${L}`} transform="rotate(-90 7 7)" strokeLinecap="round" /></svg>;
  }
  if (look === "strip") {
    let x = 0;
    const tot = Math.max(1, c.total);
    return <svg width={W} height={8} aria-hidden>{c.turns.map((t, k) => { const w = Math.max(1, (t.tokens / tot) * W); const r = <rect key={t.n} x={x} y={0} width={Math.max(0.5, w - 1)} height={8} rx={1.5} fill={colour} opacity={k % 2 ? 0.55 : 1} />; x += w; return r; })}</svg>;
  }
  if (look === "pulse") {
    const s = c.steps.slice(-24), top = Math.max(1, ...s.map((x) => x.tokens));
    return <svg width={W} height={H} aria-hidden>{s.map((x, k) => { const h = Math.max(2, (x.tokens / top) * H); return <rect key={k} x={k * (W / 24)} y={H - h} width={Math.max(1, W / 24 - 1)} height={h} fill={x.kind === "think" ? "#fff" : colour} opacity={x.kind === "think" ? 0.95 : 0.6} />; })}</svg>;
  }
  /* rate */
  const recent = spentWithin(c, Date.now());
  return <span data-token-rate="" style={{ display: "inline-flex", gap: 4 }}><span>{tok(c.total)}</span><span style={{ opacity: 0.75 }}>{recent ? `+${tok(recent)}/10m` : "idle"}</span></span>;
}
