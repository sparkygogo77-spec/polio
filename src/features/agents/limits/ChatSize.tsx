"use client";
/**
 * 🎚 COORDSWITCH (J, 7 Dec 2026: "the chats also require new chats too often extend their context usage, it should be
 * a setting within the builder"): one small key in the C-Panel head, "360k", that opens the chat size setting: for a
 * lane and for a coordinator, when it is warned and when it hands over, each a slider with what one call costs at that
 * size beside it (size.ts). Saved through the Helper (POST /limits/usage, which writes Pleo's agents/usage-limits.json).
 * With no Helper, or one without that door yet, the sliders show the last numbers known, read-only, and say why.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Gauge } from "lucide-react";
import { play } from "@/core/audio/engine";
import { HELPER_ORIGIN } from "../context";
import { useLive } from "../feed";
import { reachCase, useConnect } from "../panel/connect";
import { CHROME_WORDS, NO_HELPER_WORDS, OLD_HELPER_WORDS } from "./room";
import { KEYS, SIZE_DEFAULTS, SIZE_RANGE, SIZE_STEP, callCost, kTokens, readSizes, setSize, sizeBody, sizeLabel, type Sizes, type Who } from "./size";

const KEEP_KEY = "polio.chatSizes";
const SAVE_AFTER_MS = 400;
export const SIZE_URL = `${HELPER_ORIGIN}/limits/usage`;

type Can = "checking" | "yes" | "no-helper" | "no-reach" | "old-helper";

const kept = (): Sizes | null => { try { return readSizes(JSON.parse(localStorage.getItem(KEEP_KEY) ?? "null")); } catch { return null; } };
const keep = (s: Sizes) => { try { localStorage.setItem(KEEP_KEY, JSON.stringify(s)); } catch { /* private window */ } };

async function call(init?: RequestInit): Promise<Sizes | null> {
  try {
    const r = await fetch(SIZE_URL, { cache: "no-store", ...init });
    return r.ok ? readSizes(await r.json().catch(() => null)) : null;
  } catch { return null; }
}

const WHO_WORD: Record<Who, string> = { lane: "A lane", coordinator: "A coordinator" };

export function ChatSize({ tone = "#35c8ff" }: { tone?: string }) {
  const helper = useLive((s) => s.helper.state);
  const reach = reachCase(useConnect((c) => c.access));
  const [sizes, setSizes] = React.useState<Sizes>(SIZE_DEFAULTS);
  const [can, setCan] = React.useState<Can>("checking");
  const [at, setAt] = React.useState<{ x: number; y: number } | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const btn = React.useRef<HTMLButtonElement>(null);
  const card = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => { const k = kept(); if (k) setSizes(k); }, []);
  const read = React.useCallback(async () => {
    if (helper === "off") { setCan(reach === "off" ? "no-helper" : "no-reach"); return; }
    if (helper === "checking") return;
    const s = await call();
    if (!s) { setCan("old-helper"); return; }
    setCan("yes"); setSizes(s); keep(s);
  }, [helper, reach]);
  /* Read when the card opens (and once at the start), never on a timer: the numbers change only when J moves them. */
  React.useEffect(() => { void read(); }, [read, at === null]);
  React.useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  React.useEffect(() => {
    if (!at) return;
    const away = (e: PointerEvent) => { const t = e.target as Node; if (!card.current?.contains(t) && !btn.current?.contains(t)) setAt(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAt(null); };
    window.addEventListener("pointerdown", away); window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("pointerdown", away); window.removeEventListener("keydown", esc); };
  }, [at]);

  const move = (who: Who, which: "warn" | "handover", v: number) => {
    const next = setSize(sizes, who, which, v);
    setSizes(next); keep(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const r = await call({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sizeBody(next)) });
      if (r) { setSizes(r); keep(r); } else void read();
    }, SAVE_AFTER_MS);
  };

  const editable = can === "yes";
  const why = can === "no-helper" ? NO_HELPER_WORDS : can === "no-reach" ? CHROME_WORDS : can === "old-helper" ? OLD_HELPER_WORDS : null;
  const label = `How full a chat may get: ${sizeLabel(sizes, "lane")}, ${sizeLabel(sizes, "coordinator")} (warn / hand over)${why ? `. ${why}` : ""}`;
  return (
    <>
      <button ref={btn} type="button" data-chat-size={sizes.handoverTokens} data-chat-size-can={can} aria-expanded={!!at} aria-label={label} title={label}
        onClick={(e) => { e.stopPropagation(); play("select"); if (at) return setAt(null); const r = e.currentTarget.getBoundingClientRect(); setAt({ x: Math.max(8, Math.min(r.left, window.innerWidth - 300)), y: r.bottom + 4 }); }}
        className="tactile inline-flex h-6 shrink-0 items-center gap-0.5 rounded-md px-1 tabular-nums"
        style={{ background: "rgba(0,0,0,.45)", border: "1px solid rgba(255,255,255,.4)", color: "#fff", fontSize: 10.5, fontWeight: 800 }}>
        <Gauge aria-hidden style={{ width: 13, height: 13, color: tone }} />
        {kTokens(sizes.handoverTokens)}
      </button>
      {at && typeof document !== "undefined" ? createPortal(
        <div ref={card} data-chat-size-card="" role="dialog" aria-label="How full a chat may get" onClick={(e) => e.stopPropagation()}
          className="flex flex-col gap-2 rounded-lg p-2.5"
          style={{ position: "fixed", left: at.x, top: at.y, zIndex: 9999, width: 290, background: "rgba(6,12,20,.96)", border: `1px solid ${tone}`, color: "#d9f3ff", fontSize: 11.5, lineHeight: 1.3 }}>
          <b style={{ color: "#fff" }}>How full a chat may get</b>
          {(["lane", "coordinator"] as const).map((who) => (
            <div key={who} data-chat-size-who={who} className="flex flex-col gap-1">
              <span style={{ fontWeight: 700 }}>{WHO_WORD[who]}</span>
              {(["warn", "handover"] as const).map((which) => {
                const v = sizes[KEYS[who][which]];
                return (
                  <label key={which} className="flex flex-col gap-0.5">
                    <span className="flex items-center justify-between gap-2">
                      <span>{which === "warn" ? "warned at" : "hands over at"}</span>
                      <b className="tabular-nums" style={{ color: "#fff" }}>{kTokens(v)}</b>
                    </span>
                    <input type="range" data-chat-size-slider={`${who}-${which}`} min={SIZE_RANGE[who].min} max={SIZE_RANGE[who].max} step={SIZE_STEP} value={v} disabled={!editable}
                      aria-valuetext={`${kTokens(v)} tokens`} onChange={(e) => move(who, which, Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer disabled:cursor-default disabled:opacity-50" style={{ accentColor: tone }} />
                    {which === "handover" ? <span data-chat-size-cost={who} style={{ opacity: 0.75 }}>{callCost(v, sizes.baselineTokens)}</span> : null}
                  </label>
                );
              })}
            </div>
          ))}
          {why ? <span data-chat-size-why="" style={{ opacity: 0.8 }}>{why}</span> : null}
        </div>, document.body) : null}
    </>
  );
}
