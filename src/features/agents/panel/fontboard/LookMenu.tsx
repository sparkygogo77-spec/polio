"use client";
/**
 * 🔤 PANELFONT (J, 10 Dec 19:46: "this menu here should be within the right click menu and the fonts should be
 * scrollable through and updating per scroll"; 18:50: "thicker font options i want when my right click wheel begins
 * working on that text"): the right-click menu of a C-Panel part's words. It opens AT the right-click, beside the part
 * (never over it), in the right-click wheel's blue. Its first row is the font reel: the mouse wheel over it steps
 * through the faces and the part wears each one as it comes. Below: Thickness (weights, then an outline past the
 * heaviest), Size, the colour spectrum, and every one of the 500+ faces behind one press.
 */
import * as React from "react";
import { BLUE_FACE, BLUE_RIM } from "@/features/studio/radial/popupPlace";
import { getPartLook, setPartLook, usePartLookRaw, thicknessOf, thicknessLook, THICK_MAX, resetAllLooks, type PartLook } from "../partLook";
import { HELPER_ORIGIN } from "../../context";
import { searchEmoji } from "../../naming/names";
import { FONT_LIST, stackOf, familyIn, type FontKind } from "./fontList";
import { loadFamily } from "./loadFont";
import { Spectrum } from "./Spectrum";
import { PICK_GROUPS, REEL, reelIndex, reelStack, reelStep, J_PICKS } from "./picks";
import { NotesGround } from "../../coordpanel/NotesGround";
import { elementAt, partToPrompt } from "@/features/studio/interface/pick/toPrompt";

const W = 292;
/** A chat whose name was right-clicked: its icon can change here. */
export type MenuChat = { id: string; code: string };
const NAME_WORDS = (n: string) => n.replace(/^[a-z]+:/, (m) => `${m.slice(0, -1)} · `).replace(/local_[0-9a-f-]+/, "this chat");
const THICK_WORD = ["", "Hairline", "Thin", "Light", "Regular", "Medium", "Semi-bold", "Bold", "Extra bold", "Black", "Black +", "Black ++", "Black +++"];
const KINDS: { id: FontKind | "all"; label: string }[] = [{ id: "all", label: "All" }, { id: "sans", label: "Sans" }, { id: "serif", label: "Serif" }, { id: "display", label: "Display" }, { id: "hand", label: "Hand" }, { id: "mono", label: "Mono" }];

/** Where the menu goes: beside the part (right, else left, else below, else above), inside the window. */
export function placeBeside(part: { left: number; top: number; right: number; bottom: number }, pointer: { x: number; y: number }, size: { w: number; h: number }, view: { w: number; h: number }): { x: number; y: number } {
  const gap = 10, m = 6;
  const clampY = (y: number) => Math.max(m, Math.min(y, view.h - size.h - m));
  const clampX = (x: number) => Math.max(m, Math.min(x, view.w - size.w - m));
  if (part.right + gap + size.w <= view.w - m) return { x: part.right + gap, y: clampY(pointer.y - 40) };
  if (part.left - gap - size.w >= m) return { x: part.left - gap - size.w, y: clampY(pointer.y - 40) };
  if (part.bottom + gap + size.h <= view.h - m) return { x: clampX(pointer.x - size.w / 2), y: part.bottom + gap };
  if (part.top - gap - size.h >= m) return { x: clampX(pointer.x - size.w / 2), y: part.top - gap - size.h };
  return { x: clampX(pointer.x + gap), y: clampY(pointer.y - 40) };
}

function FontRow({ f, on, pick }: { f: (typeof FONT_LIST)[number]; on: boolean; pick: () => void }) {
  const me = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    const el = me.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { loadFamily(f.name); io.disconnect(); } });
    io.observe(el);
    return () => io.disconnect();
  }, [f.name]);
  return (
    <button ref={me} type="button" data-huefont-family={f.name} aria-pressed={on} onClick={pick}
      style={{ display: "block", width: "100%", textAlign: "left", padding: "3px 8px", fontSize: 15, lineHeight: "22px", fontFamily: stackOf(f), color: on ? "#04121c" : "#f6f1ff", background: on ? "#9fe3ff" : "transparent", border: 0, borderRadius: 5, cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
      {f.name}
    </button>
  );
}

export function LookMenu({ name, pointer, part, chat = null, onClose }: { name: string; pointer: { x: number; y: number }; part: DOMRect; chat?: MenuChat | null; onClose: () => void }) {
  const look = usePartLookRaw(name) ?? getPartLook(name) ?? {};
  const set = (c: PartLook) => setPartLook(name, c);
  const me = React.useRef<HTMLDivElement>(null);
  const reel = React.useRef<HTMLDivElement>(null);
  const [at, setAt] = React.useState<{ x: number; y: number } | null>(null);
  const [every, setEvery] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [kind, setKind] = React.useState<FontKind | "all">("all");
  React.useLayoutEffect(() => {
    const el = me.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setAt(placeBeside(part, pointer, { w: r.width, h: r.height }, { w: window.innerWidth, h: window.innerHeight }));
  }, [part, pointer, every]);
  /* The reel's faces load as soon as the menu opens: a scroll shows each at once. */
  React.useEffect(() => { for (const f of REEL) loadFamily(f.name); }, []);

  const font = look.font;
  const ri = reelIndex(font);
  const now = ri >= 0 ? REEL[ri]! : null;
  const step = React.useCallback((by: number) => {
    const f = reelStep(getPartLook(name)?.font, by);
    loadFamily(f.name);
    setPartLook(name, { font: reelStack(f) });
  }, [name]);
  /* Scroll over the reel: one face per notch, worn at once. Native and not passive, so the page does not scroll. */
  React.useEffect(() => {
    const el = reel.current;
    if (!el) return;
    let acc = 0;
    const wheel = (e: WheelEvent) => {
      e.preventDefault(); e.stopPropagation();
      acc += e.deltaY;
      /* A mouse notch is one face; a touchpad's small moves add up to one. */
      const notch = e.deltaMode === 1 ? 1 : 50;
      if (Math.abs(acc) < notch) return;
      const by = Math.sign(acc);
      acc = 0;
      step(by);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [step]);
  React.useEffect(() => {
    const down = (e: PointerEvent) => { if (me.current && !me.current.contains(e.target as Node)) onClose(); };
    window.addEventListener("pointerdown", down, true);
    return () => window.removeEventListener("pointerdown", down, true);
  }, [onClose]);

  const thick = thicknessOf(look);
  const worn = familyIn(font)?.name;
  const shown = React.useMemo(() => { const s = q.trim().toLowerCase(); return FONT_LIST.filter((f) => (kind === "all" || f.kind === kind) && (!s || f.name.toLowerCase().includes(s))); }, [q, kind]);
  const lab: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, fontSize: 11, color: "#cfe9f5" };
  const chip = (on: boolean): React.CSSProperties => ({ fontSize: 10.5, padding: "1px 8px", borderRadius: 99, border: `1px solid ${on ? BLUE_FACE : "rgba(255,255,255,.25)"}`, background: on ? BLUE_FACE : "transparent", color: on ? "#04121c" : "#f6f1ff", cursor: "pointer", whiteSpace: "nowrap" });
  const prev = reelStep(font, -1), next = reelStep(font, 1);
  const group = now ? PICK_GROUPS.find((g) => g.id === now.group) : null;
  const wearing: React.CSSProperties = { color: look.color ?? "#fff", fontWeight: look.weight, WebkitTextStroke: look.stroke ? `${look.stroke}px currentColor` : undefined, paintOrder: look.stroke ? "stroke fill" : undefined };

  return (
    <div ref={me} data-part-look-panel={name} data-huefont-board="" data-panelfont-menu="" role="dialog" aria-label="Look of these words" onContextMenu={(e) => e.preventDefault()}
      style={{ position: "fixed", left: at?.x ?? pointer.x, top: at?.y ?? pointer.y, visibility: at ? "visible" : "hidden", zIndex: 2147483000, width: W, maxHeight: "calc(100vh - 12px)", overflowY: "auto", borderRadius: 14, background: "linear-gradient(170deg, oklch(0.24 0.06 222), oklch(0.15 0.035 240))", border: `2px solid ${BLUE_FACE}`, boxShadow: `0 0 14px color-mix(in oklch, ${BLUE_FACE} 35%, transparent), 0 14px 30px rgba(0,0,0,.55)`, color: "#f6f1ff", display: "flex", flexDirection: "column", font: "12px system-ui, sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 10px", background: BLUE_RIM, borderBottom: `1px solid ${BLUE_FACE}` }}>
        <b style={{ fontSize: 12, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Aa Look · {NAME_WORDS(name)}</b>
        <button type="button" data-huefont-close="" aria-label="Close" onClick={onClose} style={{ fontSize: 13, color: "#e6f7ff", padding: "0 4px" }}>✕</button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 9, padding: "9px 11px 11px" }}>
        {/* 📝 NOTES4 (J, 11 Dec 08:39: "right click import interfaces as chips … right click thumbs up or down designs and
            prompt the issue"): this part into the prompt line as a chip, or with a thumb before it. */}
        <div data-notes4-to-prompt="" style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {([["", "⌖ Into the prompt"], ["up", "👍"], ["down", "👎"]] as const).map(([v, label]) => (
            <button key={v || "chip"} type="button" data-notes4-ui-chip={v || "chip"} title={v === "up" ? "Into the prompt with a thumbs up" : v === "down" ? "Into the prompt with a thumbs down: type what is wrong after it" : "This part, named, as a chip in the C-Panel's line"}
              onClick={() => { const el = elementAt(pointer.x, pointer.y); onClose(); void partToPrompt(el, v || undefined); }} style={chip(false)}>{label}</button>
          ))}
        </div>
        {/* The reel: the face before, the one worn, the face after; scroll to turn it. */}
        <div ref={reel} data-panelfont-reel={now?.name ?? ""} title="Scroll to go through the fonts" style={{ borderRadius: 10, background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.14)", padding: "4px 6px", cursor: "ns-resize", userSelect: "none" }}>
          <button type="button" data-panelfont-step="-1" onClick={() => step(-1)} style={{ display: "block", width: "100%", textAlign: "center", fontSize: 13, lineHeight: "20px", fontFamily: reelStack(prev), color: "rgba(255,255,255,.45)", whiteSpace: "nowrap", overflow: "hidden" }}>{prev.name}</button>
          <div data-panelfont-now="" style={{ textAlign: "center", fontSize: 22, lineHeight: "34px", fontFamily: now ? reelStack(now) : font, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", borderBlock: `1px solid ${BLUE_FACE}66`, ...wearing }}>{now?.name ?? (worn ?? "Its own font")}</div>
          <button type="button" data-panelfont-step="1" onClick={() => step(1)} style={{ display: "block", width: "100%", textAlign: "center", fontSize: 13, lineHeight: "20px", fontFamily: reelStack(next), color: "rgba(255,255,255,.45)", whiteSpace: "nowrap", overflow: "hidden" }}>{next.name}</button>
          <div style={{ textAlign: "center", fontSize: 10, color: "#9fd8ee" }}>{group ? `${group.label}${group.from === "new" ? " · new" : ` · from ${group.from}`}` : "scroll for J's picks and their families"} · {ri >= 0 ? ri + 1 : "–"} / {REEL.length}</div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {PICK_GROUPS.map((g) => (
            <button key={g.id} type="button" data-panelfont-group={g.id} aria-pressed={group?.id === g.id} title={`${g.label}: ${g.names.join(", ")}`} onClick={() => { const n = g.names[0]!; loadFamily(n); set({ font: reelStack({ name: n, kind: g.kind }) }); }}
              style={{ ...chip(group?.id === g.id), fontFamily: reelStack({ name: g.names[0]!, kind: g.kind }), fontSize: 11.5 }}>{(J_PICKS as readonly string[]).includes(g.names[0]!) ? "★ " : ""}{g.label}</button>
          ))}
        </div>
        <label style={lab}><span>Thickness <b data-panelfont-thick-word="" style={{ color: "#fff" }}>{THICK_WORD[thick]}</b></span>
          <input data-panelfont-thick="" data-huefont-weight="" type="range" min={1} max={THICK_MAX} step={1} value={thick} onChange={(e) => set(thicknessLook(Number(e.target.value)))} style={{ width: 130, accentColor: BLUE_FACE }} />
        </label>
        <label style={lab}>Size <span style={{ color: "#fff" }}>{look.size ?? "its own"}</span>
          <input data-part-look-size="" type="range" min={8} max={32} step={1} value={look.size ?? 13} onChange={(e) => set({ size: Number(e.target.value), scale: undefined })} style={{ width: 130, accentColor: BLUE_FACE }} />
        </label>
        <div style={lab}>Align
          <span style={{ display: "flex", gap: 4 }}>
            {(["left", "center", "right", "justify"] as const).map((a) => (
              <button key={a} type="button" data-huefont-align={a} aria-pressed={look.align === a} onClick={() => set({ align: look.align === a ? undefined : a })} style={chip(look.align === a)}>{a}</button>
            ))}
          </span>
        </div>
        <Spectrum value={/^#[0-9a-f]{6}$/i.test(look.color ?? "") ? look.color : undefined} onChange={(hex) => set({ color: hex })} />
        <input data-part-look-colour="" type="color" hidden readOnly value={/^#[0-9a-f]{6}$/i.test(look.color ?? "") ? look.color : "#e8e3f6"} />
        <button type="button" data-panelfont-every="" aria-expanded={every} onClick={() => setEvery((o) => !o)} style={{ ...chip(every), alignSelf: "flex-start" }}>{every ? "▾" : "▸"} Every font ({FONT_LIST.length})</button>
        {every ? (
          <>
            <input data-huefont-search="" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Find one of ${FONT_LIST.length} fonts`} spellCheck={false} autoFocus
              style={{ background: "#000", color: "#fff", border: "1px solid rgba(255,255,255,.3)", borderRadius: 6, fontSize: 12, padding: "4px 8px" }} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
              {KINDS.map((k) => <button key={k.id} type="button" data-huefont-kind={k.id} aria-pressed={kind === k.id} onClick={() => setKind(k.id)} style={chip(kind === k.id)}>{k.label}</button>)}
            </div>
            <div data-huefont-list="" style={{ height: 220, overflowY: "auto", borderRadius: 7, background: "rgba(0,0,0,.3)" }}>
              {shown.map((f) => <FontRow key={f.name} f={f} on={worn === f.name} pick={() => { loadFamily(f.name); set({ font: stackOf(f) }); }} />)}
              {shown.length ? null : <div style={{ padding: 8, color: "#cfc8e6" }}>No font by that name.</div>}
            </div>
          </>
        ) : null}
        {/* 📝 NOTES4: the notes' own ground is theirs to change here too. */}
        {name === "notes" ? <NotesGround accent={BLUE_FACE} /> : null}
        {chat ? <EmojiRow chat={chat} /> : null}
        <AskRow name={name} chat={chat} />
        <button type="button" data-part-look-reset="" onClick={() => setPartLook(name, null)} style={{ alignSelf: "flex-start", fontSize: 11, color: "#ffb3b3", border: "1px solid rgba(255,179,179,.5)", borderRadius: 6, padding: "1px 8px" }}>Back to its own look</button>
        <button type="button" data-panelfont-reset-all="" onClick={() => { if (window.confirm("Put every part of the C-Panel back to its own font, size and colour?")) resetAllLooks(); }} style={{ alignSelf: "flex-start", fontSize: 11, color: "#ffb3b3", border: "1px dashed rgba(255,179,179,.5)", borderRadius: 6, padding: "1px 8px" }}>Reset every font</button>
      </div>
    </div>
  );
}

/**
 * 🔤 PANELFONT round 2 (J, 11 Dec 03:59: "i cant change emojis to anything yet"): on a chat's name, its icon. Type to
 * find one; a press renames the chat with it through the Helper (the code word stays).
 */
function EmojiRow({ chat }: { chat: MenuChat }) {
  const [q, setQ] = React.useState("");
  const [said, setSaid] = React.useState("");
  const found = React.useMemo(() => searchEmoji(q, null, [], 24), [q]);
  const pick = async (emoji: string) => {
    setSaid("…");
    try {
      const r = await fetch(`${HELPER_ORIGIN}/lanes/name`, { method: "POST", headers: { "content-type": "application/json" }, cache: "no-store", body: JSON.stringify({ id: chat.id, code: chat.code, emoji }) });
      const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      setSaid(r.ok && j?.ok ? `${emoji} is its icon now` : `Not changed: ${j?.error ?? r.status}`);
    } catch { setSaid("Not changed: the Helper on your PC did not answer."); }
  };
  return (
    <div data-panelfont-emoji={chat.id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span style={{ fontSize: 11, color: "#cfe9f5" }}>Icon of {chat.code || "this chat"}</span>
      <input data-panelfont-emoji-find="" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an icon (wasp, fire, robot…)" spellCheck={false}
        style={{ background: "#000", color: "#fff", border: "1px solid rgba(255,255,255,.3)", borderRadius: 6, fontSize: 12, padding: "3px 8px" }} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
        {found.map((e) => <button key={e.emoji} type="button" data-panelfont-emoji-pick={e.emoji} title={e.name} onClick={() => void pick(e.emoji)} style={{ fontSize: 17, lineHeight: "24px", width: 26, borderRadius: 5, background: "transparent" }}>{e.emoji}</button>)}
      </div>
      {said ? <span data-panelfont-emoji-said="" style={{ fontSize: 10.5, color: "#9fd8ee" }}>{said}</span> : null}
    </div>
  );
}

/**
 * 🔤 PANELFONT round 2 (J, 11 Dec 03:59: "or request new things on right click"): one line to ask for something new
 * about what was right-clicked. It goes to the coordinators as J's words (a "say" press naming the part).
 */
function AskRow({ name, chat }: { name: string; chat: MenuChat | null }) {
  const [text, setText] = React.useState("");
  const [said, setSaid] = React.useState("");
  const send = async () => {
    const t = text.trim();
    if (!t) return;
    setSaid("…");
    try {
      const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, cache: "no-store",
        body: JSON.stringify({ kind: "say", target: (chat ? chat.id : `part:${name}`).slice(0, 120), text: `[right-click on ${name}] ${t}`.slice(0, 1900) }) });
      const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (r.ok && j?.ok) { setText(""); setSaid("Sent to your coordinator."); } else setSaid(`Not sent: ${j?.error ?? r.status}`);
    } catch { setSaid("Not sent: the Helper on your PC did not answer."); }
  };
  return (
    <div data-panelfont-ask="" style={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <span style={{ display: "flex", gap: 4 }}>
        <input data-panelfont-ask-words="" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") void send(); }} placeholder="Ask for something new here…"
          style={{ flex: 1, minWidth: 0, background: "#000", color: "#fff", border: "1px solid rgba(255,255,255,.3)", borderRadius: 6, fontSize: 12, padding: "3px 8px" }} />
        <button type="button" data-panelfont-ask-send="" disabled={!text.trim()} onClick={() => void send()} style={{ fontSize: 11, fontWeight: 800, padding: "0 9px", borderRadius: 6, color: "#04121c", background: BLUE_FACE, opacity: text.trim() ? 1 : 0.5 }}>Ask</button>
      </span>
      {said ? <span data-panelfont-ask-said="" style={{ fontSize: 10.5, color: "#9fd8ee" }}>{said}</span> : null}
    </div>
  );
}
