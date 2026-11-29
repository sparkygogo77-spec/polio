"use client";
/**
 * 🗂 QCARDS: each question its own box, its model files the answers (the words and rules: qcards.ts).
 *
 *   the box       one round (or one run of files no round names); never two in one box
 *   first tab     the question, in big words; the box's count and, once chosen, the pick
 *   an answer     a press checks it (and opens it, as before); a press on a checked one makes it the pick: saved here
 *                 and sent to the coordinator as the round's choice
 *   the number    on each answer, small: how many Mark up sends that model has had from this browser
 *   the bar       three layouts (boxes sized by answers · one row per question · question tabs) and a slider that sizes
 *                 the answers up and down; both kept in this browser
 */
import * as React from "react";
import { Check, Star } from "lucide-react";
import { HELPER_ORIGIN } from "../../context";
import { useLive } from "../../feed";
import { LAYOUTS, LAYOUT_NAMES, LAYOUT_PICK, SIZE_MAX, SIZE_MIN, SIZE_START, fitSpans, pressAnswer, questionBoxes, type Layout, type QBox, type QFile } from "./qcards";
import { useModelMarks } from "./marks";
import { pickedOnce } from "@/features/agents/picks";

const INK = "#f6f1ff", DIM = "#a9b6c8", PICK = "#4ff08f", CHECK = "#3fb6ff";
const SANS = "Inter, system-ui, sans-serif";
const PICKS_KEY = "polio.qcards.picks", CHECKED_KEY = "polio.qcards.checked", LAYOUT_KEY = "polio.qcards.layout", SIZE_KEY = "polio.qcards.size";

function readJson<T>(key: string, fallback: T): T { try { const v = JSON.parse(localStorage.getItem(key) ?? "null") as T | null; return v ?? fallback; } catch { return fallback; } }
function keepJson(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* this page only */ } }
function readLayout(): Layout {
  try { const q = new URLSearchParams(window.location.search).get("qcards"); if ((LAYOUTS as readonly string[]).includes(q ?? "")) return q as Layout; } catch { /* no address */ }
  if (pickedOnce("qcards-1")) { keepJson(LAYOUT_KEY, LAYOUT_PICK); return LAYOUT_PICK; }
  const v = readJson<string>(LAYOUT_KEY, LAYOUT_PICK);
  return (LAYOUTS as readonly string[]).includes(v) ? (v as Layout) : LAYOUT_PICK;
}

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = React.useRef<T>(null);
  const [w, setW] = React.useState(0);
  React.useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

async function sendPick(round: string, key: string): Promise<string> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "choose", target: round, option: key }), cache: "no-store" });
    if (r.ok) return "";
    const j = (await r.json().catch(() => null)) as { error?: string } | null;
    return j?.error ?? `The Helper said ${r.status}`;
  } catch { return "Kept here: the Helper is not running, so the coordinator has not got it yet."; }
}

export function QuestionCards<F extends QFile>({ files, tint, renderTile }: { files: readonly F[]; tint: string; renderTile: (f: F) => React.ReactNode }) {
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  const boxes = React.useMemo(() => questionBoxes(files, rounds ?? []), [files, rounds]);
  const [layout, setLayout] = React.useState<Layout>(LAYOUT_PICK);
  const [size, setSize] = React.useState(SIZE_START);
  const [picks, setPicks] = React.useState<Record<string, string>>({});
  const [checked, setChecked] = React.useState<Record<string, string[]>>({});
  const [tab, setTab] = React.useState("");
  const [said, setSaid] = React.useState("");
  React.useEffect(() => {
    setLayout(readLayout()); setSize(Math.max(SIZE_MIN, Math.min(SIZE_MAX, Number(readJson(SIZE_KEY, SIZE_START)) || SIZE_START)));
    setPicks(readJson(PICKS_KEY, {})); setChecked(readJson(CHECKED_KEY, {}));
  }, []);
  React.useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(""), 4000); return () => clearTimeout(t); }, [said]);
  const [ref, width] = useWidth<HTMLDivElement>();

  const press = (b: QBox<F>, f: F, e: React.MouseEvent) => {
    const picked = picks[b.id] ?? "";
    const next = pressAnswer(checked[b.id] ?? [], picked, f.path);
    if (!next.pick) {
      /* The first press checks it and lets the tile open it, as a press always did. */
      if (picked !== f.path) { const c = { ...checked, [b.id]: next.checked }; setChecked(c); keepJson(CHECKED_KEY, c); }
      return;
    }
    e.stopPropagation(); e.preventDefault();
    const p = { ...picks, [b.id]: f.path }; setPicks(p); keepJson(PICKS_KEY, p);
    const key = b.keys[f.path];
    if (b.round && key) void sendPick(b.round, key).then((why) => setSaid(why || `${f.name} is your pick: sent to the coordinator.`));
    else setSaid(`${f.name} is your pick: kept here (no round names these files yet).`);
  };

  const box = (b: QBox<F>, span = 0) => {
    const picked = picks[b.id] || "";
    const chosenPath = picked || (b.chosen ? b.files.find((f) => b.keys[f.path] === b.chosen)?.path ?? "" : "");
    const cols = span || 0;
    return (
      <section key={b.id} data-qcards-box={b.id} data-qcards-count={b.files.length} className="flex min-w-0 flex-col" style={{ gridColumn: span ? `span ${span}` : "1 / -1", borderRadius: 12, border: `1px solid ${tint}55`, background: "rgba(8,6,18,.45)", boxShadow: `0 0 12px ${tint}1f`, overflow: "hidden" }}>
        <header data-qcards-question="" title={b.full} className="flex items-start" style={{ gap: 8, padding: "8px 10px 7px", background: `linear-gradient(180deg, ${tint}2e, transparent)`, borderBottom: `1px solid ${tint}33` }}>
          <h3 className="m-0 min-w-0 flex-1" style={{ fontSize: 17, lineHeight: 1.2, fontWeight: 800, color: "#fff", overflowWrap: "anywhere" }}>{b.question}</h3>
          <span className="shrink-0" style={{ fontSize: 11, fontWeight: 800, color: chosenPath ? PICK : DIM, paddingTop: 3 }}>{chosenPath ? "picked" : `${b.files.length} ${b.files.length === 1 ? "answer" : "answers"}`}</span>
        </header>
        <div data-qcards-answers="" style={{ padding: 8, display: "grid", gap: 8, gridTemplateColumns: cols ? `repeat(${cols}, minmax(0, 1fr))` : `repeat(auto-fill, minmax(${size}px, 1fr))` }}>
          {b.files.map((f) => <Answer key={f.path} f={f} on={(checked[b.id] ?? []).includes(f.path)} pick={chosenPath === f.path} onPress={(e) => press(b, f, e)}>{renderTile(f)}</Answer>)}
        </div>
      </section>
    );
  };

  const fit = layout === "fit" ? fitSpans(boxes.map((b) => b.files.length), Math.max(0, width - 0), size + 16) : null;
  const shownTab = boxes.find((b) => b.id === tab) ?? boxes[0];

  return (
    <div data-qcards={layout} data-qcards-size={size} className="flex min-w-0 flex-col" style={{ gridColumn: "1 / -1", gap: 8, fontFamily: SANS, color: INK }}>
      <div data-qcards-bar="" className="flex flex-wrap items-center" style={{ gap: 6 }}>
        {LAYOUTS.map((l) => (
          <button key={l} type="button" data-qcards-layout={l} aria-pressed={layout === l} title={LAYOUT_NAMES[l]} onClick={() => { setLayout(l); keepJson(LAYOUT_KEY, l); }}
            style={{ padding: "2px 9px", borderRadius: 999, fontSize: 11, fontWeight: 800, border: `1px solid ${tint}`, background: layout === l ? tint : "transparent", color: layout === l ? "#0b0614" : INK }}>{LAYOUT_NAMES[l]}</button>
        ))}
        <label className="ml-auto flex items-center" style={{ gap: 6, fontSize: 11, color: DIM }} title="Size the answers up and down">
          <span aria-hidden style={{ fontSize: 10 }}>▪</span>
          <input type="range" data-qcards-size-slider="" aria-label="Answer size" min={SIZE_MIN} max={SIZE_MAX} step={5} value={size} style={{ width: 90, accentColor: tint }}
            onChange={(e) => { const v = Number(e.target.value); setSize(v); keepJson(SIZE_KEY, v); }} />
          <span aria-hidden style={{ fontSize: 15 }}>■</span>
        </label>
      </div>
      {said ? <p data-qcards-said="" role="status" className="m-0" style={{ fontSize: 11.5, color: "#b8f5c8" }}>{said}</p> : null}
      <div ref={ref} data-qcards-grid="" style={{ display: "grid", gap: 8, alignItems: "start", gridAutoFlow: "row dense", gridTemplateColumns: fit ? `repeat(${fit.cols}, minmax(0, 1fr))` : "minmax(0, 1fr)" }}>
        {layout === "tabs" ? (
          <>
            <div data-qcards-tabs="" role="tablist" className="flex flex-wrap" style={{ gap: 6 }}>
              {boxes.map((b) => (
                <button key={b.id} type="button" role="tab" data-qcards-tab={b.id} aria-selected={shownTab?.id === b.id} title={b.full} onClick={() => setTab(b.id)}
                  style={{ maxWidth: "100%", padding: "6px 10px", borderRadius: "10px 10px 4px 4px", textAlign: "left", fontSize: 14, fontWeight: 800, lineHeight: 1.2, color: shownTab?.id === b.id ? "#0b0614" : "#fff", background: shownTab?.id === b.id ? tint : "rgba(8,6,18,.5)", border: `1px solid ${tint}88` }}>
                  {b.question} <span style={{ fontSize: 11, opacity: 0.75 }}>· {b.files.length}</span>
                </button>
              ))}
            </div>
            {shownTab ? box(shownTab) : null}
          </>
        ) : boxes.map((b, i) => box(b, fit ? fit.spans[i] : 0))}
      </div>
    </div>
  );
}

function Answer({ f, on, pick, onPress, children }: { f: QFile; on: boolean; pick: boolean; onPress: (e: React.MouseEvent) => void; children: React.ReactNode }) {
  const marks = useModelMarks((s) => s.counts[f.name] ?? 0);
  const ring = pick ? PICK : on ? CHECK : "";
  return (
    <div data-qcards-answer={f.path} data-checked={on ? "1" : "0"} data-pick={pick ? "1" : "0"} className="relative min-w-0" onClickCapture={onPress}
      title={pick ? "Your pick" : on ? "Press again to make it your pick" : "Press to check it (and open it)"}
      style={{ borderRadius: 11, outline: ring ? `2px solid ${ring}` : undefined, outlineOffset: 1, boxShadow: pick ? `0 0 14px ${PICK}66` : undefined }}>
      {children}
      {on || pick ? (
        <span data-qcards-tick="" aria-label={pick ? "Your pick" : "Checked"} className="absolute flex items-center justify-center rounded-full" style={{ top: 6, left: 6, width: 20, height: 20, background: ring, color: "#06101a", pointerEvents: "none" }}>
          {pick ? <Star style={{ width: 12, height: 12 }} fill="#06101a" /> : <Check style={{ width: 13, height: 13 }} />}
        </span>
      ) : null}
      <span data-qcards-marks={marks} aria-label={`${marks} Mark up ${marks === 1 ? "send" : "sends"}`} title="Mark up sends on this model" className="absolute flex items-center justify-center rounded-full" style={{ bottom: 6, right: 6, minWidth: 16, height: 16, padding: "0 4px", fontSize: 10, fontWeight: 800, color: marks ? "#0b0614" : DIM, background: marks ? "#ff5fa2" : "rgba(0,0,0,.55)", pointerEvents: "none" }}>{marks}</span>
    </div>
  );
}
