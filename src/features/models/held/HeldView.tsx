"use client";
import { LayoutChoice, useReviewLayout } from "../../sandrounds/ReviewLayout";
import { viewInterval } from "@/core/lib/atRest";
import { magnumId, series, caption, designs as modelSets, finishes, savedAssembly, storeAssembly, stock } from "./magnum";
/**
 * 🎭 SKINFIT (J, 12 Dec 2026: "just asking is this meant to go on the hand of someone? i want to see items like these that are
 * used in hands in 1st person and third person views of steve or a villager skinned player doing the animations").
 *
 * 🎛 SANDGUN (J, 15-16 Dec 2026): "first thing i want to see when openign a question is the gun in my hand and using it with a
 * checklist of whats new and the aniamtions to see about the new item", "I want to be in control of the middle one okay, no
 * need for the divider lines, we will make the by itself and on you … camera square box views in the top right and left",
 * "i should be able to flip which front side its filming me from too, left or right", "TONS OF clutter on my screen",
 * "make these icons as well, make the skin row below togglable", "rate each part", "swap the attachments off my hand in real
 * time".
 *
 * The big view is yours: a click takes hold of the gun (the mouse looks, the right button aims, the left fires, R reloads,
 * W/S walk, F the light, N the laser, I inspects, Esc lets go). The gun by itself and you from outside are two square camera
 * boxes in its corners (⇄ moves one to another corner). On top, what is new in this option as a checklist: a press plays it.
 * One slim row under it: its moves as icons, what is on the gun (a press takes a part off or puts it back, at once), night,
 * light, laser, your reticle, rating its parts (the gun by itself comes big, a box on each part takes 1 to 10), the skins row.
 */
import * as React from "react";
import { Crosshair, Eye, Video, Flame, Footprints, Gamepad2, Hand, ListChecks, Moon, Pause, Play, Repeat, RotateCcw, Shirt, SlidersHorizontal, Sparkles, Sun, Zap } from "lucide-react";
import { carried, keepCarried, usePartRates } from "./partRates";
import { PoseControls } from "./PoseControls";
import { GunTune, HandToggle } from "./GunTune";
import { Head } from "@/features/skins/SkinEditor";
import { looks, setWorn, useWorn } from "@/features/skins/worn";
import { setOff } from "@/features/models/anvil/tune";
import { keepRates, ratesOf, useRates } from "@/features/rounds/rates";
import { setPart } from "@/features/rounds/rateRules";
import { useDrafts } from "@/features/verdict/drafts";
import { useVerdicts } from "@/features/verdict/verdictStore";
import type { Feel } from "@/features/sandrounds/rules";
import { builderSeed } from "../genWorld";
import { heldKind, CORNERS, panes, type Corner, type Pane } from "./fit";
import { DESIGNS, ReticleMenu, ReticleSvg, useReticle } from "./Reticle";
import { HeldStage, SIDES } from "./view";
import { putBackSizes } from "./stretches";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.22)", CYAN = "#46e6ff", FONT = "700 11.5px Inter, system-ui, sans-serif", GLASS = "rgba(10,8,26,.78)";
const key: React.CSSProperties = { height: 28, minWidth: 28, width: "max-content", padding: "0 8px", borderRadius: 7, color: "#fff", background: "rgba(255,255,255,.09)", border: `1px solid ${EDGE}`, font: FONT, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, whiteSpace: "nowrap", flex: "none" };
const on: React.CSSProperties = { color: "#04212a", background: CYAN, borderColor: CYAN };
const NAMES: Record<Pane["id"], string> = { alone: "By itself", first: "In your hands", third: "On you" };
const SIDE_WORDS: Record<string, string> = { front: "Front left", right: "Front right", behind: "Behind" };
const ROW = 34, SKIN_ROW = 34;
const CORNER_KEY = "polio.held.corners.v1", SKINS_KEY = "polio.held.skins.v1", RT_KEY = "polio.held.rt.v1";
const readJson = <T,>(k: string, d: T): T => { try { return { ...d, ...(JSON.parse(localStorage.getItem(k) ?? "null") ?? {}) }; } catch { return d; } };
/** A move's icon: the five every item has, then its own by what they are. */
function MoveIcon({ id, clip }: { id: string; clip?: string }) {
  const c = `${id} ${clip ?? ""}`.toLowerCase(), s = 14;
  if (id === "idle") return <Hand size={s} />;
  if (id === "walk") return <Footprints size={s} />;
  if (id === "aim") return <Crosshair size={s} />;
  if (id === "use") return <Flame size={s} />;
  if (/reload|charge/.test(c)) return <RotateCcw size={s} />;
  if (/inspect|look/.test(c)) return <Eye size={s} />;
  if (/light|lamp|torch|flash_on|on$/.test(c)) return <Sun size={s} />;
  if (/burst|fire/.test(c)) return <Zap size={s} />;
  return <Sparkles size={s} />;
}
/** Short words for a checklist line, from the option's own words. */
export function newsOf(desc: string, diff: readonly string[] = []): string[] {
  const from = diff.length ? diff : desc.split(/\s*(?:;|·|\. |, and |\n)\s*/);
  return [...new Set(from.map((x) => x.trim().replace(/\.$/, "")).filter((x) => x.length > 2))].slice(0, 6);
}
/** The rating boxes: two columns at the view's edges (under the corner boxes, off the gun), each part's line going to it; the
 *  parts left of the middle to the left column, the rest to the right; none on another. */
/** 🎛 SANDGUN3 (J, 16 Dec, note 166: "keep the boxes floating near but slightly off from the gun on whatever side it is on … but the
 *  strings arent attached so it moves freely and smoothly"): each box beside its own part, out from the gun's middle on the part's
 *  side, pushed down past the box above it on that side; inside the view, never on another box. */
export function nearBoxes(tags: readonly { part: string; x: number; y: number }[], w: number, h: number, top = 8, bw = 132, bh = 26, gap = 6, off = 34) {
  if (!tags.length) return [];
  const mid = tags.reduce((a, t) => a + t.x, 0) / tags.length, out: { part: string; x: number; y: number; bx: number; by: number }[] = [];
  // Leave the silhouette visible between the two stacks in a wide rating view.
  const span = Math.max(...tags.map(t => t.x)) - Math.min(...tags.map(t => t.x));
  const clear = w >= 720 && span > w * .2 ? Math.min(w / 2 - bw - 8, span * .5 + 78) : 0;
  for (const side of [-1, 1]) {
    let low = top;
    const mine = tags.filter((t) => (t.x < mid ? -1 : 1) === side).sort((a, b) => a.y - b.y);
    const placed = mine.map((t) => { const by = Math.max(low, Math.min(h - bh - 8, t.y - bh / 2)); low = by + bh + gap; const bx = Math.max(8, Math.min(w - bw - 8, side < 0 ? Math.min(t.x - off, w / 2 - clear) - bw : Math.max(t.x + off, w / 2 + clear))); return { ...t, bx, by }; });
    const over = placed.length ? placed[placed.length - 1]!.by + bh + 8 - h : 0;
    for (const p of placed) out.push(over > 0 ? { ...p, by: Math.max(top, p.by - over) } : p);
  }
  /* the two sides may meet in the middle of a narrow view: the right one gives way downwards */
  for (const a of out) for (const b of out) if (a !== b && a.bx < b.bx + bw && b.bx < a.bx + bw && a.by < b.by + bh && b.by < a.by + bh && a.x < b.x) b.by = Math.min(h - bh - 8, a.by + bh + gap);
  return out;
}

/** 🎛 SANDGUN2 (J, 15 Dec, note 42: "just put it in my hand and swap out the next one", "my new iterated version items should fill my hot bar",
 *  "give me a keybind that lets me swap between what would be A B And C", "some type of indicating line outline … to determine my rating color"):
 *  the round's options as a hotbar along the bottom of your view, each slot edged in the colour of the score you gave it;
 *  Q (or Tab) takes the next one in hand, Shift with it the one before, a click takes that one. */
export type HeldBar = { takes: readonly { key: string; label: string; question: string }[]; now: string; pick: (key: string) => void };
const scoreColour = (n: number | undefined) => (n == null ? "rgba(255,255,255,.28)" : n >= 7 ? "#4ff08f" : n >= 4 ? "#ffd479" : "#ff7b7b");
function Hotbar({ bar, w }: { bar: HeldBar; w: number }) {
  const drafts = useDrafts((s) => s.all), verdicts = useVerdicts((s) => s.all);
  const slot = Math.max(30, Math.min(46, Math.floor((w - 24) / Math.max(1, bar.takes.length)) - 4));
  return (
    <div data-held-hotbar="" role="group" aria-label="This round's options: Q takes the next" style={{ position: "absolute", left: "50%", bottom: 34, transform: "translateX(-50%)", display: "flex", gap: 4, padding: 4, borderRadius: 9, background: GLASS, maxWidth: w - 16, overflowX: "auto", scrollbarWidth: "none" }}>
      {bar.takes.map((t) => {
        const n = drafts[t.question]?.[t.key]?.score ?? verdicts[t.question]?.[t.key]?.score, here = t.key === bar.now, c = scoreColour(n);
        return <button key={t.key} type="button" data-held-slot={t.key} data-held-slot-on={here ? "1" : "0"} aria-pressed={here} title={`${t.key.toUpperCase()} ${t.label}${n != null ? ` · you gave it ${n}` : ""}`} onClick={(e) => { e.stopPropagation(); bar.pick(t.key); }} onMouseDown={(e) => e.stopPropagation()} className="tactile"
          style={{ flex: "none", width: slot, height: slot, borderRadius: 7, cursor: "pointer", display: "grid", placeItems: "center", font: FONT, fontWeight: 800, fontSize: 15, color: here ? "#0c0a1c" : INK, background: here ? c : "rgba(10,8,26,.7)", border: `2px solid ${c}`, boxShadow: here ? `0 0 0 2px #fff, 0 0 12px ${c}` : "none", position: "relative" }}>
          {t.key.toUpperCase()}{n != null ? <span style={{ position: "absolute", right: 2, bottom: 0, fontSize: 9, fontWeight: 700 }}>{n}</span> : null}
        </button>;
      })}
    </div>
  );
}

export function HeldView({ url, name, clip, part, feel, label, onPlay, playWords = "Play with it", question, option, desc = "", diff = [], bar, style, paused, partVersions, onSwapPart }: {
  url: string; name: string; /** the move this option is about (a round of moves) */ clip?: string; /** an attachment's own file, shown by itself */ part?: string; /** the shot's numbers now (a round's mix) */ feel?: Feel | null; label: string;
  /** One press: the sandbox, with it in your hand. */ onPlay?: () => void; playWords?: string;
  /** 🎛 SANDGUN: the round's question and this option, for the parts' ratings; its words for what is new. */ question?: string; option?: string; partVersions?: Record<string,string>; onSwapPart?: (part: string) => void; desc?: string; diff?: readonly string[]; style?: React.CSSProperties;
  /** 🎛 SANDGUN2: the round's options, as a hotbar. */ bar?: HeldBar;
  /** ⭐ RATEPANEL: Space on the round view holds it still (undefined: its own button only). */ paused?: boolean;
}) {
  const box = React.useRef<HTMLDivElement>(null), canvas = React.useRef<HTMLCanvasElement>(null), stage = React.useRef<HeldStage | null>(null);
  const [room, setRoom] = React.useState({ w: 0, h: 0 }), [, again] = React.useReducer((n: number) => n + 1, 0), [bad, setBad] = React.useState(""), [busy, setBusy] = React.useState(true);
  const [corner, setCorner] = React.useState<{ alone: Corner; third: Corner }>({ alone: "tl", third: "tr" });
  const [skinsOpen, setSkinsOpen] = React.useState(false), [rating, setRating] = React.useState(() => heldKind(name, url) === "gun"), [reticleOpen, setReticleOpen] = React.useState(false), [newsOpen, setNewsOpen] = React.useState(true);
  const [seen, setSeen] = React.useState<Set<string>>(new Set()), [openTag, setOpenTag] = React.useState(""), [locked, setLocked] = React.useState(false);
  /* 🎛 SANDGUN3: the light J asked for (kept), the gun's numbers open */
  const [poseOpen, setPoseOpen] = React.useState(false);
  /* 🌎 ONEVIEW (J, 17 Dec 20:07: "the gun has too many views still"; RELAY96: "optional camera previews stay collapsed until
     requested"): the design view is the gun alone, big; the shooting and third-person boxes come up only on the Cameras chip. */
  const [cams, setCams] = React.useState(true);
  const [rt, setRt] = React.useState(false), [tuneOpen, setTuneOpen] = React.useState(false);
  React.useEffect(() => { setRt(readJson(RT_KEY, { on: false }).on); }, []);
  React.useEffect(() => { stage.current?.setRt(rt); }, [rt, busy]);
  const crossed = usePartRates((x) => x.all);
  React.useEffect(() => { setCorner(readJson(CORNER_KEY, { alone: "tl" as Corner, third: "tr" as Corner })); setSkinsOpen(readJson(SKINS_KEY, { open: false }).open); }, []);
  const worn = useWorn((s) => s.id); useWorn((s) => s.rev);
  const reticle = useReticle(), design = DESIGNS.find((d) => d.id === reticle.design) ?? DESIGNS[0]!;
  const q = question ?? `held:${url}`, opt = option ?? "held";
  const ratings = useRates((s) => s.all);
  const [swaps, setSwaps] = React.useState<Record<string,string>>({});
  const [swapState, setSwapState] = React.useState("");
  const mag = magnumId(url);
  const reviewLayout = useReviewLayout();
  const [folded, setFolded] = React.useState(false);
  const tray = room.w < 620 && reviewLayout === "right" ? "bottom" : reviewLayout;
  const [donorRev,setDonorRev]=React.useState(mag?.endsWith("_v3") ? 3 : 2);
  const designs=modelSets.map(id=>mag?.endsWith("_v3") ? id+"_v3" : id);
  const [assembly,setAssembly] = React.useState(stock);
  const [original,setOriginal] = React.useState(false);
  const [skinRate,setSkinRate] = React.useState(false);
  React.useEffect(()=>{
    setAssembly(mag ? savedAssembly(mag) : stock);
    setOriginal(false);setSkinRate(false);setDonorRev(mag?.endsWith("_v3")?3:2);
  },[mag]);
  const variant = url.match(/astra96_gun_(?:olympia|1911)_(laurel|north|sun|onyx)\.glb/i)?.[1]?.toLowerCase();
  const sibling = variant && ({laurel:"north", north:"laurel", sun:"onyx", onyx:"sun"} as Record<string,string>)[variant];
  const donorLabel=(id:string)=>caption(id)+(id.endsWith("_v3")===!!mag?.endsWith("_v3")?"":id.endsWith("_v3")?" ③":" ②");
  const partVersion = (part: string) => mag ? donorLabel((!original && assembly.parts[part]) || mag) : partVersions?.[part] ?? swaps[part];
  const questionFor=(part:string)=>mag && part==="Skin" ? "magnum96-skin-"+assembly.finish : mag && (original || !assembly.parts[part]) ? q : partVersion(part) ? name+"#part:"+part+":"+partVersion(part) : q;
  const exchanging = React.useRef(0);
  const changePart = async (id: string) => {
    if (onSwapPart) { onSwapPart(id); return; }
    if (!variant || !sibling || swapState === "Loading…") return;
    const token = ++exchanging.current;
    setSwapState("Loading…");
    try {
      const ok = await stage.current?.exchange(id, url.replace("_"+variant+".glb", "_"+sibling+".glb"));
      if (token !== exchanging.current) return;
      setSwapState(ok ? "" : "No matching joint");
      if (ok) setSwaps(old => ({...old, [id]:old[id] ? "" : sibling}));
    } catch { if (token === exchanging.current) setSwapState("Could not load this part"); }
  };
  const forPart=(part:string)=>ratesOf(ratings,questionFor(part),opt);
  React.useEffect(() => { if (paused !== undefined) stage.current?.pause(paused); }, [paused, busy]);
  React.useEffect(() => {
    let s: HeldStage;
    try { s = new HeldStage(canvas.current!); } catch { setBad("This browser will not draw 3D here."); return; }
    stage.current = s; s.onChange = again;
    (window as unknown as { __held?: unknown }).__held = { state: () => s.state(), go: (id: string) => s.go(id), side: (v: "behind" | "front" | "right") => s.setSide(v), pause: (v: boolean) => s.pause(v), look: (dx: number, dy: number) => s.lookBy(dx, dy), fire: () => s.fire(), aim: (v: boolean) => s.aimHeld(v), walk: (v: number) => s.walkHeld(v), night: (v: boolean) => s.setNight(v), slots: () => s.slots(), tags: () => s.tags };
    return () => { s.dispose(); if (stage.current === s) stage.current = null; };
  }, []);
  React.useEffect(() => { const el = box.current; if (!el) return; const fit = () => setRoom((r) => (r.w === el.clientWidth && r.h === el.clientHeight ? r : { w: el.clientWidth, h: el.clientHeight })); fit(); const o = new ResizeObserver(fit); o.observe(el); return () => o.disconnect(); }, []);
  const list = React.useMemo((): Pane[] => {
    if (room.w < 40 || room.h < 40) return [];
    if (!rating) return [{ id: "first", x: 0, y: 0, ...room }];
    if (!cams) return [{ id: "alone", x: 0, y: 0, ...room }];
    const views = panes(room.w, room.h, { main: "alone", ...corner });
    if (room.w >= 360 && room.h >= 240) for (const v of views.slice(1)) {
      const side = Math.floor(Math.min(room.w * .22, room.h * .25, 192));
      if (v.x > 10) v.x += v.w - side;
      if (v.y > 10) v.y += v.h - side;
      v.w = v.h = side;
    }
    return views;
  }, [room, rating, corner, cams]);
  React.useEffect(() => { if (list.length) stage.current?.size(room.w, room.h, list); }, [list, room.w, room.h]);
  React.useEffect(() => { let live = true; setBusy(true); setBad(""); setSeen(new Set()); void stage.current?.show(url, name, { clip, part }).then((why) => { if (live) { setBusy(false); if (why) setBad(`That file did not open: ${why}`); } }); return () => { live = false; }; }, [url, name, clip, part]);
  React.useEffect(() => { stage.current?.setFeel(feel ?? null); }, [feel, busy]);
  /* 🎛 SANDGUN2: a silencer made into the gun (no part of its own) is known by its option's words */
  React.useEffect(() => { stage.current?.setCanWords(`${label} ${desc}`); }, [label, desc, busy]);
  /* the part boxes follow the gun as it is turned */
  React.useEffect(() => { if (!rating) return; const t = viewInterval(again, 60); return () => window.clearInterval(t); }, [rating]);
  React.useEffect(() => { if (!rating) { setOpenTag(""); stage.current?.setLit(""); } }, [rating]);
  const s = stage.current, skins = looks(), big = list[0], gun = s?.model?.kind === "gun";
  /* a pane under the pointer: the corner boxes first, they sit on the big one */
  const paneAt = (e: { clientX: number; clientY: number }) => { const b = canvas.current!.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; return [...list].reverse().find((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h)?.id ?? null; };
  React.useEffect(() => { const c = canvas.current; if (!c) return; const f = (e: WheelEvent) => { const p = paneAt(e); if (p && stage.current?.zoom(p, e.deltaY > 0 ? 1.1 : 1 / 1.1)) { e.preventDefault(); e.stopPropagation(); } }; c.addEventListener("wheel", f, { passive: false }); return () => c.removeEventListener("wheel", f); });
  /* the mouse looks while the view holds it; Esc lets go (the browser's own) */
  React.useEffect(() => {
    const lockOn = () => setLocked(document.pointerLockElement === canvas.current);
    const move = (e: MouseEvent) => { if (document.pointerLockElement === canvas.current) stage.current?.lookBy(e.movementX, e.movementY); };
    document.addEventListener("pointerlockchange", lockOn); document.addEventListener("mousemove", move);
    return () => { document.removeEventListener("pointerlockchange", lockOn); document.removeEventListener("mousemove", move); };
  }, []);
  const ownMove = (re: RegExp) => s?.moves.find((m) => m.own && re.test(`${m.id} ${m.clip ?? ""}`))?.id;
  const onKey = (e: React.KeyboardEvent, down: boolean) => {
    if ((e.target as HTMLElement).matches("input, select")) return;
    const st = stage.current; if (!st || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase(), act = (f: () => void) => { e.preventDefault(); e.stopPropagation(); if (down && !e.repeat) f(); };
    if (k === "w" || k === "s") { e.preventDefault(); e.stopPropagation(); st.walkHeld(down ? (k === "w" ? 1 : -1) : 0); return; }
    /* 🎛 SANDGUN3 (note 168: "cant move in here"): A and D step to the side, as in the game */
    if (k === "a" || k === "d") { e.preventDefault(); e.stopPropagation(); st.strafeHeld(down ? (k === "d" ? 1 : -1) : 0); return; }
    if (k === "r") return act(() => st.once("reload"));
    if (k === "f") return act(() => st.setLamp(!st.lampOn));
    if (k === "n") return act(() => st.setLaser(!st.laserOn));
    if (k === "i") return act(() => { const m = ownMove(/inspect/i); if (m) st.once(m); });
    if ((k === "q" || k === "tab") && bar && bar.takes.length > 1) return act(() => { const i = bar.takes.findIndex((t) => t.key === bar.now), to = bar.takes[(i + (e.shiftKey ? -1 : 1) + bar.takes.length) % bar.takes.length]!; bar.pick(to.key); });
    if (k === "escape") return act(() => { if (document.pointerLockElement) void document.exitPointerLock(); box.current?.blur(); });
  };
  const held = React.useRef<{ p: Pane["id"]; x: number; y: number } | null>(null);
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const moveCorner = (which: "alone" | "third") => setCorner((c) => { const other = which === "alone" ? c.third : c.alone, free = CORNERS.filter((x) => x !== other), next = free[(free.indexOf(c[which]) + 1) % free.length]!, v = { ...c, [which]: next }; try { localStorage.setItem(CORNER_KEY, JSON.stringify(v)); } catch { /* full */ } return v; });
  const news = React.useMemo(() => newsOf(desc, diff), [desc, diff]), newMoves = (s?.moves ?? []).filter((m) => m.own);
  const ticks = news.length + newMoves.length, ticked = [...seen].length;
  /* 🎛 SANDGUN3 (note 169): a part's score is the option's and goes with the same part wherever it turns up again */
  const undoStack = React.useRef<(() => void)[]>([]);
  const pushUndo = (fn: () => void) => {
    undoStack.current.push(fn);
    if (undoStack.current.length > 40) undoStack.current.shift();
  };
  const runUndo = () => {
    const fn = undoStack.current.pop();
    if (fn) { fn(); again(); }
  };
  const rate = (p:string,n:number)=>{
    const id=questionFor(p), old=ratesOf(useRates.getState().all,id,opt), next=setPart(old,p,n);
    const t=s?.tags.find(x=>x.part===p), carry=t&&!mag&&!partVersions&&!variant;
    const inherited=carry?carried(crossed,p,t.sig):null;
    keepRates(id,opt,next);
    if(carry)keepCarried(p,t.sig,next.parts[p]??null);
    pushUndo(()=>{
      const current=ratesOf(useRates.getState().all,id,opt),parts={...current.parts};
      if(old.parts[p]!=null)parts[p]=old.parts[p]!;else delete parts[p];
      keepRates(id,opt,{...current,parts});
      if(carry)keepCarried(p,t.sig,inherited??null);
    });
  };
  React.useEffect(()=>{undoStack.current=[]},[url,swaps]);
  React.useEffect(()=>{
    if(!rating||paused||folded)return;
    const key=(e:KeyboardEvent)=>{
      const el=e.target as HTMLElement|null;
      const isTextField = el?.isContentEditable || el?.tagName === "TEXTAREA" || el?.tagName === "SELECT" || (el?.tagName === "INPUT" && (el as HTMLInputElement).type !== "range");
      if(e.repeat||e.altKey||isTextField)return;
      if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==="z"&&undoStack.current.length){
        runUndo();
        e.preventDefault();e.stopImmediatePropagation();
        return;
      }
      if(!openTag&&!skinRate)return;
      if(!e.ctrlKey&&!e.metaKey&&/^[0-9]$/.test(e.key)){
        rate(skinRate ? "Skin" : openTag,Number(e.key)||10);
        e.preventDefault();e.stopImmediatePropagation();
      }
    };
    window.addEventListener("keydown",key,true);
    return ()=>window.removeEventListener("keydown",key,true);
  });
  /* the parts the option's words call new ("make sure the selected parts are shown as whats new") */
  const isNew = (p: string) => news.some(n => n.toLowerCase().includes(p.toLowerCase()));
  const slots = s?.slots() ?? [];
  const request = (part: string, field: string, value = "") => {
    const q=questionFor(part);
    const current = ratesOf(useRates.getState().all, q, opt);
    const prefix = "Design · " + part + " · " + field + " ";
    const reasons = current.reasons.filter(r => !r.startsWith(prefix));
    if (value) reasons.push(prefix + value);
    keepRates(q, opt, { ...current, reasons });
  };
  const draft = (part: string, field: string) => {
    const prefix = "Design · " + part + " · " + field + " ";
    return forPart(part).reasons.find(r => r.startsWith(prefix))?.slice(prefix.length);
  };
  React.useEffect(() => { setOpenTag(""); }, [name]);
  const start = React.useRef([0, 0]);
  const hold = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancelHold = () => { clearTimeout(hold.current); hold.current = undefined; };
  React.useEffect(() => {
    setSwaps({}); setSwapState("");
    return () => { cancelHold(); exchanging.current++; };
  }, [url, name, clip, part]);
  React.useEffect(() => {
    if (!busy && openTag && rating) stage.current?.setLit(openTag);
  }, [busy, openTag, rating]);
  React.useEffect(() => {
    if (busy || !stage.current) return;
    const on = stage.current;
    putBackSizes(on.partNames(), draft, (p, k, side) => on.stretch(p, k, side));
  }, [busy, swaps]);
  React.useEffect(()=>{
    if (!mag || busy || !stage.current || stage.current.model?.url!==url) return;
    let live=true;
    const choice=original ? {...stock,finish:assembly.finish} : assembly;
    setSwapState("Loading…");
    void stage.current.assemble(url, choice).then(ok=>{
      if (!live || !ok) return;
      setSwapState("");
      if (!original) storeAssembly(mag,assembly);
      const on = stage.current;
      if (on) putBackSizes(on.partNames(), draft, (p, k, side) => on.stretch(p, k, side), true);
    }).catch(()=>{ if(live) setSwapState("Could not load this set. Reset or choose another."); });
    return ()=>{ live=false; };
  },[mag,url,busy,assembly,original]);
  const select = (part: string) => { if(part){setSkinRate(false);setFolded(false);} setOpenTag(part); s?.setLit(part); };
  const boxes = rating && s && big ? s.tags.map((t,i,all) => {
    const split = Math.ceil(all.length/2), left = i < split, row = left ? i : i-split;
    const side = list.slice(1).find(v => (v.x < big.w/2) === left);
    const top = side && side.y < 15 ? side.h+16 : 8;
    const bottom = side && side.y >= 15 && side.y < big.h ? side.y-8 : big.h-8;
    const step = Math.min(36, (bottom-top)/split);
    return {...t, bx: left ? 8 : big.w-140, by: top + Math.max(0,(bottom-top-step*split)/2) + row*step};
  }) : [];
  React.useEffect(() => {
    if (!mag || !openTag || folded || tray === "float") return;
    const row = Array.from(box.current?.querySelectorAll<HTMLElement>("[data-held-tag]") ?? []).find(x => x.dataset.heldTag === openTag);
    const parent = row?.closest<HTMLElement>("[data-review-tray]");
    if (parent && row) parent.scrollTop += row.getBoundingClientRect().top - parent.getBoundingClientRect().top - 44;
  }, [mag, openTag, folded, tray]);
  const dock = mag && rating && openTag && room.w >= 540 ? boxes.find(b=>b.part===openTag) : undefined;
  const dockLeft=!!dock && dock.bx<10;
  const inset=mag && rating && !folded && tray === "right" ? 1 : tray === "float" && dock ? (dockLeft?-1:1) : 0;
  React.useEffect(()=>{ stage.current?.dockPart(inset); },[inset,busy]);
  const sidePane=list.slice(1).find(v=>(v.x<room.w/2)===dockLeft);
  const dockY=sidePane && sidePane.y < 15 ? sidePane.h + 20 : 8;
  const dockEnd=sidePane && sidePane.y>=15 ? sidePane.y-6 : room.h-12;
  const changed=Object.keys(assembly.parts).length;
  const fullSet=original || !changed ? mag : changed===10 && new Set(Object.values(assembly.parts)).size===1 ? Object.values(assembly.parts)[0] : undefined;
  React.useEffect(() => { stage.current?.setRating(rating); }, [rating, busy]);
  /* the checklist sits between the two top boxes; where they leave too little room it folds to a button */
  const tops = list.slice(1).filter((p) => p.y < 20), leftEdge = Math.max(8, ...tops.filter((p) => p.x < room.w / 2).map((p) => p.x + p.w + 8)), rightEdge = Math.min(room.w - 8, ...tops.filter((p) => p.x >= room.w / 2).map((p) => p.x - 8));
  const newsW = Math.min(420, rightEdge - leftEdge - (gun ? 304 : 0)), newsFits = newsW >= 200;
  const [tools,openTools]=React.useState(false);
  type Pref={hidden?:boolean; label?:string; icon?:string; pill?:boolean};
  const [custom,pref]=React.useState<Record<string,Pref>>({});
  const [assigned,assign]=React.useState("");
  React.useEffect(()=>{try{const v=JSON.parse(localStorage.getItem("held.tools.v1")||"{}");if(v&&typeof v==="object")pref(v)}catch{}},[]);
  const changeTool=(id:string,patch:Pref)=>{
    const next={...custom,[id]:{...custom[id],...patch}};
    pref(next);try{localStorage.setItem("held.tools.v1",JSON.stringify(next))}catch{}
  };
  const [choice,chooseTool]=React.useState("pose");
  const target=custom[choice]||{};
  const chip = (id: string, pressed: boolean, act: () => void, title: string, body: React.ReactNode, attrs: Record<string, string> = {})  => {
    const c=custom[id];
    if(c?.hidden)return null;
    return <button key={id} type="button" aria-pressed={pressed} title={c?.label||title} aria-label={c?.label||title} onClick={act} className="tactile" style={{ ...key, ...(pressed ? on : null), ...(c?.pill?{borderRadius:30}:{}),flexShrink:0 }} {...attrs}>{c?.icon||body}{c?.label&&<span>{c.label}</span>}</button>;
  };
  return (
    <div data-held-view={name} data-held-kind={s?.model?.kind ?? ""} data-held-now={s?.now?.id ?? ""} data-held-ready={!busy && !bad && s?.model?.url === url ? "1" : "0"} data-held-drive={s?.drive.on ? "1" : "0"} role="group" aria-label={`${label}: in your hands, by itself and on you`} onPointerDown={stop} onPointerUp={stop} onDoubleClick={stop} onWheel={stop}
      style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0, minHeight: 0, overflow: "hidden", color: INK, font: FONT, textShadow: "none", ...style }}>
      <div ref={box} tabIndex={0} data-held-room="" onKeyDown={(e) => onKey(e, true)} onKeyUp={(e) => onKey(e, false)} onBlur={() => { stage.current?.walkHeld(0); stage.current?.strafeHeld(0); }} style={{ position: "relative", flex: "1 1 0", minHeight: 0, borderRadius: 9, overflow: "hidden", background: "#0c0a1c", outline: "none" }}>
        <canvas ref={canvas} data-held-canvas="" aria-label="Click to take hold: the mouse looks, right button aims, left fires, R reloads, W walks" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", cursor: s?.drive.on ? "crosshair" : "grab", touchAction: "none" }}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
          /* the buttons go by mouse presses, not pointer ones: a left press while the right is held (fire while aimed) is a
             mousedown of its own but no new pointerdown */
          onMouseDown={(e) => {
            const p = paneAt(e); if (!p) return; box.current?.focus({ preventScroll: true });
            if (p !== "first" || p !== big?.id) return;
            if (e.button === 2) { stage.current?.aimHeld(true); return; }
            if (e.button !== 0) return;
            if (stage.current?.drive.on) stage.current.fire(); else { stage.current?.aimHeld(false); void (canvas.current?.requestPointerLock?.() as unknown as Promise<void> | undefined)?.catch?.(() => {}); }
          }}
          onMouseUp={(e) => { if (e.button === 2) stage.current?.aimHeld(false); }}
          onPointerDown={(e) => {
            const p = paneAt(e), right = e.button === 2 && rating && p === "alone";
            if (!p || (e.button !== 0 && !right)) return;
            cancelHold();
            if (!document.pointerLockElement) try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer lock */ }
            start.current = [e.clientX,e.clientY]; held.current = { p, x: e.clientX, y: e.clientY };
            if (right && big) {
              e.preventDefault(); e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              const x = 2*(e.clientX-rect.left)/big.w-1, y = 1-2*(e.clientY-rect.top)/big.h;
              hold.current = setTimeout(() => {
                held.current = null;
                const hit = stage.current?.pickPart(x,y);
                select(hit ?? ""); openTools(!hit);
              },300);
            }
          }}
          onPointerMove={(e) => {
            const h = held.current;
            if (!h || document.pointerLockElement) return;
            if (hold.current !== undefined && Math.hypot(e.clientX-start.current[0]!, e.clientY-start.current[1]!) <= 4) return;
            cancelHold();
            stage.current?.drag(h.p, e.clientX - h.x, e.clientY - h.y); h.x = e.clientX; h.y = e.clientY;
          }}
          onPointerUp={(e) => {
            cancelHold();
            const pressed = held.current; held.current = null;
            if (e.button === 2) return;
            if (!pressed || !rating || !big || Math.hypot(e.clientX-start.current[0]!, e.clientY-start.current[1]!) > 4) return;
            if (pressed.p === "first") { setRating(false); return; }
            if (pressed.p !== "alone") return;
            const rect = e.currentTarget.getBoundingClientRect();
            select(s?.pickPart(2*(e.clientX-rect.left)/big.w-1, 1-2*(e.clientY-rect.top)/big.h) ?? "");
          }} onPointerCancel={() => { cancelHold(); held.current = null; }} />
        {gun && !rating && s ? <div style={{position:"absolute",left:8,top:8,display:"flex",gap:5,alignItems:"center",background:GLASS,borderRadius:8,padding:4,zIndex:2}}>
          <button type="button" data-board-reset="" style={key} onClick={()=>{s.resetBoard();box.current?.focus({preventScroll:true});}}>{s.board.root.parent ? "Reset" : "Breakable target"}</button>
          {s.board.root.parent && <>
            <button type="button" data-board-blast="" style={key} onClick={()=>s.blastBoard()}>Blast</button>
            <span style={{padding:"0 4px"}}>{s.board.last} broken · {s.board.remaining} left</span>
            <button type="button" style={key} onClick={()=>s.clearBoard()}>Hide</button>
          </>}
        </div> : null}
        {/* the reticle: from the hip, and aimed too unless it is set to the hip only */}
        {big?.id === "first" && gun && !s?.scoped && !(reticle.hipOnly && (s?.aim ?? 0) > 0.5) ? <div data-held-reticle={design.id} style={{ position: "absolute", left: big.w / 2 - reticle.size / 2, top: big.h / 2 - reticle.size / 2, pointerEvents: "none" }}><ReticleSvg design={design} set={reticle} px={reticle.size} /></div> : null}
        {list.slice(1).map((p) => (
          <div key={p.id} data-held-pane={p.id} data-held-corner="" data-oneview-preview={p.id} style={{ position: "absolute", left: p.x, top: p.y, width: p.w, height: p.h, pointerEvents: "none", borderRadius: 8, boxShadow: "0 4px 18px rgba(0,0,0,.45)" }}>
            <span data-held-pane-name={p.id} style={{ position: "absolute", left: 6, top: 5, maxWidth: p.h < 58 ? `calc(100% - ${p.id === "third" ? 140 : 40}px)` : "calc(100% - 12px)", boxSizing: "border-box", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", padding: "1px 6px", borderRadius: 6, background: GLASS }}>{mag && p.id!=="alone" ? p.id==="first"?"1P":"3P" : NAMES[p.id]}</span>
            <button type="button" data-held-corner-move={p.id} title="Move this box to another corner" onClick={() => moveCorner(p.id === "third" ? "third" : "alone")} className="tactile" style={{ ...key, position: "absolute", right: 5, bottom: 5, height: 22, minWidth: 22, padding: "0 5px", pointerEvents: "auto", background: GLASS }}>⇄</button>
            {p.id === "third" ? <button type="button" data-held-side={s?.side ?? "front"} title="Film you from the other side" onClick={() => s?.setSide(SIDES[(SIDES.indexOf(s.side) + 1) % SIDES.length]!)} className="tactile" style={{ ...key, position: "absolute", /* its own row under the name; in a box too low for two rows, beside ⇄ with the name kept short of it */ ...(p.h < 58 ? { right: 33, maxWidth: 96 } : { left: 5, maxWidth: "calc(100% - 38px)" }), bottom: 5, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", height: 22, padding: "0 7px", pointerEvents: "auto", background: GLASS }}>{SIDE_WORDS[s?.side ?? "front"]}</button> : null}
          </div>
        ))}
        {big ? <div data-held-pane={big.id} data-held-big="" style={{ position: "absolute", left: 0, top: 0, width: big.w, height: big.h, pointerEvents: "none" }} /> : null}
        {/* what is new in this one, between the top boxes */}
        {(ticks && !rating && !s?.board.root.parent) ? (newsOpen && newsFits ? (
          <div data-held-news="" style={{ position: "absolute", left: leftEdge + (rightEdge - leftEdge - newsW) / 2, top: 8, width: newsW, maxHeight: Math.max(60, (big?.h ?? 200) * 0.45), overflowY: "auto", padding: "6px 9px", borderRadius: 9, background: GLASS, border: `1px solid ${EDGE}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}><ListChecks size={14} /><span style={{ flex: 1 }}>What is new · {ticked}/{ticks}</span><button type="button" title="Fold it away" onClick={() => setNewsOpen(false)} className="tactile" style={{ ...key, height: 20, minWidth: 20, padding: 0 }}>–</button></div>
            {news.map((n) => <label key={n} data-held-news-item="" style={{ display: "flex", gap: 6, alignItems: "flex-start", color: seen.has(n) ? DIM : INK, cursor: "pointer", fontWeight: 600, padding: "1px 0" }}><input type="checkbox" checked={seen.has(n)} onChange={() => setSeen((x) => { const y = new Set(x); if (y.has(n)) y.delete(n); else y.add(n); return y; })} />{n}</label>)}
            {newMoves.map((m) => <button key={m.id} type="button" data-held-news-move={m.id} onClick={() => { s?.once(m.id); setSeen((x) => new Set(x).add(m.id)); }} className="tactile" style={{ display: "flex", width: "100%", gap: 6, alignItems: "center", padding: "2px 0", color: seen.has(m.id) ? DIM : INK, background: "transparent", border: 0, font: FONT, cursor: "pointer", textAlign: "left" }}>{seen.has(m.id) ? "☑" : "☐"} <MoveIcon id={m.id} clip={m.clip} /> New move: {m.label} ▶</button>)}
          </div>
        ) : <button type="button" data-held-news-open="" onClick={() => setNewsOpen(true)} title="What is new in this one" className="tactile" style={{ ...key, position: "absolute", left: leftEdge + (gun ? 155 : 0), top: 8, background: GLASS }}><ListChecks size={14} />{ticked}/{ticks}</button>) : null}
        {rating && mag && <style>{`
          [data-swap]:has([data-magnum-tools]) [data-swap-letters]{display:none}
          [data-swap]:has([data-score-owner=detail]) [data-rate-rail]{display:none!important}
          [data-review-tray] {pointer-events:auto;position:absolute;z-index:13;border-radius:12px;border:1px solid #415773;background:#0b1425f7;color:#e3ebfa;padding:7px;box-sizing:border-box;overscroll-behavior:contain;overflow:auto;scrollbar-width:thin}
          [data-review-tray=right] {right:6px;top:6px;bottom:6px;width:226px}
          [data-review-tray=bottom] {left:6px;right:6px;bottom:6px;max-height:45%}
          [data-review-tray=float] {position:static;pointer-events:none;border:0;background:none;box-shadow:none;padding:0}
          [data-review-tray] [data-held-tag]{pointer-events:auto}
          [data-review-tray]:not([data-review-tray=float]) [data-magnum-tools],
          [data-review-tray]:not([data-review-tray=float]) [data-held-tag],
          [data-review-tray]:not([data-review-tray=float]) [data-held-tag-scale] {position:static!important;transform:none!important;width:100%!important;margin:3px 0;max-height:none!important}
          [data-review-tray=bottom] [data-held-tag] {display:inline-block;width:auto!important;vertical-align:top}
          [data-review-tray] [data-held-tag-scale] {min-width:0}
          [data-review-tray] [data-held-tag-scale] :is(select,input,button){min-width:0;max-width:100%}
          [data-review-tray][data-folded=yes]{inset:6px 6px auto auto;width:auto;height:auto;max-height:none}
          [data-review-tray][data-folded=yes] [data-held-tag],
          [data-review-tray][data-folded=yes] [data-magnum-tools]{display:none!important}
          [data-review-tray=float] [data-tray-head]{position:absolute;left:6px;bottom:5px;z-index:15}
          [data-review-tray] [data-tray-head]{pointer-events:auto;display:flex;gap:4px;justify-content:space-between;position:sticky;top:0;z-index:16;background:#0d1c30;padding:3px;border-radius:6px}
          [data-magnum-tools] option{color:#eee;background:#182636}
          [data-magnum-parts] button[aria-pressed=true],[data-held-view]:has([data-magnum-tools]) [data-held-tag-score][aria-pressed=true]{color:#06222b!important;background:#74ead8!important}
        `}</style>}
        <div data-review-tray={rating && mag ? tray : undefined} data-folded={folded ? "yes" : "no"}
          data-score-owner={rating && mag ? (!folded && (openTag || skinRate) ? "detail" : "round") : undefined}
          style={rating && mag ? undefined : {display:"contents"}}>
        {rating && mag && <div data-tray-head="">
          <LayoutChoice/>
          <button type="button" style={{...key,background:"#233950"}} aria-expanded={!folded} onClick={() => setFolded(v=>!v)}>{folded ? "Edit parts" : "Fold"}</button>
        </div>}
        {rating && mag && <div data-magnum-tools="" style={{position:"absolute",zIndex:10,top:6,left:"50%",transform:"translateX(-50%)",width:"min(53%,390px)",display:"flex",justifyContent:"center",alignItems:"center",gap:4,flexWrap:"wrap",pointerEvents:"auto"}}>
          <select aria-label="Complete Magnum set" title="Load all ten parts together. Keeps the selected finish." style={{...key,background:"#152236",fontSize:12,maxWidth:120}}
            value={fullSet && designs.includes(fullSet)?fullSet:"mixed"}
            onChange={e=>{
              const id=e.target.value;
              if(!designs.includes(id))return;
              const parts=id===mag?{}:Object.fromEntries((stage.current?.partNames()??[]).map(p=>[p,id]));
              setOriginal(false);setAssembly({...assembly,parts});
            }}>
            {designs.map(id=><option key={id} value={id}>{caption(id)}</option>)}<option value="mixed" disabled>Custom mix</option>
          </select>
          <select aria-label="Magnum skin" style={{...key,background:"#152236",fontSize:12}} value={assembly.finish} onChange={e=>setAssembly({...assembly,finish:Number(e.target.value)})}>
            {finishes.map((title,i)=><option key={i} value={i}>{title}</option>)}
          </select>
          <button type="button" style={{...key,background:GLASS}} onClick={()=>{select("");setSkinRate(!skinRate)}}>★ Skin {forPart("Skin").parts.Skin??""}</button>
          <button type="button" data-magnum-compare="" disabled={!Object.keys(assembly.parts).length} style={{...key,background:GLASS,opacity:Object.keys(assembly.parts).length?1:.55}} onClick={()=>setOriginal(!original)}>{original?"Show mix":"Original"}</button>
          <button type="button" title="Reset attachments, keep skin" style={{...key,background:GLASS}} onClick={()=>{setOriginal(false);setAssembly({...assembly,parts:{}})}}>Reset</button>
          <div data-magnum-target="" style={{flexBasis:"100%",textAlign:"center",fontSize:11,color:"#d5e5fa"}}>
            {openTag ? "Scoring "+openTag+" only · "+partVersion(openTag) : skinRate ? "Scoring "+finishes[assembly.finish]+" skin only" : !original && changed ? "Viewing "+(fullSet?donorLabel(fullSet):"your mix")+" · Whole score goes to "+caption(mag) : "Scoring "+caption(mag)+" · "+(mag.endsWith("_v3")?"03":"02")}
          </div>
          {skinRate && <div style={{display:"flex",gap:2,flexWrap:"wrap",justifyContent:"center"}}>{Array.from({length:10},(_,i)=><button type="button" data-magnum-skin-score={i+1} key={i} style={{...key,background:GLASS,...(forPart("Skin").parts.Skin===i+1?on:{})}} onClick={()=>rate("Skin",i+1)}>{i+1}</button>)}</div>}
          {swapState && <small role="status" style={{background:GLASS,color:CYAN,padding:4}}>{swapState}</small>}
        </div>}
        {/* the parts' boxes: 1 to 10 each, take one off */}

        {rating ? boxes.map((b) => {
          const t = b, own = forPart(b.part).parts[b.part], from = !mag && !partVersions && !variant && own == null ? carried(crossed, b.part, t.sig) : null, n = own ?? from ?? undefined, open = openTag === b.part, fresh = isNew(b.part), lit = s?.lit === b.part;
          const canSwap = (onSwapPart && partVersions?.[b.part]) || (sibling && !t.off && b.part !== "Hammer");
          const shownVersion = partVersion(b.part) || variant;
          const swapTo = onSwapPart ? (shownVersion?.startsWith("v4") ? "v3" : "v4") : swaps[b.part] ? variant : sibling;
          const colour = n == null ? (fresh ? CYAN : EDGE) : n >= 7 ? "#4ff08f" : n >= 4 ? "#ffd479" : "#ff7b7b";
          return (
            <div key={b.part} data-held-tag={b.part} data-held-tag-new={fresh ? "1" : "0"} data-held-tag-carried={from != null ? String(from) : ""} style={{ position: "absolute", left: 0, top: 0, transform: `translate(${b.bx}px,${b.by}px)`, width: 132, zIndex: open ? 12 : 2 }}>
              <button type="button" data-held-tag-open={b.part} aria-pressed={lit} title={`${b.part}: press to light it on the gun and score it${from != null ? ` (your ${from} from another option)` : ""}`} onClick={() => { const v = open ? "" : b.part; select(v); }} className="tactile" style={{ ...key, width: "100%", height: 26, justifyContent: "space-between", background: lit ? "rgba(61,139,255,.35)" : GLASS, borderColor: lit ? "#3d8bff" : colour, opacity: t.off ? 0.6 : 1 }}>
                <span>{fresh && !mag ? <b style={{ color: CYAN }}>New </b> : null}{b.part}{shownVersion && <small style={{color:CYAN}}> {mag ? shownVersion.replace("Regent","Reg").replace("Relay","Rel").replace("Dustfall","Dst") : shownVersion.split(" ")[0]}</small>}{draft(b.part,"Delete") ? " ×" : ""}{t.off ? " (off)" : ""}</span><span style={{ color: colour === EDGE ? DIM : colour, fontStyle: from != null ? "italic" : "normal" }}>{n ?? "rate"}</span>
              </button>
              {open ? <div data-held-tag-scale={b.part} style={{ position: "absolute", top: dock ? dockY-b.by : Math.max(6-b.by, Math.min(0, room.h-b.by-358)), left: dock ? (dockLeft?0:-80) : room.w < 540 ? (room.w-Math.min(256,room.w-14))/2-b.bx : b.bx < 10 ? 138 : -262, width: dock?212:Math.min(256,room.w-14), boxSizing:"border-box", maxHeight:dock?Math.max(108,dockEnd-dockY):Math.min(350,room.h-12), overflowY:"auto", padding:10, borderRadius:12, background: "rgba(10,8,26,.95)", border: `1px solid ${EDGE}`, display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 3 }}>
                <div style={{gridColumn:"1 / 6",display:"flex",justifyContent:"space-between",alignItems:"center",gap:4}}><b>{b.part} · {shownVersion} {n??"–"}/10</b><div style={{display:"flex",gap:4}}><button type="button" title="Undo last part edit (Ctrl+Z)" disabled={!undoStack.current.length} style={{...key,height:24,opacity:undoStack.current.length?1:0.45}} onClick={runUndo}>↺ Undo</button><button type="button" style={{...key,height:24}} onClick={()=>{setOpenTag("");s?.setLit("")}}>Done</button></div></div>
                {n==null&&<small style={{gridColumn:"1 / 6",color:"#b4defa"}}>1–9 to rate · 0 for 10 · Ctrl+Z to undo</small>}
                {mag && <div data-magnum-parts={b.part} style={{gridColumn:"1 / 6",display:"grid",gridTemplateColumns:"1fr repeat(3,38px)",alignItems:"center",gap:3}}>
                  <div style={{gridColumn:"1 / 5",display:"flex",alignItems:"center",gap:4}}><small>Parts from</small>
                    {[2,3].map(n=><button type="button" key={n} data-magnum-revision={n} aria-pressed={donorRev===n} style={{...key,height:21,fontSize:11}} onClick={()=>setDonorRev(n)}>0{n}</button>)}
                  </div>
                  {series.map((family,i)=><React.Fragment key={family}>
                    <strong style={{fontSize:11}}>{family}</strong>
                    {modelSets.slice(i*3,i*3+3).map((base,j)=>{
                      const id=donorRev===3?base+"_v3":base;
                      const active=((!original && assembly.parts[b.part])||mag)===id;
                      const score=ratesOf(ratings,id===mag?q:name+"#part:"+b.part+":"+donorLabel(id),opt).parts[b.part];
                      return <button key={id} type="button" data-magnum-donor={id} aria-pressed={active} title={caption(id)+" · "+b.part} style={{...key,height:24,padding:"0 3px",fontSize:11,...(active?on:{})}} onClick={()=>{
                        const parts={...assembly.parts};
                        if(id===mag)delete parts[b.part];else parts[b.part]=id;
                        setOriginal(false);setAssembly({...assembly,parts});
                      }}>{"ABC"[j]}{score?" "+score:""}</button>
                    })}
                  </React.Fragment>)}
                </div>}
                {canSwap && <button type="button" data-held-swap={b.part} style={{...key,gridColumn:"1 / 6",height:26,color:CYAN}} disabled={busy || swapState==="Loading…"} onClick={()=>void changePart(b.part)}>⇄ Swap to {swapTo}</button>}
                {sibling && swapState && <small role="status" style={{gridColumn:"1 / 6"}}>{swapState}</small>}
                {b.part==="Inlay" && (shownVersion==="laurel" || shownVersion==="north") && <small style={{gridColumn:"1 / 6",color:"#ffda8a"}}>{shownVersion==="laurel"?"Brass laurel":"Silver compass"} · side plate above trigger</small>}
                {Array.from({ length: 10 }, (_, i) => i + 1).map((k) => <button key={k} type="button" data-held-tag-score={k} aria-pressed={n === k} onClick={() => { rate(b.part, k); }} className="tactile" style={{ ...key, height: 22, minWidth: 0, padding: 0, ...(n === k ? on : null) }}>{k}</button>)}
                <div style={{ gridColumn: "1 / 6", display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
                  {([
                    ["Stretch", "Length", "length"],
                    ["Thick", "Thickness", "thickness"],
                    ["Tall", "Height", "height"],
                  ] as const).map(([field, lbl, dim]) => (
                    <label key={field} style={{ display: "flex", flexDirection: "column", gap: 2, fontSize: 10.5 }}>
                      <span>{lbl} {draft(b.part, field) ?? "100%"}</span>
                      <input type="range" aria-label={lbl} min="25" max="220" value={parseInt(draft(b.part, field) ?? "100")} style={{ width: "100%" }} onPointerDown={() => {
                        const prevRaw = draft(b.part, field) ?? "";
                        const prevVal = parseInt(prevRaw || "100");
                        pushUndo(() => { s?.stretch(b.part, prevVal, dim); request(b.part, field, prevRaw); });
                      }} onChange={e => {
                        const value = e.currentTarget.value;
                        s?.stretch(b.part, Number(value), dim); request(b.part, field, value === "100" ? "" : value + "%");
                      }} />
                    </label>
                  ))}
                </div>
                <label style={{gridColumn:"1 / 6"}}>New versions <select aria-label="New versions" style={{background:"#252339"}} value={draft(b.part,"Versions") ?? ""} onChange={e => request(b.part,"Versions",e.target.value)}>
                  <option value="">—</option>{[1,2,3,4,5,6,7,8,9,10].map(i => <option key={i}>{i}</option>)}
                </select></label>
                <button type="button" style={{...key,gridColumn:"1 / 6",height:23}} onClick={() => request(b.part,"Delete",draft(b.part,"Delete") ? "" : "requested")}>{draft(b.part,"Delete") ? "Undo deletion mark" : "Mark for deletion"}</button>
                <div style={{gridColumn:"1 / 6",display:"flex",gap:4,flexWrap:"wrap"}}>
                 {["Shape","Finish","Motion","Fit"].map(reason=><button key={reason} type="button" aria-pressed={!!draft(b.part,reason)} style={{...key,height:25,fontSize:11,...(draft(b.part,reason)?on:{})}} onClick={()=>request(b.part,reason,draft(b.part,reason)?"":"review")}>{reason}</button>)}
                </div>
                {["Why","Attachment"].map(field=><input key={field} placeholder={field==="Why"?"Why this score?":"New attachment or change…"} aria-label={field+" for "+b.part} style={{gridColumn:"1 / 6",minWidth:0,padding:6,color:"white",background:"#203047",borderRadius:5,border:"1px solid #425472"}} value={draft(b.part,field)??""} onKeyDown={e=>e.stopPropagation()} onChange={e=>request(b.part,field,e.target.value)}/>)}
                {t.group ? <button type="button" data-held-tag-off={b.part} onClick={() => setOff(url, t.group!, !t.off)} className="tactile" style={{ ...key, gridColumn: "1 / 6", height: 22 }}>{t.off ? "Put it back on" : "Take it off"}</button> : null}
              </div> : null}
            </div>
          );
        }) : null}
        </div>
        {bar && bar.takes.length > 1 && big ? <Hotbar bar={bar} w={big.w} /> : null}
        {reticleOpen ? <ReticleMenu style={{ position: "absolute", right: 8, bottom: 8, maxHeight: "calc(100% - 16px)", zIndex: 4 }} /> : null}
        {tools&&<div data-animation-module="" onKeyDown={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()} style={{position:"absolute",bottom:8,left:8,width:324,maxWidth:"95%",maxHeight:"90%",overflowY:"auto",background:"#101b2cf7",border:"1px solid #57728b",color:"white",padding:12,borderRadius:12,zIndex:16,boxSizing:"border-box"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><strong>Animations</strong><button type="button" style={key} onClick={()=>openTools(false)}>Done</button></div>
          <div style={{display:"flex",flexWrap:"wrap",gap:5,marginBlock:10}}>{(s?.moves??[]).map(m=><button key={m.id} type="button" data-animation-choice={m.id} style={{...key,...(assigned===m.id?on:{})}} onClick={()=>{assign(m.id);s?.go(m.id,true)}}>{m.label}</button>)}</div>
          {assigned&&<label>New versions <input type="number" min={0} max={10} style={{background:"#2d3b51",width:50}} value={draft(assigned,"Clips")||0} onChange={e=>request(assigned,"Clips",String(Math.max(0,Math.min(10,Number(e.target.value)))))} /></label>}
          <p style={{marginBlock:8}}>Customize a control</p>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6}}>
          <select aria-label="Control" style={{background:"#263750",padding:4}} value={choice} onChange={e=>chooseTool(e.target.value)}>{Array.from(new Set(["pose","rate","tune","night","skins","reticle","cams","rt","pause","all",...(s?.moves??[]).map(m=>m.id)])).map(k=><option key={k}>{k}</option>)}</select>
          <input aria-label="New name" placeholder="New name" style={{background:"#263750",minWidth:0,padding:5}} maxLength={18} value={target.label??""} onChange={e=>changeTool(choice,{label:e.target.value})}/>
          <select aria-label="Icon" style={{background:"#263750",padding:4}} value={target.icon??""} onChange={e=>changeTool(choice,{icon:e.target.value})}><option value="">Original icon</option>{["✦","◉","▶","◆","✋","◎","↔"].map(i=><option key={i}>{i}</option>)}</select>
          <button type="button" style={key} onClick={()=>changeTool(choice,{pill:!target.pill})}>{target.pill?"Rounded":"Square"}</button>
          <button type="button" style={key} onClick={()=>changeTool(choice,{hidden:!target.hidden})}>{target.hidden?"Restore button":"Hide button"}</button>
          <button type="button" style={key} onClick={()=>changeTool(choice,{label:"",icon:"",hidden:false,pill:false})}>Reset</button></div>
        </div>}
        {poseOpen && gun && s && !rating ? <PoseControls stage={s} close={() => setPoseOpen(false)} /> : null}
        {tuneOpen && gun && s?.model ? <GunTune url={s.model.url} name={label} onClose={() => setTuneOpen(false)} style={{ position: "absolute", right: 8, bottom: 8, zIndex: 4 }} /> : null}
        {/* 🎛 SANDGUN3 (note 166: "which i should be indicated"): whether the ray-traced look is on, always in sight */}
        <span data-held-rt-badge={rt ? "1" : "0"} title={rt ? "Ray-traced look: on" : "Ray-traced look: off (RT below)"} style={{ position: "absolute", right: 8, top: 8, visibility: rating ? "hidden" : "visible", padding: "2px 7px", borderRadius: 7, background: GLASS, color: rt ? "#4ff08f" : DIM, pointerEvents: "none", display: "inline-flex", alignItems: "center", gap: 5 }}><span aria-hidden style={{ width: 7, height: 7, borderRadius: 4, background: rt ? "#4ff08f" : "#6b7280" }} />RT {rt ? "on" : "off"}</span>
        {!s?.drive.on && !busy && !bad && big?.id === "first" ? <span data-held-hint="" style={{ position: "absolute", left: "50%", bottom: 8, transform: "translateX(-50%)", padding: "3px 9px", borderRadius: 7, background: GLASS, color: DIM, whiteSpace: "nowrap", pointerEvents: "none", maxWidth: Math.max(0, big.w - 12), overflow: "hidden", textOverflow: "ellipsis" }}>{big.w >= 760 ? "Click to take hold · right button aims · left fires · R reload · I inspect · WASD walk · F light · N laser" : big.w >= 495 ? "Click to hold · Right aim · Left fire · R reload · WASD walk" : "Click to hold"}{bar && bar.takes.length > 1 ? " · Q next" : ""} · Esc release</span> : null}
        {locked ? <span style={{ position: "absolute", left: "50%", bottom: 8, transform: "translateX(-50%)", padding: "2px 8px", borderRadius: 7, background: GLASS, color: DIM, pointerEvents: "none" }}>Esc lets go of the mouse</span> : null}
        {bad || busy ? <span role="status" data-held-said="" style={{ position: "absolute", left: 10, bottom: 8, padding: "3px 9px", borderRadius: 7, background: "rgba(10,8,26,.85)", color: bad ? "#ffc9c9" : DIM }}>{bad || "Opening…"}</span> : null}
      </div>
      <div data-held-foot="" style={{ flex: "none", minWidth: 0, width: "100%", maxHeight: "45%", overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ flex: "none", minHeight: ROW, display: "flex", flexWrap: "wrap", rowGap: 4, columnGap: 6, alignItems: "center", minWidth: 0 }}>
          <button type="button" data-animations-button="" aria-expanded={tools} style={{...key,flexShrink:0,...(tools?on:{})}} onClick={()=>{openTools(!tools);setOpenTag("");setPoseOpen(false)}}>▶ Animations</button>
          <div data-held-moves="" style={{ display: "flex", gap: 4, alignItems: "center", overflowX: "auto", scrollbarWidth: "none", minWidth: 0, flex: "1 1 220px" }}>
            {chip("pause", false, () => s?.pause(!s.paused), s?.paused ? "Go on" : "Hold still", s?.paused ? <Play size={14} /> : <Pause size={14} />, { "data-held-pause": "" })}
            {chip("all", !!s?.touring, () => s?.all(), "Every move, one after the other", <Repeat size={14} />, { "data-held-all": "" })}
            {(s?.moves ?? []).map((m) => chip(m.id, !s!.touring && s!.now?.id === m.id, () => s!.go(m.id, true), (m.walk || m.id === "aim") && m.clip === s?.moves[0]?.clip ? m.label + " · movement generated in Builder" : m.clip ? `${m.label}: its own move (${m.clip})` : m.label, <MoveIcon id={m.id} clip={m.clip} />, { "data-held-move": m.id }))}
            {slots.length ? <span style={{ width: 1, height: 20, background: EDGE, flex: "none" }} /> : null}
            {slots.map((p) => chip(`part:${p.group}`, p.on, () => setOff(url, p.group, p.on), `${p.kind}: ${p.on ? "on the gun (a press takes it off)" : "off (a press puts it back)"}`, <span style={{ textDecoration: p.on ? "none" : "line-through" }}>{p.kind}</span>, { "data-held-part": p.group }))}
          </div>
        </div>
        <div style={{ display: "flex", flex: "none", alignItems: "center", gap: 6, minWidth: 0 }}>
          {gun ? chip("reticle", reticleOpen, () => { setPoseOpen(false); setReticleOpen(!reticleOpen); setTuneOpen(false); }, "Your reticle", <Crosshair size={14} />, { "data-held-reticle-open": "" }) : null}
          <div data-held-tools="" style={{ display: "flex", gap: 6, alignItems: "center", flex: "1 1 auto", minWidth: 0, overflowX: "auto", scrollbarWidth: "thin", paddingBlock: 2 }}>
            {chip("night", !!s?.night, () => s?.setNight(!s.night), s?.night ? "Day" : "Night (to see a light)", <Moon size={14} />, { "data-held-night": "" })}
            {s?.worn?.light ? chip("lamp", !!s.lampOn, () => s.setLamp(!s.lampOn), "The gun's light (F)", <Sun size={14} />, { "data-held-lamp": "" }) : null}
            {s?.hasLaser ? chip("laser", !!s.laserOn, () => s.setLaser(!s.laserOn), "The laser's dot (N)", <Zap size={14} />, { "data-held-laser": "" }) : null}
            {gun && !rating ? chip("pose", poseOpen, () => { setPoseOpen(!poseOpen); setReticleOpen(false); setTuneOpen(false); }, "Adjust how you hold the gun", <span style={{ padding: "0 4px" }}>Pose</span>, { "data-held-pose": "" }) : null}
            {gun && <HandToggle />}
            {gun ? chip("tune", tuneOpen, () => { setPoseOpen(false); setTuneOpen(!tuneOpen); setReticleOpen(false); }, "This gun's own numbers: damage, bullets, reload, fire rate, kick, loudness", <SlidersHorizontal size={14} />, { "data-held-tune-open": "" }) : null}
            {chip("rt", rt, () => { const v = !rt; setRt(v); try { localStorage.setItem(RT_KEY, JSON.stringify({ on: v })); } catch { /* full */ } }, rt ? "Ray-traced look is on: soft sun shadows, mirror water, lava light (made with the renderer's lights, not full path tracing). Press: off" : "Ray-traced look is off. Press: soft sun shadows, mirror water, lava light", <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><span aria-hidden style={{ width: 7, height: 7, borderRadius: 4, background: rt ? "#4ff08f" : "#6b7280" }} />RT</span>, { "data-held-rt": rt ? "1" : "0" })}
            {rating ? chip("cams", cams, () => setCams(!cams), cams ? "Fold the shooting and third-person boxes away" : "Show the shooting and third-person views in the corners", <Video size={14} />, { "data-oneview-cams": cams ? "on" : "off" }) : null}
            {chip("rate", rating, () => setRating(!rating), rating ? "Back to your hands" : "Rate each part (the gun by itself, big)", <span>{rating ? "Test" : "Design"}</span>, { "data-held-rate": "", ...(rating ? { "data-held-play": "" } : {}) })}
            {chip("skins", skinsOpen, () => { const v = !skinsOpen; setSkinsOpen(v); try { localStorage.setItem(SKINS_KEY, JSON.stringify({ open: v })); } catch { /* full */ } }, "The skin you wear", <Shirt size={14} />, { "data-held-skins-open": "" })}
            {rating && <button type="button" style={key} title="Copy a link with this terrain seed" onClick={() => { const u = new URL(location.href); u.searchParams.set("seed",String(builderSeed)); void navigator.clipboard.writeText(u.href).catch(() => {}); }}>Seed {builderSeed}</button>}
            {onPlay ? <button type="button" data-held-sandbox="" title="Open the separate sandbox" onClick={onPlay} className="tactile" style={{ ...key, color: "#06210f", background: "#4ff08f", border: 0 }}><Gamepad2 size={15} />{gun ? "Sandbox" : playWords}</button> : null}
          </div>
        </div>
        {skinsOpen ? <div data-held-skins="" role="group" aria-label="The skin you wear" style={{ flex: "none", height: SKIN_ROW, display: "flex", gap: 4, alignItems: "center", overflowX: "auto", scrollbarWidth: "thin", minWidth: 0 }}>
          <span style={{ color: DIM, flex: "none" }}>Skin</span>
          {skins.map((l) => <button key={l.id} type="button" data-held-skin={l.id} aria-pressed={worn === l.id} aria-label={l.name} title={l.name} onClick={() => { setWorn(l.id); s?.wake(); }} className="tactile" style={{ flex: "none", padding: 1, borderRadius: 7, cursor: "pointer", background: "transparent", border: `2px solid ${worn === l.id ? CYAN : "transparent"}` }}><Head src={l.src} size={24} /></button>)}
          <a data-held-paint="" href="/builder/skins" target="_blank" rel="noreferrer" title="Paint your own in the skin editor" style={{ ...key, textDecoration: "none" }}>+ Paint one</a>
        </div> : null}
      </div>
    </div>
  );
}
