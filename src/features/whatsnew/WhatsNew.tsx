"use client";
import { Button } from "@/core/ui";
import * as React from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { VOID } from "@/core/ui/void";
import { useStudio } from "@/features/studio/board/store";
import { useWorkspacePages } from "@/core/shell/workspacePages";
import { onScreen, WHATS_NEW } from "./registry";
import { autoAllowed, useWhatsNew } from "./store";
import { MERGE_CARD_EVENT, updatesLabel } from "./summary";
import { INSPECTOR_ROUTES, shouldFoldNewsNow, useFoldForPanel, useNewsSpot } from "./corner";
export const builderRoute=(path:string)=>path==="/"||path==="/home"||/^\/(builder|studio)(?:\/|$)/.test(path);

const TIP_W = 300;
const TIP_H = 92;
const GAP = 10;
const LOOK_MS = 500;

interface Lit { id: string; text: string; box: DOMRect }

function overlaps(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** Where the picked part is drawn on the board, if anything is picked. */
function pickedBoxes(): DOMRect[] {
  const ids = (useStudio.getState() as { selection?: string[] }).selection ?? [];
  const out: DOMRect[] = [];
  for (const id of ids) {
    try {
      const el = document.querySelector(`[data-node-id="${CSS.escape(id)}"]`);
      if (el) out.push(el.getBoundingClientRect());
    } catch { /* not drawn */ }
  }
  return out;
}

/** Beside the control (below, above, right, left), clear of the picked part; the first that fits. */
function placeTip(box: DOMRect, avoid: DOMRect[]): { x: number; y: number } {
  const vw = window.innerWidth, vh = window.innerHeight;
  const clamp = (x: number, y: number) => ({ x: Math.max(8, Math.min(vw - TIP_W - 8, x)), y: Math.max(8, Math.min(vh - TIP_H - 8, y)) });
  const tries = [
    clamp(box.left, box.bottom + GAP),
    clamp(box.left, box.top - GAP - TIP_H),
    clamp(box.right + GAP, box.top),
    clamp(box.left - GAP - TIP_W, box.top),
    clamp(8, vh - TIP_H - 8),
    clamp(vw - TIP_W - 8, vh - TIP_H - 8),
  ];
  const clear = (p: { x: number; y: number }) => {
    const r = new DOMRect(p.x, p.y, TIP_W, TIP_H);
    return !overlaps(r, box) && avoid.every((a) => !overlaps(r, a));
  };
  return tries.find(clear) ?? tries.find((p) => avoid.every((a) => !overlaps(new DOMRect(p.x, p.y, TIP_W, TIP_H), a))) ?? tries[0]!;
}

export function WhatsNew() {
  const path = usePathname() ?? "";
  const workspaceActive = useWorkspacePages((s) => (s.shown ? s.active : null));
  const queue = useWhatsNew((s) => s.queue);
  const done = useWhatsNew((s) => s.done);
  const [lit, setLit] = React.useState<Lit[]>([]);
  const [avoid, setAvoid] = React.useState<DOMRect[]>([]);

  /* The first open of the Builder on this browser after an update: whatever it has not seen. */
  const builder = builderRoute(path);
  const replay=useWhatsNew(s=>s.replay);
  const [open,expand]=React.useState(false);
  const [selected,select]=React.useState("");
  /* ✨ W23 SUMMARY: while the merge card (the full "What's New (N updates)" list) is up, this smaller list waits: they shared one corner. */
  const [mergeUp,setMergeUp]=React.useState(false);
  React.useEffect(()=>{const on=(e:Event)=>setMergeUp(!!(e as CustomEvent<boolean>).detail);/* C123: mounted again (/builder to /home) while that card is up: its event has already gone by */setMergeUp(!!document.querySelector("[data-merge-news]"));window.addEventListener(MERGE_CARD_EVENT,on);return()=>window.removeEventListener(MERGE_CARD_EVENT,on);},[]);
  const remaining=WHATS_NEW.filter(e=>queue.includes(e.id)&&!done.includes(e.id));
  const active=(builder||replay&&!/^\/(phone|api)(\/|$)/.test(path))&&remaining.length>0&&(!mergeUp||replay);
  const corner=React.useRef<HTMLElement>(null);
  const spot=useNewsSpot(corner,active,open?"list":"pill");
  React.useEffect(() => {
    if (!builder || !autoAllowed()) return;
    const t = window.setTimeout(() => { if(!useWhatsNew.getState().replay) useWhatsNew.getState().startNew(); }, 1500);
    return () => window.clearTimeout(t);
  }, [builder]);

  /* While a run is on, look at the screen again and again: a panel that opens brings its entries. */
  React.useEffect(() => {
    if (!active || (!open && !selected)) { setLit([]); return; }
    const look = () => {
      const now: Lit[] = [];
      for (const e of WHATS_NEW) {
        if (!queue.includes(e.id) || done.includes(e.id)) continue;
        const el = onScreen(e);
        if (el) now.push({ id: e.id, text: e.text, box: el.getBoundingClientRect() });
      }
      setLit((was) => (JSON.stringify(was) === JSON.stringify(now) ? was : now));
      const boxes=pickedBoxes();
      setAvoid(old=>JSON.stringify(old)===JSON.stringify(boxes)?old:boxes);
    };
    look();
    const t = window.setInterval(look, LOOK_MS);
    window.addEventListener("scroll", look, true);
    window.addEventListener("resize", look);
    return () => { window.clearInterval(t); window.removeEventListener("scroll", look, true); window.removeEventListener("resize", look); };
  }, [queue, done, active, open, selected]);
  React.useEffect(()=>{expand(!!queue.length&&(replay||!shouldFoldNewsNow(path,workspaceActive)));select("")},[queue,replay,path,workspaceActive]);
  React.useEffect(()=>{if(workspaceActive&&INSPECTOR_ROUTES.test(workspaceActive)&&!replay){expand(false);select("")}},[workspaceActive,replay]);
  useFoldForPanel(active,()=>{expand(false);select("")});

  const now = lit.find(l=>l.id===selected)??(selected?undefined:lit[0]);
  if (!active || typeof document === "undefined") return null;
  const at = now && placeTip(now.box, [...avoid,new DOMRect(window.innerWidth-352,window.innerHeight*0.58-140,352,window.innerHeight*0.42+140)]);
  const k = done.length + 1;
  const n = done.length + lit.length;
  const s = useWhatsNew.getState();
  const btn = "tactile rounded px-1.5 py-0.5 font-medium";

  return createPortal(
    <>
      <aside ref={corner} data-corner-avoid="" className="fixed z-[110] flex max-w-[92vw] flex-col items-end gap-2 text-large text-fg" style={spot} data-markup-pass="">
        {open && <section className="flex min-h-0 w-80 max-w-full flex-col gap-2 overflow-y-auto rounded-xl border border-border bg-panel p-3 shadow-xl">
          <header className="border-b border-border pb-2">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">✨ What&apos;s New</h2>
              <span className="rounded-full bg-accent-soft px-2 py-0.5 text-plain font-semibold text-accent">{remaining.length} {replay?"left":"unread"}</span>
            </div>
            <p className="text-plain text-fg-muted">Latest Builder updates</p>
          </header>
          <div className="max-h-[42vh] space-y-1 overflow-auto">
            {remaining.map(e=><Button size="xs" key={e.id} variant={selected===e.id?"subtle":"outline"} className={`h-auto! w-full justify-start whitespace-normal! p-2! text-left${selected===e.id?" border-accent! ring-1 ring-accent":""}`} onClick={()=>select(e.id)}>
              <span aria-hidden className="mr-1 shrink-0">{/chat|note|agent/.test(e.id)?"💬":/gun|mob|block|view|game/.test(e.id)?"🎮":/usage|graph/.test(e.id)?"📊":/setting|control/.test(e.id)?"⚙️":"✨"}</span>
              {e.text}{selected===e.id&&!now?" · Control currently off screen":""}
            </Button>)}
          </div>
          <div className="flex justify-between">
            <Button size="xs" onClick={()=>s.dismiss(remaining.map(e=>e.id))}>{replay?"End replay":"Mark all seen"}</Button>
            <Button size="xs" variant="ghost" onClick={()=>{expand(false);select("")}}>Hide</Button>
          </div>
        </section>}
        {!open && <Button size="xs" variant="primary" data-whatsnew-summary={remaining.length} aria-expanded={open} className="rounded-full shadow-lg" onClick={()=>{expand(true);select("")}}>✨ {updatesLabel(remaining.length)}</Button>}
      </aside>
      {open && lit.filter(l=>!selected||l.id===selected).map((l, i) => (
        <div
          key={l.id}
          data-whatsnew-ring={l.id}
          aria-hidden
          className="pointer-events-none fixed z-[95] rounded-md"
          style={{
            left: l.box.left - 3, top: l.box.top - 3, width: l.box.width + 6, height: l.box.height + 6,
            outline: `2px solid var(--accent)`,
            boxShadow: i === 0 ? "0 0 0 4px color-mix(in oklch, var(--accent) 30%, transparent)" : undefined,
            opacity: i === 0 ? 1 : 0.6,
          }}
        />
      ))}
      {open && now && at && <div
        data-whatsnew-tip={now.id}
        role="status"
        className="fixed z-[96] flex flex-col gap-1.5 rounded-md border p-2 text-small"
        style={{ left: at.x, top: at.y, width: TIP_W, background: VOID.face, borderColor: VOID.rim, color: VOID.text, boxShadow: VOID.drop, pointerEvents: "auto" }}
      >
        <span data-whatsnew-text="">New: {now.text} · {k} of {n}</span>
        <span className="flex items-center gap-1">
          <button type="button" data-whatsnew-next="" className={btn} style={{ background: "var(--accent)", color: "var(--accent-fg)" }} onClick={() => {select("");s.next(now.id)}}>
            {lit.length > 1 ? "Next" : "Done"}
          </button>
          <button type="button" data-whatsnew-dismiss="" className={btn} style={{ color: VOID.text }} onClick={() => {for(const l of lit)s.next(l.id);expand(false);select("")}}>
            Dismiss
          </button>
          <span className="flex-1" />
          <button type="button" data-whatsnew-never="" className={btn} style={{ color: VOID.muted }} onClick={() => s.never()}>
            Don&apos;t show again
          </button>
        </span>
      </div>}
    </>,
    document.body,
  );
}
