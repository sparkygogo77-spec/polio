"use client";
import { guidance } from "./choices";
/**
 * 🧭 COORDFLOW (J, 8 Dec 2026: "I want another button that lets me put in model chips for where to send and queue the
 * prompts or briefs for, allowing an immmediate start with the model"): the queue line's model chips. ＋ Model puts a
 * chip in (one per model); each chip shows how many chats wait on it (briefs packed two to a chat, chips.ts) and ▶
 * starts its next one at once on that model; × takes the chip out. The chips are kept in this browser.
 */
import * as React from "react";
import { ModelIcon } from "../icons";
import { InfoTip } from "./InfoTip";
import { modelKind, type QueueChat } from "./queue";
import { CHIP_MODELS, CHIPS_KEY, chipWords, dealRuns, packRuns, readChips, type Run } from "./chips";
import { codeOf } from "./queue";
import { queueNeon } from "./Neon";
import { neonBrief, OPUS } from "./neonRoute";

const chipBox: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 3, height: 22, padding: "0 3px 0 5px", borderRadius: 7, fontSize: 11, fontWeight: 800, color: "#f6f1ff", background: "rgba(12,10,24,.85)", border: "1px solid rgba(255,216,107,.55)", whiteSpace: "nowrap", flexShrink: 0 };
const go: React.CSSProperties = { height: 16, padding: "0 6px", borderRadius: 5, fontSize: 10.5, fontWeight: 800, color: "#06210f", background: "#5dff9c", border: "none", cursor: "pointer" };

export function ModelChips({ prepared }: { prepared: readonly QueueChat[] }) {
  const [chips, setChips] = React.useState<string[]>([]);
  const [adding, setAdding] = React.useState(false);
  const [started, setStarted] = React.useState<Set<string>>(new Set());
  React.useEffect(() => { try { setChips(readChips(localStorage.getItem(CHIPS_KEY)).filter(m => m === OPUS)); } catch { /* private window */ } }, []);
  const save = (next: string[]) => { setChips(next); try { localStorage.setItem(CHIPS_KEY, JSON.stringify(next)); } catch { /* kept for this visit */ } };
  /* A run started here leaves the chip at once (its row stays prepared until the chat writes its id on it). */
  const waiting = React.useMemo(() => prepared.filter((x) => !started.has(codeOf(x))), [prepared, started]);
  const dealt = React.useMemo(() => dealRuns(packRuns(waiting), chips), [waiting, chips]);
  const [notice, setNotice] = React.useState("");
  const start = async (run: Run) => {
    const result = await queueNeon(neonBrief(run, guidance(run)));
    setNotice(result.words);
    if (result.ok) setStarted((s) => new Set([...s, ...run.map(codeOf)]));
  };
  const free = CHIP_MODELS.filter((m) => m === OPUS && !chips.includes(m));
  return (
    <span data-model-chips={chips.length} className="inline-flex shrink-0 items-center gap-1.5">
      {notice && <span role="status" style={{ fontSize: 11 }}>{notice}</span>}
      {chips.map((m) => {
        const runs = dealt.get(m) ?? [];
        const jobs = runs.reduce((a, r) => a + r.length, 0);
        return (
          <InfoTip key={m} words={chipWords(m, runs)}>
            <span data-model-chip={m} data-chip-runs={runs.length} data-chip-jobs={jobs} aria-label={chipWords(m, runs)} style={chipBox}>
              <ModelIcon kind={modelKind(m)} size={14} />
              <span>{m.replace(/ \d.*$/, "")}</span>
              <b data-chip-count="" style={{ color: "#ffd86b" }}>{runs.length}</b>
              <button type="button" data-model-chip-start={m} disabled={!runs.length} onClick={() => runs[0] && void start(runs[0])}
                style={{ ...go, opacity: runs.length ? 1 : 0.35, cursor: runs.length ? "pointer" : "default" }}>▶</button>
              <button type="button" data-model-chip-out={m} aria-label={`Take the ${m} chip out`} onClick={() => save(chips.filter((c) => c !== m))}
                style={{ color: "#b9b0d6", fontSize: 12, padding: "0 2px", background: "transparent", border: "none", cursor: "pointer" }}>×</button>
            </span>
          </InfoTip>
        );
      })}
      {free.length ? (
        <span className="relative inline-flex">
          <InfoTip words="Put in a model chip: prepared briefs queue on it, two to a chat, and ▶ queues the next with Neon">
            <button type="button" data-model-chip-add="" aria-expanded={adding} onClick={() => setAdding((a) => !a)}
              style={{ ...chipBox, padding: "0 7px", cursor: "pointer", color: "#ffd86b" }}>＋ Model</button>
          </InfoTip>
          {adding ? (
            <span data-model-chip-menu="" className="inline-flex items-center gap-1" style={{ marginLeft: 4 }}>
              {free.map((m) => (
                <button key={m} type="button" data-model-chip-pick={m} onClick={() => { save([...chips, m]); setAdding(false); }}
                  style={{ ...chipBox, cursor: "pointer", borderColor: "rgba(255,255,255,.3)" }}><ModelIcon kind={modelKind(m)} size={13} />{m}</button>
              ))}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
