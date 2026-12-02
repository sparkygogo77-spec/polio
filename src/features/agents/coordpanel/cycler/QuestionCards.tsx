"use client";
/**
 * 🗂 QCARDS: each question its own box, its model files the answers (the words and rules: qcards.ts).
 *
 *   the box       one round (or one run of files no round names); never two in one box
 *   first tab     the question, in big words; the box's count and, once chosen, the pick
 *   an answer     a press checks it (and opens it, as before); 🎛 ROUNDDESK (J, 30 Nov): a right press makes it the
 *                 pick (again lets it go), kept here; Submit round sends the pick, the mix, the colours and the marks
 *   the number    on each answer, small: how many Mark up sends that model has had from this browser
 *   the bar       three layouts (boxes sized by answers · one row per question · question tabs) and a slider that sizes
 *                 the answers up and down; both kept in this browser
 */
import * as React from "react";
import { Check, Star } from "lucide-react";
import { HELPER_ORIGIN } from "../../context";
import { useLive } from "../../feed";
import { openAskBox } from "../../askStore";
import { LAYOUTS, LAYOUT_NAMES, LAYOUT_PICK, SIZE_MAX, SIZE_MIN, SIZE_START, fitSpans, pressAnswer, questionBoxes, rightPress, type Layout, type QBox, type QFile } from "./qcards";
import { setPick, submitRound, useRoundDesk } from "@/features/models/deskstore";
import { submitText } from "@/features/models/roundmix";
import { useModelMarks } from "./marks";
import { pickedOnce } from "@/features/agents/picks";
import { readTileLook, type TileLook } from "./tileLook";
import { flipFold, isOpen, openByDefault, pathwayOf, shelfOf, unitOf, type Folds } from "../files/shelf";
import { ChevronRight } from "lucide-react";

const FOLDS_KEY = "polio.shelf.folds";

/** 🧱 TILE LOOKS: how one take is drawn in its round's box (cycler/tileLook.ts); its letter in the round when it has one. */
export type TileView = { look: TileLook; size: "normal" | "big" | "small"; letter: string };

const INK = "#f6f1ff", DIM = "#a9b6c8", PICK = "#4ff08f", CHECK = "#3fb6ff";
const SANS = "Inter, system-ui, sans-serif";
const CHECKED_KEY = "polio.qcards.checked", LAYOUT_KEY = "polio.qcards.layout", SIZE_KEY = "polio.qcards.size";

function readJson<T>(key: string, fallback: T): T { try { const v = JSON.parse(localStorage.getItem(key) ?? "null") as T | null; return v ?? fallback; } catch { return fallback; } }
function keepJson(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* this page only */ } }
function readLayout(): Layout {
  try { const q = new URLSearchParams(window.location.search).get("qcards"); if ((LAYOUTS as readonly string[]).includes(q ?? "")) return q as Layout; } catch { /* no address */ }
  /* 🗂 SHELF: J's kept layout from before gives way to the folders once; what he picks after that stays. */
  if (pickedOnce("shelf-1")) { keepJson(LAYOUT_KEY, LAYOUT_PICK); return LAYOUT_PICK; }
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

/** 🎛 ROUNDDESK: `renderTile` gets the box's own files too, so a model opened from a round steps only through that round. */
export function QuestionCards<F extends QFile>({ files, tint, renderTile, project = "Models" }: { files: readonly F[]; tint: string; renderTile: (f: F, inBox: readonly F[], view: TileView) => React.ReactNode; project?: string }) {
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  const boxes = React.useMemo(() => questionBoxes(files, rounds ?? []), [files, rounds]);
  /* 🗂 SHELF: the rounds in folders, project › part › animal › rounds; what J folds is kept in this browser. */
  const shelf = React.useMemo(() => shelfOf(boxes), [boxes]);
  const defaults = React.useMemo(() => openByDefault(shelf), [shelf]);
  const [folds, setFolds] = React.useState<Folds>({});
  React.useEffect(() => { setFolds(readJson<Folds>(FOLDS_KEY, {})); }, []);
  const flip = (id: string) => setFolds((f) => { const n = flipFold(f, defaults, id); keepJson(FOLDS_KEY, n); return n; });
  const opened = (id: string) => isOpen(folds, defaults, id);
  const [layout, setLayout] = React.useState<Layout>(LAYOUT_PICK);
  const [size, setSize] = React.useState(SIZE_START);
  const picks = useRoundDesk((s) => s.picks);
  const mixes = useRoundDesk((s) => s.mix), colours = useRoundDesk((s) => s.colours), sentAt = useRoundDesk((s) => s.sent);
  const marks = useModelMarks((s) => s.counts);
  const [checked, setChecked] = React.useState<Record<string, string[]>>({});
  const [tab, setTab] = React.useState("");
  const [said, setSaid] = React.useState("");
  const [tileLook, setTileLook] = React.useState<TileLook>("now");
  /* 🧱 Stage: the take each box shows big (a press on the strip brings one up). */
  const [staged, setStaged] = React.useState<Record<string, string>>({});
  React.useEffect(() => {
    setLayout(readLayout()); setSize(Math.max(SIZE_MIN, Math.min(SIZE_MAX, Number(readJson(SIZE_KEY, SIZE_START)) || SIZE_START)));
    setChecked(readJson(CHECKED_KEY, {}));
    setTileLook(readTileLook());
  }, []);
  React.useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(""), 4000); return () => clearTimeout(t); }, [said]);
  const [ref, width] = useWidth<HTMLDivElement>();

  /* A left press checks it and lets the tile open it, as a press always did; it never picks. */
  const press = (b: QBox<F>, f: F) => {
    const c = { ...checked, [b.id]: pressAnswer(checked[b.id] ?? [], f.path) }; setChecked(c); keepJson(CHECKED_KEY, c);
  };
  /* 🎛 ROUNDDESK: the right press picks (the tile's own menu stays on Shift + right press). */
  const pickPress = (b: QBox<F>, f: F, e: React.MouseEvent) => {
    if (e.shiftKey) return;
    e.preventDefault(); e.stopPropagation();
    const next = rightPress(picks[b.id] ?? "", f.path);
    setPick(b.id, next);
    if (next) { const c = { ...checked, [b.id]: pressAnswer(checked[b.id] ?? [], f.path) }; setChecked(c); keepJson(CHECKED_KEY, c); }
    setSaid(next ? `${f.name} is your pick: Submit round sends it with your notes.` : `${f.name} is no longer your pick.`);
  };
  const submit = async (b: QBox<F>) => {
    const picked = picks[b.id] ?? "";
    const pf = b.files.find((f) => f.path === picked);
    const nameOf = (p: string) => b.files.find((f) => f.path === p)?.name ?? p;
    const key = b.round && pf ? b.keys[pf.path] ?? "" : "";
    const text = submitText({ round: b.round ?? b.id, question: b.question, pick: pf ? `${pf.name}${key ? ` (option ${key})` : ""}` : "", checked: (checked[b.id] ?? []).map(nameOf), mix: mixes[b.round ?? b.id] ?? [], colours, marks, takes: b.files.map((f) => f.name) });
    const why = await submitRound(b.round ?? b.id, key, text);
    setSaid(why || `Round sent to the coordinator${pf ? `, with ${pf.name} as your pick` : ""}.`);
  };

  /* 🧱 TILE LOOKS: the box's takes, in the container J picks (cards today; gallery, stage, orbs or rows). */
  const answers = (b: QBox<F>, chosenPath: string, cols: number) => {
    const one = (f: F, sz: TileView["size"] = "normal") => (
      <Answer key={f.path} f={f} on={(checked[b.id] ?? []).includes(f.path)} pick={chosenPath === f.path} round={tileLook === "orbs"} onPress={() => press(b, f)} onPick={(e) => pickPress(b, f, e)}>
        {renderTile(f, b.files, { look: tileLook, size: sz, letter: b.keys[f.path] ?? "" })}
      </Answer>
    );
    const grid = (min: number, gap: number) => ({ padding: 8, display: "grid", gap, gridTemplateColumns: cols ? `repeat(${cols}, minmax(0, 1fr))` : `repeat(auto-fill, minmax(${min}px, 1fr))` }) as React.CSSProperties;
    if (tileLook === "rows") return <div data-qcards-answers="" data-tile-look="rows" className="flex flex-col" style={{ padding: 8, gap: 4 }}>{b.files.map((f) => one(f))}</div>;
    if (tileLook === "stage") {
      const up = b.files.find((f) => f.path === staged[b.id]) ?? b.files.find((f) => f.path === chosenPath) ?? b.files[0];
      return (
        <div data-qcards-answers="" data-tile-look="stage" className="flex flex-col" style={{ padding: 8, gap: 6 }}>
          {up ? one(up, "big") : null}
          {b.files.length > 1 ? (
            <div data-tile-strip="" style={{ display: "grid", gap: 5, gridTemplateColumns: `repeat(auto-fill, minmax(${Math.max(48, Math.round(size * 0.42))}px, 1fr))` }}>
              {b.files.map((f) => (
                /* A press on the strip brings that take up; it opens from the big one. */
                <div key={f.path} data-tile-strip-take={f.path} data-up={f.path === up?.path ? "1" : "0"} onClickCapture={(e) => { e.stopPropagation(); e.preventDefault(); setStaged((m) => ({ ...m, [b.id]: f.path })); }}
                  style={{ opacity: f.path === up?.path ? 1 : 0.62, transition: "opacity .15s" }}>{one(f, "small")}</div>
              ))}
            </div>
          ) : null}
        </div>
      );
    }
    return <div data-qcards-answers="" data-tile-look={tileLook} style={tileLook === "gallery" ? grid(size, 4) : tileLook === "orbs" ? grid(Math.round(size * 0.8), 12) : grid(size, 8)}>{b.files.map((f) => one(f))}</div>;
  };

  const box = (b: QBox<F>, span = 0, fold?: { open: boolean; flip: () => void }) => {
    const picked = picks[b.id] || "";
    const chosenPath = picked || (b.chosen ? b.files.find((f) => b.keys[f.path] === b.chosen)?.path ?? "" : "");
    const cols = span || 0;
    const shut = fold ? !fold.open : false;
    return (
      <section key={b.id} data-qcards-box={b.id} data-qcards-count={b.files.length} data-shelf-round={fold ? (fold.open ? "open" : "folded") : undefined} className="flex min-w-0 flex-col" style={{ gridColumn: span ? `span ${span}` : "1 / -1", borderRadius: 12, border: `1px solid ${tint}55`, background: "rgba(8,6,18,.45)", boxShadow: `0 0 12px ${tint}1f`, overflow: "hidden" }}>
        <header data-qcards-question="" title={b.full} className="flex items-start" style={{ gap: 8, padding: shut ? "5px 10px" : "8px 10px 7px", background: `linear-gradient(180deg, ${tint}2e, transparent)`, borderBottom: shut ? "none" : `1px solid ${tint}33` }}>
          {fold ? (
            <button type="button" data-shelf-fold={`round:${b.id}`} aria-expanded={fold.open} aria-label={fold.open ? "Fold this round" : "Open this round"} title={fold.open ? "Fold this round" : "Open this round"} onClick={fold.flip}
              className="shrink-0" style={{ padding: 0, marginTop: shut ? 0 : 2, color: "#fff", background: "transparent", border: "none", cursor: "pointer" }}>
              <ChevronRight style={{ width: 15, height: 15, transform: fold.open ? "rotate(90deg)" : "none", transition: "transform .15s" }} />
            </button>
          ) : null}
          <h3 className="m-0 min-w-0 flex-1" onClick={fold?.flip} style={{ fontSize: shut ? 13 : 17, lineHeight: 1.2, fontWeight: 800, color: shut ? "#d9d0ee" : "#fff", overflowWrap: "anywhere", cursor: fold ? "pointer" : undefined }}>{b.question}</h3>
          <span className="shrink-0" style={{ fontSize: 11, fontWeight: 800, color: chosenPath ? PICK : DIM, paddingTop: 3 }}>{chosenPath ? "picked" : `${b.files.length} ${b.files.length === 1 ? "answer" : "answers"}`}</span>
          {b.round ? <button type="button" data-qcards-answer={b.round} title="Open this question whole: what it asks, every option with its picture, pick several, Send, Scrap all"
            onClick={() => openAskBox(b.round!)}
            style={{ flexShrink: 0, padding: "2px 9px", borderRadius: 999, fontSize: 11, fontWeight: 800, color: "#fff", background: "transparent", border: `1px solid ${tint}`, cursor: "pointer" }}>Answer ▸</button> : null}
          <button type="button" data-qcards-submit={b.round ?? b.id} data-sent={sentAt[b.round ?? b.id] ? "1" : "0"} title="Send this round to the coordinator: your pick (right press), what you checked, your mix, your colours and your Mark up notes"
            onClick={() => void submit(b)}
            style={{ flexShrink: 0, padding: "2px 9px", borderRadius: 999, fontSize: 11, fontWeight: 800, color: "#0b0614", background: picked ? PICK : tint, border: "none", cursor: "pointer" }}>{sentAt[b.round ?? b.id] ? "Submit again" : "Submit round"}</button>
        </header>
        {shut ? null : answers(b, chosenPath, cols)}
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
        {layout === "shelf" ? (
          <div data-shelf="" className="flex min-w-0 flex-col" style={{ gap: 6 }}>
            {/* Home's pathways in here: where J is, each step a press that folds the rest of the way back up. */}
            <nav data-shelf-pathway="" aria-label="Where you are" className="flex flex-wrap items-center" style={{ gap: 4, fontSize: 12, fontWeight: 800 }}>
              {pathwayOf(project, shelf, folds, defaults).map((w, i, all) => (
                <React.Fragment key={w.id}>
                  {i ? <ChevronRight aria-hidden style={{ width: 12, height: 12, color: DIM }} /> : null}
                  <button type="button" data-shelf-crumb={w.id} disabled={i === all.length - 1} onClick={() => { if (w.id === "top") { const n: Folds = { ...folds }; for (const p of shelf) n[`part:${p.id}`] = false; setFolds(n); keepJson(FOLDS_KEY, n); } else flip(all[i + 1]!.id); }}
                    style={{ padding: "1px 7px", borderRadius: 999, color: i === all.length - 1 ? "#0b0614" : INK, background: i === all.length - 1 ? tint : "rgba(255,255,255,.07)", border: `1px solid ${tint}88`, cursor: i === all.length - 1 ? "default" : "pointer" }}>{w.name}</button>
                </React.Fragment>
              ))}
            </nav>
            {shelf.map((p) => {
              const pOpen = opened(`part:${p.id}`);
              return (
                <section key={p.id} data-shelf-part={p.id} data-open={pOpen ? "1" : "0"} className="flex min-w-0 flex-col" style={{ gap: 5 }}>
                  <FolderRow id={`part:${p.id}`} name={p.name} count={p.count} unit={unitOf(p.id, p.count)} files={p.files} open={pOpen} tint={tint} big onFlip={() => flip(`part:${p.id}`)} />
                  {pOpen ? (
                    <div className="flex min-w-0 flex-col" style={{ gap: 5, paddingLeft: 12, borderLeft: `1px solid ${tint}33`, marginLeft: 7 }}>
                      {p.subjects.map((s) => {
                        const sOpen = opened(`subject:${s.id}`);
                        return (
                          <section key={s.id} data-shelf-subject={s.id} data-open={sOpen ? "1" : "0"} className="flex min-w-0 flex-col" style={{ gap: 5 }}>
                            <FolderRow id={`subject:${s.id}`} name={s.name} count={s.count} rounds={s.boxes.length} open={sOpen} tint={tint} onFlip={() => flip(`subject:${s.id}`)} />
                            {sOpen ? (
                              <div className="flex min-w-0 flex-col" style={{ gap: 6, paddingLeft: 12, borderLeft: `1px solid ${tint}33`, marginLeft: 7 }}>
                                {s.boxes.map((b) => box(b, 0, { open: opened(`round:${b.id}`), flip: () => flip(`round:${b.id}`) }))}
                              </div>
                            ) : null}
                          </section>
                        );
                      })}
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        ) : layout === "tabs" ? (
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

/** 🗂 SHELF: one folder line (a part of the project, or an animal): a press folds or opens it, and it is kept. */
function FolderRow({ id, name, count, unit, files, rounds, open, tint, big = false, onFlip }: { id: string; name: string; count: number; /** ❓ QFIX: a part counts its things ("6 creatures"), not its files. */ unit?: string; files?: number; rounds?: number; open: boolean; tint: string; big?: boolean; onFlip: () => void }) {
  return (
    <button type="button" data-shelf-fold={id} aria-expanded={open} onClick={onFlip} title={`${open ? "Fold" : "Open"} ${name}${unit && files != null ? `: ${count} ${unit}, ${files} files` : ""}`}
      className="flex min-w-0 items-center text-left" style={{ gap: 7, padding: big ? "6px 9px" : "4px 8px", borderRadius: 9, color: "#fff", background: open ? `${tint}22` : "rgba(8,6,18,.5)", border: `1px solid ${tint}${open ? "88" : "44"}`, cursor: "pointer", fontFamily: SANS }}>
      <ChevronRight aria-hidden style={{ width: 14, height: 14, flexShrink: 0, transform: open ? "rotate(90deg)" : "none", transition: "transform .15s" }} />
      <svg width={big ? 18 : 15} height={big ? 15 : 12} viewBox="0 0 24 20" aria-hidden style={{ flexShrink: 0 }}>
        <path d="M2 4.2C2 3 3 2 4.2 2h4.3c.7 0 1.3.3 1.7.9l.9 1.3h8.7C21 4.2 22 5.2 22 6.4v9.4c0 1.2-1 2.2-2.2 2.2H4.2C3 18 2 17 2 15.8z" fill={tint} />
      </svg>
      <b className="min-w-0 flex-1 truncate" style={{ fontSize: big ? 14 : 13, fontWeight: 800 }}>{name}</b>
      <span className="shrink-0" style={{ fontSize: 10.5, color: DIM }}>{rounds != null ? `${rounds} ${rounds === 1 ? "round" : "rounds"} · ` : ""}{count}{unit ? ` ${unit}` : ""}</span>
    </button>
  );
}

function Answer({ f, on, pick, round = false, onPress, onPick, children }: { f: QFile; on: boolean; pick: boolean; /** 🧱 orbs: the ring hugs a rounder shape. */ round?: boolean; onPress: () => void; onPick: (e: React.MouseEvent) => void; children: React.ReactNode }) {
  const marks = useModelMarks((s) => s.counts[f.name] ?? 0);
  const ring = pick ? PICK : on ? CHECK : "";
  return (
    <div data-qcards-answer={f.path} data-checked={on ? "1" : "0"} data-pick={pick ? "1" : "0"} className="relative min-w-0" onClickCapture={onPress} onContextMenuCapture={onPick}
      title={pick ? "Your pick (right press lets it go)" : "Press to open it · right press to make it your pick"}
      style={{ borderRadius: round ? 16 : 11, outline: ring ? `2px solid ${ring}` : undefined, outlineOffset: 1, boxShadow: pick ? `0 0 14px ${PICK}66` : undefined }}>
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
