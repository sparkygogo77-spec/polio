"use client";
/**
 * ✏️ DRAWPAD (J, 9 Dec 2026: "i cant acess draw i need it accessable within my normal worksapce somewhere create one").
 *
 * The drawing pad: a page that opens as a tab in the Builder's workspace, beside the coordinator column (the Draw
 * button by Mark up's pencil, or /draw). Pen, eraser, line, arrow, box, circle and text; colours and sizes; Undo, Redo
 * and Clear. A drawing is kept as J draws (a draft in this browser), Save puts it in the list under the tools to open
 * again, and Send makes the same snapshot press a Mark up snapshot makes, for the coordinator or any working chat.
 */
import * as React from "react";
import { Download, Eraser, FilePlus2, Minus, MoveUpRight, Pencil, Redo2, Save, Send, Square, Circle, Trash2, Type, Undo2, X } from "lucide-react";
import { Button } from "@/core/ui/button";
import { Tooltip } from "@/core/ui/tooltip";
import { useWorkspaceOwner } from "@/core/shell/workspacePages";
import { postPress } from "@/features/markup/MarkupLayer";
import { startLive, useLive } from "@/features/agents/feed";
import {
  COLOURS, DRAFT_KEY, PAPER, SAVED_KEY, SIZES, TOOLS, add, blank, clear, emptyHistory, fontPx, keep, paint, paintOne, readSaved, redo, undo, worthKeeping,
  type History, type Mark, type Pt, type Saved, type Tool,
} from "./sketch";

const ICON: Record<Tool, React.ComponentType<{ className?: string }>> = { pen: Pencil, eraser: Eraser, line: Minus, arrow: MoveUpRight, rect: Square, ellipse: Circle, text: Type };
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); return true; } catch { return false; } } };
const newId = () => `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** The chats a drawing can go to: the coordinator, then every chat working or waiting on J. */
function useTargets(): { value: string; label: string }[] {
  const feed = useLive((s) => s.lanes.feed);
  React.useEffect(() => { startLive(); }, []);
  return React.useMemo(() => {
    const out = [{ value: "coordinator", label: "The coordinator" }];
    const seen = new Set<string>();
    for (const c of feed?.coordinators ?? []) {
      if (c.retired) continue;
      for (const x of c.chats) {
        if (x.hidden || x.kind === "coordinator" || (x.state !== "work" && x.state !== "need") || !x.code) continue;
        const value = `${x.emoji ? `${x.emoji} ` : ""}${x.code}`;
        if (seen.has(value)) continue;
        seen.add(value);
        out.push({ value, label: value });
      }
    }
    return out;
  }, [feed]);
}

export function DrawPadPage() {
  useWorkspaceOwner(undefined, "Draw");
  const wrap = React.useRef<HTMLDivElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  /* The committed marks painted once per change; a drag paints only itself over this. */
  const cache = React.useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  const [hist, setHist] = React.useState<History>(() => {
    const d = readSaved(`[${store.get(DRAFT_KEY) ?? ""}]`)[0];
    return d ? { marks: d.marks, undone: [] } : emptyHistory();
  });
  const [openId, setOpenId] = React.useState<string>(() => readSaved(`[${store.get(DRAFT_KEY) ?? ""}]`)[0]?.id ?? newId());
  const [savedAt, setSavedAt] = React.useState<number>(hist.marks.length);
  const [tool, setTool] = React.useState<Tool>("pen");
  const [colour, setColour] = React.useState(COLOURS[0]!);
  const [width, setWidth] = React.useState(SIZES[1]!);
  const [live, setLive] = React.useState<Mark | null>(null);
  const [typing, setTyping] = React.useState<{ at: Pt; text: string } | null>(null);
  const [saved, setSaved] = React.useState<Saved[]>(() => readSaved(store.get(SAVED_KEY)));
  const targets = useTargets();
  const [target, setTarget] = React.useState("coordinator");
  const [note, setNote] = React.useState("");
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const dpr = typeof window === "undefined" ? 1 : Math.min(2, window.devicePixelRatio || 1);

  /* The canvas takes the room it is given. */
  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: Math.floor(el.clientWidth), h: Math.floor(el.clientHeight) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* Paint the committed marks into the cache, then the cache and any drag onto the screen. */
  React.useEffect(() => {
    if (!size.w || !size.h) return;
    const c = cache.current ?? (cache.current = document.createElement("canvas"));
    c.width = size.w * dpr; c.height = size.h * dpr;
    const g = c.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(g, hist.marks);
  }, [hist.marks, size, dpr]);
  React.useEffect(() => {
    const el = canvas.current;
    if (!el || !size.w || !size.h) return;
    if (el.width !== size.w * dpr || el.height !== size.h * dpr) { el.width = size.w * dpr; el.height = size.h * dpr; }
    const g = el.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, el.width, el.height);
    if (cache.current) g.drawImage(cache.current, 0, 0);
    if (live) { g.setTransform(dpr, 0, 0, dpr, 0, 0); paintOne(g, live); }
  }, [hist.marks, live, size, dpr]);

  /* The draft: what is on the pad is kept in this browser as J draws. */
  React.useEffect(() => { store.set(DRAFT_KEY, JSON.stringify({ id: openId, at: new Date().toISOString(), w: size.w, h: size.h, marks: hist.marks, thumb: "" })); }, [hist.marks, openId, size]);

  const commit = React.useCallback((m: Mark) => { if (worthKeeping(m)) setHist((h) => add(h, m)); }, []);
  const at = (e: React.PointerEvent): Pt => { const r = canvas.current!.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * 10) / 10, Math.round((e.clientY - r.top) * 10) / 10]; };

  const typed = React.useRef(typing);
  typed.current = typing;
  const finishTyping = React.useCallback(() => {
    const t = typed.current;
    typed.current = null;
    if (t && t.text.trim()) commit({ kind: "text", color: colour, size: width, at: t.at, text: t.text });
    setTyping(null);
  }, [commit, colour, width]);

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const p = at(e);
    if (tool === "text") { if (typing) finishTyping(); else setTyping({ at: p, text: "" }); return; }
    if (typing) finishTyping();
    e.currentTarget.setPointerCapture(e.pointerId);
    setLive(tool === "pen" || tool === "eraser" ? { kind: tool, color: colour, size: tool === "eraser" ? width * 2 : width, pts: [p] } : { kind: tool, color: colour, size: width, a: p, b: p });
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!live) return;
    const p = at(e);
    setLive((m) => (!m ? m : m.kind === "pen" || m.kind === "eraser" ? { ...m, pts: [...m.pts, p] } : "b" in m ? { ...m, b: p } : m));
  };
  const up = () => { if (live) { commit(live); setLive(null); } };

  const doUndo = React.useCallback(() => setHist(undo), []);
  const doRedo = React.useCallback(() => setHist(redo), []);
  const doClear = () => setHist(clear);

  /** The drawing as a picture on the pad's paper; `scale` makes the list's small one. */
  const picture = React.useCallback((mime: string, quality: number, scale = 1): string => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(size.w * scale)); c.height = Math.max(1, Math.round(size.h * scale));
    const g = c.getContext("2d")!;
    const ink = document.createElement("canvas");
    ink.width = c.width; ink.height = c.height;
    const gi = ink.getContext("2d")!;
    gi.setTransform(scale, 0, 0, scale, 0, 0);
    paint(gi, hist.marks);
    g.fillStyle = PAPER; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(ink, 0, 0);
    return c.toDataURL(mime, quality);
  }, [hist.marks, size]);

  const saveNow = React.useCallback((): Saved[] => {
    if (blank(hist.marks)) return saved;
    const s: Saved = { id: openId, at: new Date().toISOString(), w: size.w, h: size.h, marks: hist.marks, thumb: picture("image/webp", 0.7, Math.min(1, 160 / Math.max(1, size.w))) };
    let list = keep(saved, s);
    /* Too big for this browser: drop the oldest until it fits. */
    while (!store.set(SAVED_KEY, JSON.stringify(list)) && list.length > 1) list = list.slice(0, -1);
    setSaved(list); setSavedAt(hist.marks.length);
    return list;
  }, [hist.marks, openId, picture, saved, size]);
  const unsaved = hist.marks.length !== savedAt && !blank(hist.marks);

  const onSave = () => { saveNow(); setSaid("Saved: it is first in the list under the tools."); };
  const onNew = () => { if (unsaved) saveNow(); setHist(emptyHistory()); setOpenId(newId()); setSavedAt(0); setTyping(null); setSaid(""); };
  const onOpen = (s: Saved) => { if (unsaved) saveNow(); setHist({ marks: s.marks, undone: [] }); setOpenId(s.id); setSavedAt(s.marks.length); setTyping(null); setSaid(""); };
  const onForget = (id: string) => { const list = saved.filter((s) => s.id !== id); store.set(SAVED_KEY, JSON.stringify(list)); setSaved(list); };
  const onDownload = () => { const a = document.createElement("a"); a.href = picture("image/png", 1); a.download = `drawing-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.png`; a.click(); };

  const onSend = async () => {
    if (busy || blank(hist.marks)) return;
    if (typing) finishTyping();
    setBusy(true); setSaid("Sending…");
    let data = picture("image/webp", 0.92).split(",")[1] ?? "";
    if (data.length > 1_900_000) data = picture("image/webp", 0.6).split(",")[1] ?? "";
    saveNow();
    const r = await postPress({ kind: "snapshot", target, note: note.trim() || undefined, picture: { mime: "image/webp", data }, missing: ["a drawing from the Draw pad, not a picture of the Builder"], view: { w: size.w, h: size.h, page: "/draw" } });
    setBusy(false);
    if (r) { setSaid(`${r} The drawing is kept: press Send again when it's ready.`); return; }
    setNote("");
    setSaid(`Sent ${target === "coordinator" ? "to the coordinator: it reads it on its next turn." : `for ${target}: the coordinator passes it on.`}`);
  };

  /* Keys while the pad has the pointer or focus: the tools' letters, Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y. */
  const onKey = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest("input, textarea, select")) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === "z") { e.preventDefault(); e.stopPropagation(); if (e.shiftKey) doRedo(); else doUndo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === "y") { e.preventDefault(); e.stopPropagation(); doRedo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const hit = TOOLS.find((x) => x.key === k);
    if (hit) { e.preventDefault(); e.stopPropagation(); setTool(hit.id); }
  };

  const sep = <span aria-hidden style={{ width: 1, alignSelf: "stretch", background: "var(--border)", margin: "0 4px" }} />;
  return (
    <div data-drawpad="" tabIndex={0} onKeyDown={onKey} style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 360, outline: "none", background: "var(--bg)" }}>
      <div data-drawpad-tools="" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4, padding: "6px 8px", borderBottom: "1px solid var(--border)" }}>
        {TOOLS.map((x) => {
          const I = ICON[x.id];
          return (
            <Tooltip key={x.id} content={`${x.label} (${x.key.toUpperCase()})`}>
              <Button size="icon" variant={tool === x.id ? "subtle" : "ghost"} aria-pressed={tool === x.id} aria-label={x.label} data-drawpad-tool={x.id} onClick={() => setTool(x.id)}><I /></Button>
            </Tooltip>
          );
        })}
        {sep}
        {COLOURS.map((c) => (
          <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={colour === c} data-drawpad-colour={c} onClick={() => setColour(c)}
            style={{ width: 20, height: 20, borderRadius: 999, background: c, border: colour === c ? "2px solid var(--accent)" : "1px solid var(--border-strong)", boxShadow: colour === c ? "0 0 0 2px var(--bg)" : undefined, cursor: "pointer" }} />
        ))}
        <Tooltip content="Any colour">
          <input type="color" aria-label="Any colour" data-drawpad-any="" value={colour} onChange={(e) => setColour(e.target.value)} style={{ width: 24, height: 22, padding: 0, border: "none", background: "transparent", cursor: "pointer" }} />
        </Tooltip>
        {sep}
        {SIZES.map((s) => (
          <Tooltip key={s} content={`Size ${s}`}>
            <Button size="icon" variant={width === s ? "subtle" : "ghost"} aria-pressed={width === s} aria-label={`Size ${s}`} data-drawpad-size={s} onClick={() => setWidth(s)}>
              <span style={{ width: Math.min(16, s + 2), height: Math.min(16, s + 2), borderRadius: 999, background: "currentColor" }} />
            </Button>
          </Tooltip>
        ))}
        {sep}
        <Tooltip content="Undo (Ctrl+Z)"><Button size="icon" variant="ghost" aria-label="Undo" data-drawpad-undo="" disabled={!hist.marks.length} onClick={doUndo}><Undo2 /></Button></Tooltip>
        <Tooltip content="Redo (Ctrl+Shift+Z)"><Button size="icon" variant="ghost" aria-label="Redo" data-drawpad-redo="" disabled={!hist.undone.length} onClick={doRedo}><Redo2 /></Button></Tooltip>
        <Tooltip content="Clear the page (Undo brings it back)"><Button size="icon" variant="ghost" aria-label="Clear" data-drawpad-clear="" disabled={blank(hist.marks)} onClick={doClear}><Trash2 /></Button></Tooltip>
        {sep}
        <Tooltip content="A new drawing (this one is saved first)"><Button size="icon" variant="ghost" aria-label="New drawing" data-drawpad-new="" onClick={onNew}><FilePlus2 /></Button></Tooltip>
        <Tooltip content="Save to the list below"><Button size="sm" variant={unsaved ? "default" : "ghost"} data-drawpad-save="" disabled={blank(hist.marks)} onClick={onSave}><Save />Save</Button></Tooltip>
        <Tooltip content="Download as a picture"><Button size="icon" variant="ghost" aria-label="Download" data-drawpad-download="" disabled={blank(hist.marks)} onClick={onDownload}><Download /></Button></Tooltip>
      </div>

      <div data-drawpad-send="" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, padding: "6px 8px", borderBottom: "1px solid var(--border)" }}>
        <select aria-label="Send to" data-drawpad-target="" value={target} onChange={(e) => setTarget(e.target.value)}
          style={{ height: 28, maxWidth: 220, background: "var(--elevated)", color: "var(--fg)", border: "1px solid var(--border)", borderRadius: 6, fontSize: 12, padding: "0 6px" }}>
          {targets.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <input aria-label="A note with it" data-drawpad-note="" value={note} onChange={(e) => setNote(e.target.value)} placeholder="A note with it (optional)"
          onKeyDown={(e) => { if (e.key === "Enter") void onSend(); }}
          style={{ flex: "1 1 160px", minWidth: 120, height: 28, background: "var(--elevated)", color: "var(--fg)", border: "1px solid var(--border)", borderRadius: 6, fontSize: 12, padding: "0 8px" }} />
        <Button size="sm" variant="primary" data-drawpad-sendbutton="" disabled={busy || blank(hist.marks)} onClick={() => void onSend()}><Send />Send</Button>
        {said && <span data-drawpad-said="" style={{ flexBasis: "100%", fontSize: 12, color: "var(--fg-muted)" }}>{said}</span>}
      </div>

      {saved.length > 0 && (
        <div data-drawpad-saved="" style={{ display: "flex", gap: 6, padding: "6px 8px", overflowX: "auto", borderBottom: "1px solid var(--border)", flex: "0 0 auto" }}>
          {saved.map((s) => (
            <div key={s.id} style={{ position: "relative", flex: "0 0 auto" }}>
              <button type="button" data-drawpad-open={s.id} aria-label={`Open the drawing saved ${new Date(s.at).toLocaleString()}`} title={`Saved ${new Date(s.at).toLocaleString()}`} onClick={() => onOpen(s)}
                style={{ display: "block", width: 80, height: 52, padding: 0, borderRadius: 6, overflow: "hidden", background: PAPER, border: s.id === openId ? "2px solid var(--accent)" : "1px solid var(--border)", cursor: "pointer" }}>
                {s.thumb && <img src={s.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />}
              </button>
              <button type="button" aria-label="Forget this drawing" data-drawpad-forget={s.id} onClick={() => onForget(s.id)}
                style={{ position: "absolute", top: 2, right: 2, width: 16, height: 16, display: "grid", placeItems: "center", borderRadius: 999, background: "rgba(0,0,0,.6)", color: "#fff", border: "none", cursor: "pointer" }}>
                <X style={{ width: 10, height: 10 }} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div ref={wrap} data-drawpad-paper="" style={{ position: "relative", flex: "1 1 auto", minHeight: 200, background: PAPER, overflow: "hidden" }}>
        <canvas ref={canvas} data-drawpad-canvas="" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          style={{ position: "absolute", inset: 0, width: size.w || "100%", height: size.h || "100%", touchAction: "none", cursor: tool === "text" ? "text" : "crosshair" }} />
        {typing && (
          <textarea autoFocus data-drawpad-text="" value={typing.text} placeholder="Type, Enter to place"
            onChange={(e) => setTyping({ ...typing, text: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); finishTyping(); } if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setTyping(null); } }}
            onBlur={finishTyping}
            style={{ position: "absolute", left: typing.at[0], top: typing.at[1], minWidth: 140, height: fontPx(width) * 1.6, color: colour, font: `600 ${fontPx(width)}px 'Inter', 'Segoe UI', system-ui, sans-serif`, lineHeight: 1.25, background: "transparent", border: "1px dashed var(--border-strong)", outline: "none", resize: "none", padding: 0, overflow: "hidden" }} />
        )}
      </div>
    </div>
  );
}
