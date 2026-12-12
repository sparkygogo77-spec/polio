"use client";
/**
 * 💬 COORDCHAT (J, 11 Dec 2026: "I should be able torate responses with keys of the coordinator to guide further
 * replies"): 1 to 10 under each of the coordinator's replies, the same pips as on a round (⭐ RATE10). Open under the
 * newest; an older one is a star until pressed. Alt+1 to Alt+9 (Alt+0 is 10) rates the one open, even from the line.
 * A rating goes to the coordinator at once as a note it reads on its next turn; J may add why.
 */
import * as React from "react";
import { create } from "zustand";
import { HELPER_ORIGIN } from "../context";
import { RateTen } from "@/features/verdict/RateTen";
import { scoreColour } from "@/features/verdict/verdictRules";
import { altScore, rateWords } from "./coordLive";
import { post } from "../panel/MessageVoid";

const KEY = "polio.replyRates.v1", KEEP = 200;
type Rates = Record<string, number>;
const useRates = create<{ rates: Rates; loaded: boolean; /** The older reply J opened to rate. */ open: string | null }>(() => ({ rates: {}, loaded: false, open: null }));
function load() {
  if (useRates.getState().loaded) return;
  let rates: Rates = {};
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown; if (v && typeof v === "object" && !Array.isArray(v)) rates = v as Rates; } catch { /* none kept */ }
  useRates.setState({ rates, loaded: true });
}
function keep(at: string, n: number) {
  const rates = Object.fromEntries(Object.entries({ ...useRates.getState().rates, [at]: n }).slice(-KEEP));
  useRates.setState({ rates });
  try { localStorage.setItem(KEY, JSON.stringify(rates)); } catch { /* this visit only */ }
}

export function RateReply({ at, text, to, newest, live }: { at: string; text: string; to: string; newest: boolean; /** Whether the chat is on screen: the keys work only then. */ live: boolean }) {
  React.useEffect(() => load(), []);
  const score = useRates((s) => s.rates[at]);
  const opened = useRates((s) => s.open);
  const [why, setWhy] = React.useState("");
  const [asking, setAsking] = React.useState(false);
  const [says, setSays] = React.useState("");
  const on = opened === at || (newest && !opened);
  const send = async (n: number, words = "") => {
    const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "note", target: to, text: rateWords(n, at, text, words) }, true);
    setSays(r.ok ? (words ? "Saved with your words." : "") : r.says);
    return r.ok;
  };
  const rate = (n: number) => { keep(at, n); setAsking(true); void send(n); };
  const now = React.useRef(rate); now.current = rate;
  React.useEffect(() => {
    if (!on || !live) return;
    const key = (e: KeyboardEvent) => { const n = altScore(e); if (!n) return; e.preventDefault(); e.stopPropagation(); now.current(n); };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [on, live]);
  if (!on) return (
    <li data-reply-rate={at} data-reply-score={score ?? ""} style={{ listStyle: "none", height: 14, marginTop: -6 }}>
      <button type="button" title="Rate this reply" aria-label="Rate this reply" onClick={() => useRates.setState({ open: at })}
        style={{ padding: 0, border: 0, background: "transparent", fontSize: 10.5, lineHeight: "14px", color: score ? scoreColour(score) : "#6d6779", cursor: "pointer" }}>{score ? `${score}/10` : "☆"}</button>
    </li>
  );
  return (
    <li data-reply-rate={at} data-reply-rate-open="" data-reply-score={score ?? ""} title="Alt+1 to Alt+9 rate it from the keyboard, Alt+0 is 10" style={{ listStyle: "none", marginTop: -4, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, fontSize: 11 }}>
      <RateTen score={score} onRate={rate} size="tiny" label="this reply" />
      {asking && score ? (
        <form style={{ flex: "1 1 130px", minWidth: 0 }} onSubmit={(e) => { e.preventDefault(); if (why.trim()) void send(score, why).then((ok) => { if (ok) { setAsking(false); setWhy(""); } }); }}>
          <input data-reply-why="" aria-label="Why this rating" placeholder="why? (Enter)" value={why} onChange={(e) => setWhy(e.target.value)} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}
            style={{ width: "100%", height: 20, padding: "0 6px", borderRadius: 5, border: "1px solid #ffffff2e", background: "#000", color: "#fff", fontSize: 11 }} />
        </form>
      ) : null}
      {says ? <span role="status" data-reply-says="" style={{ color: "#a09ba8" }}>{says}</span> : null}
    </li>
  );
}
