"use client";
/**
 * 🎞 VIEWER part 6 (J, 28 Nov 2026: "a new model button which starts from a standing position with settings to set me
 * relative to other in game structures … a foundation file to use as a base every time … a 2nd player model or entity
 * froom the game or even a real in game type mountain or large structure or dragon … then ofcourse i mark those up and
 * with a prompt send them in for my builder to notify me with the queue bars").
 *
 * A small form from the Lanterns list: the standing base (`movement/base/base_standing.glb`, "not ready yet" until
 * it is in his LanternLive), what stands with him and where (how far, which side, which way it faces, how big), and
 * his prompt. "Open the base" puts it in the workspace to mark up; Send goes to the Helper as one `model-new` press
 * for the coordinator, which shows in the queue bars. The Helper half (taking `model-new`) is a plan in
 * Pleo/handovers/open/viewer.md: until J's Helper has it, Send keeps the request here and says so.
 */
import * as React from "react";
import { Box, Send, X } from "lucide-react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { usePromptPictures } from "@/features/agents/park/promptPictures";
import { answerWithPictures } from "@/features/agents/panel/inlineTokens";

export const BASE_PATH = "movement/base/base_standing.glb";
export const KINDS = [
  { id: "player", label: "Second player" },
  { id: "mob", label: "A mob" },
  { id: "structure", label: "Mountain or large structure" },
  { id: "dragon", label: "Dragon" },
  { id: "other", label: "Something else" },
] as const;
export const SIDES = ["in front", "behind", "to the left", "to the right", "above"] as const;
export const FACING = ["toward me", "away from me", "the same way as me"] as const;
export type Companion = { kind: (typeof KINDS)[number]["id"]; what: string; blocks: number; side: (typeof SIDES)[number]; facing: (typeof FACING)[number]; size: number };
export type NewModelRequest = { kind: "model-new"; target: "coordinator"; base: { path: string; ready: boolean }; with: Companion[]; prompt: string; page: string };

const DRAFT = "polio.model-new.v1";
const INK = "#f6f1ff", DIM = "#a99fc4";
const field: React.CSSProperties = { height: 24, borderRadius: 5, border: "1px solid rgba(255,255,255,.22)", background: "rgba(255,255,255,.06)", color: INK, fontSize: 12, padding: "0 6px" };

/** One plain line per thing that stands with him: what, where, which way, how big. */
export function companionLine(c: Companion): string {
  const name = c.what.trim() || KINDS.find((k) => k.id === c.kind)!.label.toLowerCase();
  return `${name}, ${c.blocks} block${c.blocks === 1 ? "" : "s"} ${c.side}, facing ${c.facing}${c.size !== 1 ? `, ${c.size}× its game size` : ""}`;
}

export function newModelRequest(o: { ready: boolean; with: Companion[]; prompt: string }): NewModelRequest {
  return { kind: "model-new", target: "coordinator", base: { path: BASE_PATH, ready: o.ready }, with: o.with, prompt: o.prompt.trim(), page: typeof window === "undefined" ? "" : window.location.pathname };
}

async function send(body: NewModelRequest | Record<string, unknown>): Promise<string> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
    const j = (await r.json().catch(() => null)) as { ok?: boolean } | null;
    if (r.ok && j?.ok) return "";
    return "Kept here: your Helper does not take new-model requests yet (it needs an update). It goes the moment it does.";
  } catch {
    return "Kept here: the Helper isn't running. Start it, then press Send again.";
  }
}

/** 🐂 SANDLAB: the size box goes with the prompt as one plain line. */
export const withBox = (prompt: string, box: { w: number; h: number; d: number } | null): string => (box ? `${prompt}${prompt.trim() ? "\n" : ""}Size: fit it in a box ${box.w} wide × ${box.h} tall × ${box.d} long (blocks), and make its animations for that size.` : prompt);

export function NewModel({ base, onOpenBase, onClose }: { base: string | null; onOpenBase: () => void; onClose: () => void }) {
  const kept = React.useMemo(() => { try { return JSON.parse(localStorage.getItem(DRAFT) ?? "null") as { with?: Companion[]; prompt?: string } | null; } catch { return null; } }, []);
  const [list, setList] = React.useState<Companion[]>(kept?.with ?? []);
  const [prompt, setPrompt] = React.useState(kept?.prompt ?? "");
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  /* 🐂 SANDLAB (J, 10 Dec: "a 3d hollow selection box to size new models so the animations are made for that size on the first go"): the box set in the sandbox's Every-setting page goes with the request. */
  const [box, setBox] = React.useState<{ w: number; h: number; d: number } | null>(() => { try { const v = JSON.parse(localStorage.getItem("polio.newmodel.sizebox.v1") ?? "null") as { w: number; h: number; d: number } | null; return v && v.w > 0 ? v : null; } catch { return null; } });
  const pp = usePromptPictures(prompt, setPrompt, "newmodel");
  React.useEffect(() => { try { localStorage.setItem(DRAFT, JSON.stringify({ with: list, prompt })); } catch { /* not kept */ } }, [list, prompt]);
  const add = (kind: Companion["kind"]) => setList((l) => [...l, { kind, what: "", blocks: kind === "structure" || kind === "dragon" ? 12 : 3, side: "in front", facing: "toward me", size: 1 }]);
  const set = (i: number, p: Partial<Companion>) => setList((l) => l.map((c, j) => (j === i ? { ...c, ...p } : c)));
  const go = async () => {
    if (busy) return;
    if (!prompt.trim() && !list.length) { setSaid("Say what the new model is, or add what stands with you."); return; }
    setBusy(true);
    /* 🖼 PROMPTPICS: pictures on the prompt go ahead as a note (the terminal line's way); the request names them. */
    if (pp.count) {
      const bad = await send(pp.press({ kind: "note", target: "coordinator", text: `Pictures for my new-model prompt: ${prompt}` }));
      if (bad) { setBusy(false); setSaid(bad); return; }
    }
    const body = newModelRequest({ ready: !!base, with: list, prompt: withBox(pp.count ? answerWithPictures(prompt) : prompt, box) });
    (window as unknown as { __newModelLast?: unknown }).__newModelLast = body;
    const r = await send(body);
    setBusy(false);
    setSaid(r || "Sent: it shows in the queue bars, and the builder tells you there when it is made.");
    if (!r) { setList([]); setPrompt(""); pp.clear(); }
  };
  return (
    <div data-new-model="" role="dialog" aria-label="New model" style={{ gridColumn: "1 / -1", display: "flex", flexDirection: "column", gap: 6, padding: 8, borderRadius: 9, border: "1px solid rgba(63,182,255,.45)", background: "rgba(8,6,18,.75)", color: INK, fontFamily: "Inter, system-ui, sans-serif", fontSize: 12 }}>
      <header className="flex items-center gap-2">
        <b style={{ flex: 1, fontSize: 13 }}>New model</b>
        <button type="button" data-new-model-close="" aria-label="Close" title="Close" className="rounded p-0.5 hover:bg-white/10" onClick={onClose}><X style={{ width: 13, height: 13 }} /></button>
      </header>
      <div className="flex items-center gap-2">
        <Box style={{ width: 14, height: 14, color: base ? "#3fb6ff" : DIM }} />
        <span style={{ flex: 1 }}>Starts from you standing{base ? "" : ":"} {base ? null : <b data-new-model-base="not-ready" style={{ color: "#ffb454" }}>the base file is not ready yet</b>}</span>
        <button type="button" data-new-model-base={base ? "ready" : undefined} disabled={!base} title={base ? "Open the standing base in the workspace to mark it up" : `Waiting for ${BASE_PATH}`}
          className="tactile rounded px-2" style={{ height: 22, fontSize: 11.5, color: INK, background: base ? "rgba(63,182,255,.35)" : "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.2)", opacity: base ? 1 : 0.55 }} onClick={onOpenBase}>Open the base</button>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <span style={{ color: DIM }}>With you:</span>
        {KINDS.map((k) => <button key={k.id} type="button" data-new-model-add={k.id} className="tactile rounded px-1.5" style={{ height: 22, fontSize: 11.5, color: INK, background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)" }} onClick={() => add(k.id)}>+ {k.label}</button>)}
      </div>
      {list.map((c, i) => (
        <div key={i} data-new-model-with={i} className="flex flex-wrap items-center gap-1" style={{ paddingLeft: 6, borderLeft: "2px solid rgba(63,182,255,.5)" }}>
          <input aria-label="What it is" data-new-model-what="" placeholder={KINDS.find((k) => k.id === c.kind)!.label} value={c.what} onChange={(e) => set(i, { what: e.target.value })} style={{ ...field, width: 130 }} />
          <input aria-label="How many blocks away" type="number" min={0} max={512} value={c.blocks} onChange={(e) => set(i, { blocks: Math.max(0, Math.min(512, Number(e.target.value) || 0)) })} style={{ ...field, width: 52 }} />
          <span style={{ color: DIM }}>blocks</span>
          <select aria-label="Which side" value={c.side} onChange={(e) => set(i, { side: e.target.value as Companion["side"] })} style={field}>{SIDES.map((x) => <option key={x}>{x}</option>)}</select>
          <select aria-label="Which way it faces" value={c.facing} onChange={(e) => set(i, { facing: e.target.value as Companion["facing"] })} style={field}>{FACING.map((x) => <option key={x} value={x}>facing {x}</option>)}</select>
          <select aria-label="How big" value={c.size} onChange={(e) => set(i, { size: Number(e.target.value) })} style={field}>{[0.5, 1, 2, 4, 10].map((x) => <option key={x} value={x}>{x === 1 ? "game size" : `${x}×`}</option>)}</select>
          <button type="button" aria-label="Take it out" title="Take it out" className="rounded p-0.5 hover:bg-white/10" onClick={() => setList((l) => l.filter((_, j) => j !== i))}><X style={{ width: 12, height: 12 }} /></button>
        </div>
      ))}
      <textarea data-new-model-prompt="" aria-label="What the new model is" placeholder="What is the new model? (Mark up the base after opening it; this goes with it)" value={prompt} onChange={(e) => setPrompt(e.target.value)} {...pp.field}
        style={{ minHeight: 48, borderRadius: 6, border: "1px solid rgba(255,255,255,.22)", background: "rgba(255,255,255,.05)", color: INK, fontSize: 12.5, padding: 6 }} />
      {pp.row}
      {box ? <span data-new-model-box={`${box.w}x${box.h}x${box.d}`} className="flex items-center gap-2" style={{ color: DIM, fontSize: 11.5 }}>📦 Sized to the box from the sandbox: {box.w} × {box.h} × {box.d} blocks (wide × tall × long)<button type="button" aria-label="Leave the box out" title="Leave the box out of this request" className="rounded p-0.5 hover:bg-white/10" onClick={() => setBox(null)}><X style={{ width: 12, height: 12 }} /></button></span> : null}
      <div className="flex items-center gap-2">
        <span data-new-model-said="" style={{ flex: 1, color: DIM, fontSize: 11.5 }}>{said}</span>
        <button type="button" data-new-model-send="" disabled={busy} className="tactile inline-flex items-center gap-1 rounded px-2" style={{ height: 24, fontSize: 12, fontWeight: 700, color: "#1a0d02", background: "#ff9238", border: 0 }} onClick={() => void go()}><Send style={{ width: 12, height: 12 }} />Send to the builder</button>
      </div>
    </div>
  );
}
