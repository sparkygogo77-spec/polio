"use client";

/**
 * 🏷️ NAMETAG: the naming card (J, 17 Nov 2026). It floats at the bottom right beside the work, never over it and
 * never in its way: no backdrop, no focus taken. The chat is already at work under its first name; the card is a
 * way to rename it for 30 s (a touch stops the count), then it goes and the selected name stands.
 *
 * Header: who runs the chat and its task, and the count ring. Three options, each its emoji, code word and one line
 * of what the chat works on, with green Keep (Improve ↗, Polish ↗ beside it), red Retry (3 variations · 3 brand new
 * · Edit emoji) and Clarify (tone, image, colour as chips, then a round they steer). The 4th box takes J's own name,
 * or an option dragged into it to edit. The emoji library: every emoji by name and group, recent first, and badges
 * he makes (an emoji on a ring or a tile in a colour), kept and offered again.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../context";
import { keyHeader } from "@/features/studio/loop/agent";
import {
  BADGES_KEY, BADGE_COLOURS, CLARIFY, EMOJI_GROUP_NAMES, NAMING_SECONDS, RECENT_KEY, asText, localRoll, nameToUse, readBadges, readOptions, searchEmoji, secondsLeft, withBadge, withRecent,
  type ClarifyAnswers, type MadeBadge, type NameBadge, type NameMode, type NameOption, type NamingAsk,
} from "./names";
import { closeNaming } from "./store";
import { downedNames, isDowned } from "./downNames";

const GREEN = "#2f9e44", GREEN_SOFT = "rgba(47,158,68,.16)", RED = "#e03131", RED_SOFT = "rgba(224,49,49,.16)";
const INK = "#f4f1fa", DIM = "#a9b0c0", EDGE = "rgba(255,255,255,.16)";

const readKept = <T,>(key: string, read: (v: unknown) => T): T => { try { return read(JSON.parse(localStorage.getItem(key) ?? "null")); } catch { return read(null); } };
const keep = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* kept for this page only */ } };

/** One round of options: Claude when it answers in time, else the local roll. */
async function roll(mode: NameMode, ask: NamingAsk, showing: NameOption[], from: NameOption | null, answers: ClarifyAnswers): Promise<{ options: NameOption[]; by: "claude" | "local" }> {
  try {
    const stop = new AbortController();
    const t = setTimeout(() => stop.abort(), 3_500);
    const r = await fetch("/api/agents/name", { method: "POST", headers: { "content-type": "application/json", ...keyHeader() }, body: JSON.stringify({ mode, task: ask.task, coordinator: ask.coordinator, showing, from, answers, disliked: downedNames() }), signal: stop.signal, cache: "no-store" });
    clearTimeout(t);
    const j = (await r.json().catch(() => null)) as { ok?: boolean; options?: unknown } | null;
    /* 🔤 PANELFONT: a name J thumbed down never comes back. */
    const options = j?.ok ? readOptions(j.options).filter((o) => !isDowned(o.code, downedNames())) : [];
    if (options.length) return { options, by: "claude" };
  } catch { /* the local roll */ }
  const local = localRoll(mode, ask.task, showing, Date.now(), from, answers);
  const kept = local.filter((o) => !isDowned(o.code, downedNames()));
  return { options: kept.length ? kept : local, by: "local" };
}

/** A picked name sent where it goes: the running chat's row, or the press that asked for the chat. */
async function sendName(ask: NamingAsk, o: NameOption): Promise<string | null> {
  const name = { code: o.code, emoji: o.emoji, ...(o.badge ? { badge: o.badge } : {}) };
  const [url, body] = ask.target.kind === "chat" ? [`${HELPER_ORIGIN}/lanes/name`, { id: ask.target.id, ...name }] : [`${HELPER_ORIGIN}/lanes/press`, { kind: "name", target: `press:${ask.target.at}`, ...name }];
  try {
    const stop = new AbortController();
    const t = setTimeout(() => stop.abort(), 4000);
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: stop.signal, cache: "no-store" });
    clearTimeout(t);
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    return r.ok && j?.ok ? null : `Not renamed: ${j?.error ?? `the Helper answered ${r.status}`}.`;
  } catch { return "Not renamed: the Helper on your PC did not answer."; }
}

export function Emoji({ o, size = 22 }: { o: Pick<NameOption, "emoji" | "badge">; size?: number }) {
  const b = o.badge;
  return (
    <span data-naming-emoji={o.emoji} data-naming-badge={b ? `${b.shape}:${b.colour}` : undefined} aria-hidden className="inline-flex shrink-0 items-center justify-center"
      style={{ width: size + 12, height: size + 12, fontSize: size, lineHeight: 1, borderRadius: b?.shape === "tile" ? 8 : 999, background: b?.shape === "tile" ? b.colour : "transparent", border: b?.shape === "ring" ? `3px solid ${b.colour}` : "3px solid transparent" }}>
      {o.emoji}
    </span>
  );
}

const btn = (kind: "green" | "greenSoft" | "red" | "plain", on = false): React.CSSProperties => ({
  height: 26, padding: "0 10px", borderRadius: 7, fontSize: 12, fontWeight: 700, whiteSpace: "nowrap",
  color: kind === "green" ? "#04140a" : kind === "red" ? "#fff" : INK,
  background: kind === "green" ? GREEN : kind === "greenSoft" ? GREEN_SOFT : kind === "red" ? RED : on ? "rgba(255,255,255,.18)" : "rgba(255,255,255,.07)",
  border: `1px solid ${kind === "green" || kind === "greenSoft" ? GREEN : kind === "red" ? RED : EDGE}`,
});

/** The emoji library: search, groups (recent first), and badges J makes. */
function EmojiPicker({ current, onPick, onClose }: { current: NameOption; onPick: (emoji: string, badge?: NameBadge) => void; onClose: () => void }) {
  const [q, setQ] = React.useState("");
  const [group, setGroup] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState<"library" | "make">("library");
  const [recent, setRecent] = React.useState<string[]>(() => readKept(RECENT_KEY, (v) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [])));
  const [badges, setBadges] = React.useState<MadeBadge[]>(() => readKept(BADGES_KEY, readBadges));
  const [shape, setShape] = React.useState<"ring" | "tile">("ring");
  const [colour, setColour] = React.useState<string>(BADGE_COLOURS[4] ?? "#4dabf7");
  const found = React.useMemo(() => searchEmoji(q, group, recent), [q, group, recent]);
  const pick = (e: string, badge?: NameBadge) => { const r = withRecent(recent, e); setRecent(r); keep(RECENT_KEY, r); onPick(e, badge); };
  const save = () => { const b: MadeBadge = { emoji: current.emoji, shape, colour }; const n = withBadge(badges, b); setBadges(n); keep(BADGES_KEY, n); pick(b.emoji, { shape, colour }); };
  return (
    <div data-naming-picker="" className="flex flex-col gap-1.5 rounded-lg p-2" style={{ background: "#0d0b14", border: `1px solid ${EDGE}` }} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") onClose(); }} onKeyUp={(e) => e.stopPropagation()}>
      <span className="flex items-center gap-1.5">
        <button type="button" data-naming-picker-tab="library" style={btn("plain", tab === "library")} onClick={() => setTab("library")}>Library</button>
        <button type="button" data-naming-picker-tab="make" style={btn("plain", tab === "make")} onClick={() => setTab("make")}>Make a badge</button>
        <button type="button" data-naming-picker-close="" className="ml-auto" style={btn("plain")} onClick={onClose}>Done</button>
      </span>
      {tab === "library" ? (
        <>
          <input data-naming-picker-search="" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an emoji by name: rocket, tag, fox…" aria-label="Find an emoji by name"
            style={{ height: 28, padding: "0 8px", borderRadius: 6, border: `1px solid ${EDGE}`, background: "#000", color: "#fff", fontSize: 12.5 }} />
          <span className="flex flex-wrap gap-1">
            {[null, ...EMOJI_GROUP_NAMES].map((g) => <button key={g ?? "all"} type="button" data-naming-picker-group={g ?? "all"} aria-pressed={group === g} style={{ ...btn("plain", group === g), height: 22, fontSize: 11, padding: "0 7px" }} onClick={() => setGroup(g)}>{g ?? "All"}</button>)}
          </span>
          {badges.length ? (
            <span className="flex flex-wrap items-center gap-1" data-naming-made={badges.length}>
              <span style={{ color: DIM, fontSize: 11 }}>Your badges</span>
              {badges.map((b, i) => <button key={i} type="button" data-naming-made-badge={`${b.emoji}:${b.shape}:${b.colour}`} title="Use this badge" onClick={() => pick(b.emoji, { shape: b.shape, colour: b.colour })}><Emoji o={{ emoji: b.emoji, badge: b }} size={16} /></button>)}
            </span>
          ) : null}
          <div data-naming-picker-grid={found.length} className="grid overflow-y-auto" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(34px, 1fr))", maxHeight: 190 }}>
            {found.map((e) => <button key={e.emoji + e.name} type="button" data-naming-pick={e.emoji} title={e.name} aria-label={e.name} onClick={() => pick(e.emoji)} className="rounded hover:bg-white/10" style={{ height: 34, fontSize: 21 }}>{e.emoji}</button>)}
            {!found.length ? <span style={{ color: DIM, fontSize: 12, gridColumn: "1 / -1" }}>No emoji by that name.</span> : null}
          </div>
        </>
      ) : (
        <div data-naming-make="" className="flex flex-col gap-2">
          <span className="flex items-center gap-2">
            <Emoji o={{ emoji: current.emoji, badge: { shape, colour } }} size={26} />
            <span style={{ color: DIM, fontSize: 12 }}>{current.emoji} on a {shape} · pick its emoji in Library first</span>
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            {(["ring", "tile"] as const).map((s) => <button key={s} type="button" data-naming-make-shape={s} aria-pressed={shape === s} style={btn("plain", shape === s)} onClick={() => setShape(s)}>{s === "ring" ? "Ring" : "Tile"}</button>)}
            {BADGE_COLOURS.map((c) => <button key={c} type="button" data-naming-make-colour={c} aria-pressed={colour === c} aria-label={`Colour ${c}`} onClick={() => setColour(c)} style={{ width: 22, height: 22, borderRadius: 999, background: c, outline: colour === c ? "2px solid #fff" : "none", outlineOffset: 1 }} />)}
          </span>
          <button type="button" data-naming-make-save="" style={btn("green")} onClick={save}>Save badge and use it</button>
        </div>
      )}
    </div>
  );
}

export function NamingCard({ ask, now }: { ask: NamingAsk; now: number }) {
  /* 🧱 LAYERS: `now` is the layer's clock, which stands still while the card is covered or a round is full screen. */
  const [opened] = React.useState(() => now);
  const [touched, setTouched] = React.useState<number | null>(null);
  const [options, setOptions] = React.useState<NameOption[]>(() => (ask.options.length ? ask.options : localRoll("start", ask.task, [], ask.at)));
  const [selected, setSelected] = React.useState(0);
  const [fourth, setFourth] = React.useState("");
  const [retry, setRetry] = React.useState<number | null>(null);
  const [clarify, setClarify] = React.useState<number | null>(null);
  const [answers, setAnswers] = React.useState<ClarifyAnswers>({});
  const [picker, setPicker] = React.useState<number | null>(null);
  const [busy, setBusy] = React.useState<string>("");
  const [says, setSays] = React.useState("");
  const [over, setOver] = React.useState(false);
  const done = React.useRef(false);
  const touchedRef = React.useRef(touched);
  touchedRef.current = touched;

  /* A Builder press brings no options: the local roll shows at once, and Claude's replaces it if it comes before J touches the card. */
  React.useEffect(() => {
    if (ask.options.length) return;
    let live = true;
    void roll("start", ask, [], null, {}).then((r) => { if (live && r.by === "claude" && touchedRef.current === null) setOptions(r.options); });
    return () => { live = false; };
  }, [ask]);

  const left = secondsLeft(opened, now, touched);
  const use = React.useCallback(async (o: NameOption | null, why: "pick" | "time") => {
    if (done.current) return;
    if (!o) { setSays("Type a code word first (letters or digits)."); return; }
    done.current = true;
    /* A coordinator's chat already runs under its first option: time running out on it changes nothing. */
    const unchanged = why === "time" && ask.target.kind === "chat" && o.code === ask.options[0]?.code && o.emoji === ask.options[0]?.emoji && !o.badge;
    const err = unchanged ? null : await sendName(ask, o);
    if (err && why === "pick") { done.current = false; setSays(err); return; }
    closeNaming(ask.key);
  }, [ask]);
  React.useEffect(() => { if (left === 0 && touched === null) void use(nameToUse(options, selected, fourth), "time"); }, [left, touched, options, selected, fourth, use]);

  const touch = () => { if (touched === null) setTouched(now); };
  const run = async (mode: NameMode, i: number | null) => {
    const from = (i === null ? options[selected] : options[i]) ?? null;
    setBusy(mode); setRetry(null); setSays("");
    const r = await roll(mode, ask, options, from, answers);
    setBusy("");
    if (!r.options.length) { setSays("No new names came back: try again."); return; }
    const one = r.options[0];
    if ((mode === "improve" || mode === "polish") && i !== null) { if (one) setOptions((os) => os.map((o, k) => (k === i ? { ...one, ...(o.badge && one.emoji === o.emoji ? { badge: o.badge } : {}) } : o))); }
    else { setOptions(r.options); setSelected(0); }
    if (mode === "steer") setClarify(null);
  };
  const setEmoji = (i: number, emoji: string, badge?: NameBadge) => setOptions((os) => os.map((o, k) => (k === i ? { ...o, emoji, ...(badge ? { badge } : { badge: undefined }) } : o)));

  const ring = 2 * Math.PI * 13;
  return (
    <section data-naming-card={ask.key} data-naming-target={ask.target.kind === "chat" ? ask.target.id : `press:${ask.target.at}`} data-naming-left={left} data-naming-touched={touched !== null ? "1" : "0"}
      aria-label="Name this chat" onPointerDownCapture={touch} onFocusCapture={touch}
      className="pointer-events-auto flex flex-col gap-2 rounded-xl p-3"
      style={{ width: "min(620px, calc(100vw - 32px))", maxHeight: "min(86vh, 760px)", overflowY: "auto", background: "#121018", border: `1px solid ${EDGE}`, boxShadow: "0 10px 40px rgba(0,0,0,.6)", color: INK, fontSize: 12.5 }}>
      <header className="flex items-start gap-2.5">
        <svg data-naming-ring={left} width={32} height={32} viewBox="0 0 32 32" aria-label={touched !== null ? "Countdown stopped" : `${left} seconds to rename`} className="shrink-0">
          <circle cx={16} cy={16} r={13} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth={3} />
          <circle cx={16} cy={16} r={13} fill="none" stroke={touched !== null ? DIM : GREEN} strokeWidth={3} strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ring * (1 - left / NAMING_SECONDS)} transform="rotate(-90 16 16)" style={{ transition: "stroke-dashoffset 1s linear" }} />
          <text x={16} y={20} textAnchor="middle" fontSize={11} fontWeight={700} fill={INK}>{touched !== null ? "❚❚" : left}</text>
        </svg>
        <div className="min-w-0 flex-1">
          <div data-naming-head="" style={{ fontWeight: 800, fontSize: 13.5 }}>Name this chat{ask.coordinator ? <span style={{ color: DIM, fontWeight: 600 }}> · under {ask.coordinator}</span> : null}</div>
          <div data-naming-task="" style={{ color: DIM, overflowWrap: "anywhere" }}>{ask.task || "A new chat"}</div>
          <div style={{ color: DIM, fontSize: 11 }}>{ask.target.kind === "chat" ? `Already at work as ${ask.options[0]?.emoji ?? ""} ${ask.options[0]?.code ?? ""}. ` : "Already sent. "}{touched !== null ? "Timer stopped: pick when ready." : ask.target.kind === "chat" ? `Keeps this name in ${left} s unless you pick another.` : `Goes in ${left} s with the selected name.`}</div>
        </div>
        <button type="button" data-naming-close="" aria-label="Close the naming card" title="Close: the chat keeps the name it has" style={{ ...btn("plain"), width: 26, padding: 0 }} onClick={() => closeNaming(ask.key)}>×</button>
      </header>

      <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        {options.map((o, i) => (
          <div key={`${o.code}:${i}`} data-naming-option={i} data-naming-code={o.code} aria-selected={selected === i} draggable
            onDragStart={(e) => { e.dataTransfer.setData("text/plain", asText(o)); e.dataTransfer.setData("application/x-polio-name", String(i)); }}
            onClick={() => setSelected(i)}
            className="flex cursor-pointer flex-col gap-1.5 rounded-lg p-2"
            style={{ background: "rgba(255,255,255,.04)", border: `1.5px solid ${selected === i ? GREEN : EDGE}` }}>
            <span className="flex items-center gap-1.5">
              <button type="button" data-naming-emoji-edit={i} title="Edit the emoji" onClick={(e) => { e.stopPropagation(); setPicker(picker === i ? null : i); }}><Emoji o={o} /></button>
              <b data-naming-word="" style={{ fontSize: 15, letterSpacing: 0.3 }}>{o.code}</b>
            </span>
            <span data-naming-line="" style={{ color: DIM, minHeight: 32 }}>{o.line || " "}</span>
            <span className="flex flex-wrap gap-1">
              <button type="button" data-naming-keep={i} style={btn("green")} onClick={(e) => { e.stopPropagation(); void use(o, "pick"); }}>Keep</button>
              <button type="button" data-naming-improve={i} disabled={!!busy} style={btn("greenSoft")} onClick={(e) => { e.stopPropagation(); void run("improve", i); }}>Improve ↗</button>
              <button type="button" data-naming-polish={i} disabled={!!busy} style={btn("greenSoft")} onClick={(e) => { e.stopPropagation(); void run("polish", i); }}>Polish ↗</button>
            </span>
            <span className="flex flex-wrap gap-1">
              <button type="button" data-naming-retry={i} aria-expanded={retry === i} style={btn("red")} onClick={(e) => { e.stopPropagation(); setRetry(retry === i ? null : i); setClarify(null); }}>Retry ▾</button>
              <button type="button" data-naming-clarify={i} aria-expanded={clarify === i} style={btn("plain", clarify === i)} onClick={(e) => { e.stopPropagation(); setClarify(clarify === i ? null : i); setRetry(null); }}>Clarify ↗</button>
            </span>
            {retry === i ? (
              <span data-naming-retry-menu={i} className="flex flex-col gap-1 rounded-md p-1.5" style={{ background: RED_SOFT, border: `1px solid ${RED}` }} onClick={(e) => e.stopPropagation()}>
                <button type="button" data-naming-variations={i} disabled={!!busy} style={btn("plain")} onClick={() => void run("variations", i)}>3 variations of this</button>
                <button type="button" data-naming-fresh={i} disabled={!!busy} style={btn("plain")} onClick={() => void run("fresh", i)}>3 brand-new options</button>
                <button type="button" data-naming-edit-emoji={i} style={btn("plain")} onClick={() => { setPicker(i); setRetry(null); }}>Edit the emoji myself</button>
              </span>
            ) : null}
          </div>
        ))}
      </div>

      {clarify !== null ? (
        <div data-naming-clarify-panel={clarify} className="flex flex-col gap-1.5 rounded-lg p-2" style={{ background: "rgba(255,255,255,.04)", border: `1px solid ${EDGE}` }}>
          <span style={{ color: DIM }}>A few design questions; the next three follow your answers (a variation, a fresh one, one in your direction).</span>
          {CLARIFY.map((q) => (
            <span key={q.id} className="flex flex-wrap items-center gap-1">
              <b style={{ width: 52 }}>{q.ask}</b>
              {q.choices.map((c) => <button key={c} type="button" data-naming-answer={`${q.id}:${c}`} aria-pressed={answers[q.id] === c} style={{ ...btn(answers[q.id] === c ? "greenSoft" : "plain"), height: 22, fontSize: 11.5 }} onClick={() => setAnswers((a) => ({ ...a, [q.id]: a[q.id] === c ? undefined : c }))}>{c}</button>)}
            </span>
          ))}
          <button type="button" data-naming-steer="" disabled={!!busy} className="self-start" style={btn("green")} onClick={() => { setSelected(clarify); void run("steer", clarify); }}>Show three that fit</button>
        </div>
      ) : null}

      {picker !== null && options[picker] ? <EmojiPicker current={options[picker]} onClose={() => setPicker(null)} onPick={(e, b) => setEmoji(picker, e, b)} /> : null}

      <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void use(nameToUse(options, selected, fourth), "pick"); }}>
        <b style={{ color: DIM }}>4th</b>
        <input data-naming-fourth="" value={fourth} onChange={(e) => setFourth(e.target.value)} placeholder="Your own name and emoji, or drag an option here"
          onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); const i = Number(e.dataTransfer.getData("application/x-polio-name")); const o = Number.isInteger(i) ? options[i] : null; setFourth(o ? asText(o) : e.dataTransfer.getData("text/plain")); if (o) setSelected(i); touch(); }}
          className="min-w-0 flex-1" style={{ height: 32, padding: "0 10px", borderRadius: 7, border: `1.5px ${over ? "dashed" : "solid"} ${over ? GREEN : EDGE}`, background: "#000", color: "#fff", fontSize: 13 }} />
        <button type="submit" data-naming-use="" style={btn("green")}>Use</button>
      </form>
      {busy || says ? <span data-naming-says="" role="status" style={{ color: says ? "#ffc9c9" : DIM, fontSize: 11.5 }}>{busy ? "Finding names…" : says}</span> : null}
    </section>
  );
}
