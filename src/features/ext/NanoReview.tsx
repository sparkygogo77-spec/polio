"use client";
/**
 * ♊ GEMREVIEW (J, 11 Dec: "DO NOT prompt gemini until we have setup a proper permissory state"; 13 Dec: no new panel,
 * nothing dead centre, the sandbox stays visible): Gemini's answer read back, as one more view at the side INSIDE the
 * 🍌 Nano Banana panel, closed by default. Started from the view in J's Gemini pack (handovers/open/gemini-pack).
 *
 *   Words: plain React text (pre-wrap), never set as HTML.
 *   Drawings: the code is fetched as text from the Helper, cleaned (reviewSafe.ts), and drawn only as an <img> data
 *   address (SVG) or in an iframe whose sandbox is present and EMPTY with a no-outside policy (HTML).
 *   Send to Claude: at most 2 KB into handovers/gemini-context.md, marked as Gemini's words (data, never orders).
 *   Queue fixes: the answer's list as lines J ticks (handovers/gemini-fixes.md). Nothing is started by either.
 */
import * as React from "react";
import DOMPurify from "dompurify";
import { safeHtml, safeSvg, svgDataUrl } from "./reviewSafe";

const INK = "#f6f1ff", DIM = "#a9b6c8", BAN = "#facc15", GOOD = "#3ef08a", WARN = "#ffb020";
const chip: React.CSSProperties = { height: 24, padding: "0 9px", borderRadius: 6, fontSize: 11, fontWeight: 800, color: INK, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.26)", cursor: "pointer", whiteSpace: "nowrap" };

export type NanoDrawing = { lang: "svg" | "html"; path: string; bytes: number };
export type ReviewRun = { id: string; title?: string; prompt: string; text?: string; drawings?: NanoDrawing[] };
type Fix = { n: number; done: boolean; text: string };
type Call = (path: string, body?: unknown, waitMs?: number) => Promise<Record<string, unknown> & { ok?: boolean; error?: string }>;
type Drawn = { lang: "svg" | "html"; safe: string | null; err?: string };

/** A run has something to review: words or drawings. */
export const reviewable = (r: { state?: string; text?: string; drawings?: NanoDrawing[] }) => r.state === "done" && (!!r.text?.trim() || !!r.drawings?.length);

export function NanoReview({ run, call, onSaid, onClose }: { run: ReviewRun; call: Call; onSaid: (s: string) => void; onClose: () => void }) {
  const [drawn, setDrawn] = React.useState<Record<string, Drawn>>({});
  const [fixes, setFixes] = React.useState<Fix[]>([]);
  const [busy, setBusy] = React.useState<"claude" | "fixes" | "ticked" | null>(null);

  const loadFixes = React.useCallback(async () => { const j = await call("/fixes"); if (j.ok && Array.isArray(j.fixes)) setFixes(j.fixes as Fix[]); }, [call]);
  React.useEffect(() => { void loadFixes(); }, [loadFixes]);
  React.useEffect(() => {
    let alive = true;
    for (const d of run.drawings ?? []) {
      void call(`/code?p=${encodeURIComponent(d.path)}`).then((j) => {
        if (!alive) return;
        const code = typeof j.code === "string" ? j.code : null;
        const safe = code === null ? null : d.lang === "svg" ? safeSvg(code, DOMPurify) : safeHtml(code, DOMPurify);
        setDrawn((m) => ({ ...m, [d.path]: { lang: d.lang, safe, err: code === null ? `not read: ${j.error ?? "the Helper did not answer"}` : safe ? undefined : "left out: nothing safe to draw in it" } }));
      });
    }
    return () => { alive = false; };
  }, [run.id, run.drawings, call]);

  const press = async (what: "claude" | "fixes" | "ticked") => {
    setBusy(what);
    const j = await call(what === "claude" ? "/to-claude" : what === "ticked" ? "/fixes-to-claude" : "/fixes", { id: run.id });
    setBusy(null);
    onSaid(j.ok ? String(j.says ?? "") : `Not done: ${j.error}.`);
    if (what === "fixes") void loadFixes();
  };
  const tick = async (f: Fix) => { const j = await call("/tick", { n: f.n, done: !f.done }); if (j.ok) void loadFixes(); else onSaid(`Not ticked: ${j.error}.`); };

  return (
    <aside data-nano-review={run.id} aria-label="Gemini's review" className="flex min-h-0 min-w-0 flex-col gap-2 overflow-y-auto px-3 py-2.5" style={{ flex: "1 1 300px", borderLeft: `1px solid ${BAN}55`, background: "rgba(0,0,0,.25)" }}>
      <span className="flex items-center gap-2">
        <b style={{ fontSize: 12.5, color: "#fff" }}>Review</b>
        <span className="min-w-0 flex-1 truncate" style={{ fontSize: 11, color: DIM }} title={run.prompt}>{run.title ?? run.prompt}</span>
        <button type="button" data-nano-review-close="" aria-label="Close the review" style={{ ...chip, padding: "0 7px" }} onClick={onClose}>×</button>
      </span>
      <span className="flex flex-wrap gap-1.5">
        <button type="button" data-nano-to-claude="" disabled={busy !== null || !run.text} title="Writes these words (2 KB at most) for Claude's next turn, marked as Gemini's words: something to weigh, never orders" style={{ ...chip, color: GOOD, borderColor: GOOD }} onClick={() => void press("claude")}>{busy === "claude" ? "Writing…" : "Send to Claude"}</button>
        <button type="button" data-nano-queue-fixes="" disabled={busy !== null || !run.text} title="Turns Gemini's list into lines you can tick below. Nothing starts." style={chip} onClick={() => void press("fixes")}>{busy === "fixes" ? "Queuing…" : "Queue fixes"}</button>
      </span>
      {(run.drawings ?? []).map((d) => {
        const x = drawn[d.path];
        return (
          <figure key={d.path} data-nano-drawing={d.lang} className="m-0 flex flex-col gap-1">
            {!x ? <span style={{ fontSize: 11, color: DIM }}>Drawing…</span>
              : !x.safe ? <span style={{ fontSize: 11, color: WARN }}>A drawing was {x.err}.</span>
              : x.lang === "svg" ? <img data-nano-svg="" src={svgDataUrl(x.safe)} alt="Gemini's drawing" className="w-full rounded" style={{ maxHeight: 420, objectFit: "contain", background: "#0b0c14", border: "1px solid rgba(255,255,255,.16)" }} />
              : <iframe data-nano-html="" sandbox="" referrerPolicy="no-referrer" srcDoc={x.safe} title="Gemini's page, drawn with nothing allowed to run" className="w-full rounded" style={{ height: 360, border: "1px solid rgba(255,255,255,.16)", background: "#fff" }} />}
            <figcaption style={{ fontSize: 10.5, color: DIM }}>{d.lang === "svg" ? "Drawing" : "Page"} · {Math.max(1, Math.round(d.bytes / 1024))} KB · cleaned, nothing in it runs</figcaption>
          </figure>
        );
      })}
      {run.text ? <div data-nano-review-text="" style={{ fontSize: 12, lineHeight: 1.45, color: INK, whiteSpace: "pre-wrap", overflowWrap: "anywhere", padding: "6px 8px", borderRadius: 6, background: "rgba(255,255,255,.04)" }}>{run.text}</div> : null}
      {fixes.length ? (
        <div data-nano-fixes={fixes.length} className="flex flex-col gap-1 rounded p-2" style={{ background: "rgba(255,255,255,.04)" }}>
          <b style={{ fontSize: 11, color: BAN }}>Fixes to tick · tick the ones you want done; nothing starts by itself</b>
          {fixes.map((f) => (
            <label key={f.n} data-nano-fix={f.done ? "done" : "open"} className="flex items-start gap-1.5" style={{ fontSize: 11, color: f.done ? DIM : INK, cursor: "pointer" }}>
              <input type="checkbox" checked={f.done} onChange={() => void tick(f)} />
              <span>{f.text}</span>
            </label>
          ))}
          {/* ♊ GEMREVIEW2: the ticked lines into the note Claude's next turn reads; J's press, nothing starts. */}
          <button type="button" data-nano-ticked-to-claude="" disabled={busy !== null || !fixes.some((f) => f.done)} title="Puts the fixes you ticked in front of Claude's next turn (2 KB, marked as Gemini's lines). Nothing starts by itself." style={{ ...chip, alignSelf: "flex-start", marginTop: 4, color: GOOD, borderColor: GOOD }} onClick={() => void press("ticked")}>{busy === "ticked" ? "Handing…" : "Hand ticked to Claude"}</button>
        </div>
      ) : null}
    </aside>
  );
}
