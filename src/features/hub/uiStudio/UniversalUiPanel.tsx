"use client";

import { useRef, useState, type PointerEvent } from "react";
import { Copy, Download, GripHorizontal, Redo2, Undo2, X } from "lucide-react";
import { Button, Input, Select, Slider, Switch, Textarea } from "@/core/ui";
import type { UiLayoutDoc, UiWidget, UiWidgetKind, UiPinAnchor } from "./types";
import * as ui from "./universalUi";

const sources = ["Minecraft Java", "HTML & CSS", "Game or UMG JSON", "Presets"];
const readers = [ui.importMinecraftJavaScreen, ui.importHtmlCssUi, ui.importGenericUiJson];
const options = (values: string[]) => values.map(value => ({ value, label: value.replaceAll("_", " ") }));
const pct = (n: number) => n * 100 + "%";
const row = "flex flex-wrap items-center gap-1.5";
const empty = { x: [] as number[], y: [] as number[] };

type Props = { onClose: () => void; initialDoc?: UiLayoutDoc | null };

export function UniversalUiPanel({ onClose, initialDoc }: Props) {
  const [history, setHistory] = useState(() => ui.createHistory(initialDoc ?? ui.presetDoc("pause_menu")!));
  const [selected, select] = useState("");
  const [preview, setPreview] = useState(false);
  const [snap, setSnap] = useState(true);
  const [tab, setTab] = useState(-1);
  const [sourcesText, setText] = useState<Record<number, string>>({});
  const [message, report] = useState("");
  const [guides, guide] = useState(empty);
  const [position, place] = useState({ left: "5vw", top: "6vh" });
  const canvas = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointer: number; move: (x: number, y: number) => void; cancel: () => void } | null>(null);
  const doc = history.present;
  const { width, height, gridSize = 8 } = doc.canvas;
  const active = doc.widgets.find(w => w.id === selected);
  const apply = (next: UiLayoutDoc) => setHistory(ui.applyOp(history, next));
  const patch = (p: Partial<UiWidget>) => apply(ui.updateWidget(doc, selected, p));
  function load(next: UiLayoutDoc) {
    apply(next);
    select("");
    setPreview(false);
    setTab(-1);
    report(next.widgets.length + " widgets loaded");
  }
  function read() {
    try {
      const next = readers[tab]!(sourcesText[tab] ?? "");
      if (!next.widgets.length) throw Error("No editable widgets found. Check the source format.");
      load(next);
    } catch (error) { report(String(error)); }
  }
  async function output(target: typeof ui.EXPORT_TARGETS[number], download: boolean) {
    try {
      const content = target.run(doc);
      if (download) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([content], { type: target.mime }));
        a.download = target.file(doc);
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      } else await navigator.clipboard.writeText(content);
      report((download ? "Downloaded " : "Copied ") + target.file(doc));
    } catch (error) { report(String(error)); }
  }

  function start(e: PointerEvent<HTMLElement>, widget?: UiWidget, resize = false) {
    if (e.button !== 0 || drag.current) return;
    e.stopPropagation();
    const panel = e.currentTarget.closest("section")!;
    panel.focus({ preventScroll: true });
    if (widget) select(widget.id);
    if (widget?.locked) return;
    const bounds = (widget ? canvas.current! : panel).getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      pointer: e.pointerId,
      cancel: () => { setHistory(history); place(position); },
      move(x, y) {
        const dx = x - e.clientX, dy = y - e.clientY;
        if (!widget) {
          place({
            left: Math.max(0, Math.min(innerWidth - bounds.width, bounds.left + dx)) + "px",
            top: Math.max(0, Math.min(innerHeight - bounds.height, bounds.top + dy)) + "px",
          });
          return;
        }
        const [l,t,w,h] = widget.rect;
        const grid = snap ? gridSize : undefined;
        const id = widget.id;
        const mx = dx / bounds.width, my = dy / bounds.height;
        let next = resize
          ? ui.resizeWidget(doc, id, [l,t,ui.snapValue(l+w+mx,grid,width)-l,ui.snapValue(t+h+my,grid,height)-t])
          : ui.moveWidget(doc, id, mx, my, grid);
        if (snap) {
          const rect = next.widgets.find(item => item.id === id)!.rect;
          const aligned = ui.magneticAlign(doc, id, rect, 4 / bounds.width);
          if (!resize) next = ui.moveWidget(doc,id,aligned.rect[0]-l,aligned.rect[1]-t);
          guide(resize ? { x:[l+rect[2]], y:[t+rect[3]] } : aligned.guides);
        }
        apply(next);
      },
    };
  }

  return <section aria-label="Universal UI Studio" style={position} tabIndex={-1}
    className="fixed z-[60] flex h-[88vh] w-[90vw] flex-col overflow-auto rounded-xl border border-border bg-panel text-large text-fg shadow-xl"
    onPointerMove={e => { if (drag.current?.pointer === e.pointerId) drag.current.move(e.clientX,e.clientY); }}
    onLostPointerCapture={e => { if (drag.current?.pointer === e.pointerId) { drag.current = null; guide(empty); } }}
    onPointerCancel={e => { if (drag.current?.pointer === e.pointerId) drag.current.cancel(); }}
    onKeyDown={e => {
      e.stopPropagation();
      if (drag.current || e.target instanceof HTMLTextAreaElement || !(e.ctrlKey || e.metaKey) || !["z","y"].includes(e.key.toLowerCase())) return;
      e.preventDefault();
      setHistory(e.shiftKey || e.key.toLowerCase() === "y" ? ui.redo : ui.undo);
    }}>
    <header className="flex items-center gap-2 border-b border-border px-3 py-2">
      <div className="flex grow touch-none cursor-move items-center gap-3 select-none" onPointerDown={e => start(e)}>
        <GripHorizontal size={16}/><strong>UI Studio</strong>
        <span className="text-fg-muted">{doc.name} · {width} × {height}</span>
      </div>
      {["Edit","Preview"].map((label,i) => <Button key={label} size="sm" variant={preview === !!i ? "primary":"ghost"} onClick={() => setPreview(!!i)}>{label}</Button>)}
      <Button size="icon" aria-label="Close studio" onClick={onClose}><X/></Button>
    </header>
    <div className="grid gap-2 border-b border-border p-2">
      <div className={row}>
        <span className="px-1 text-fg-muted">Import</span>
        {sources.map((label,i) => <Button key={label} size="sm" variant={tab===i?"subtle":"ghost"} onClick={() => setTab(tab===i?-1:i)}>{label}</Button>)}
        <span role="status" className="ml-auto max-w-xs truncate text-accent" title={message}>{message}</span>
      </div>
      {tab===3 ? <div className={row}>{ui.UI_STUDIO_PRESETS.map(p => <Button key={p.id} onClick={() => load(p.doc)}>{p.label}</Button>)}</div> :
        tab>=0 && <div className={row}>
          <Textarea className="max-h-32 flex-1 font-mono" placeholder={"Paste "+sources[tab]} value={sourcesText[tab]??""} onChange={e => setText({...sourcesText,[tab]:e.target.value})}/>
          <Button variant="primary" onClick={read}>Import layout</Button>
        </div>}
      {!preview && <div className={row}>
        <Switch size="sm" checked={snap} onCheckedChange={setSnap} aria-label="Snap to grid"/> Snap · {gridSize}px
        <Button size="icon" aria-label="Undo" disabled={!ui.canUndo(history)} onClick={() => setHistory(ui.undo)}><Undo2/></Button>
        <Button size="icon" aria-label="Redo" disabled={!ui.canRedo(history)} onClick={() => setHistory(ui.redo)}><Redo2/></Button>
        <Select value="" placeholder="+ Add widget" options={options(ui.UI_WIDGET_KINDS)} onChange={kind => {
          const next = ui.addWidget(doc,kind as UiWidgetKind);
          apply(next); select(next.widgets.at(-1)!.id);
        }}/>
        <Button size="sm" disabled={!active} onClick={() => {
          const next = ui.duplicateWidget(doc,selected);
          apply(next); select(next.widgets[doc.widgets.length]?.id ?? selected);
        }}>Duplicate</Button>
        {(["back","down","up","front"] as const).map(dir => <Button key={dir} size="sm" className="capitalize" disabled={!active || active.locked} onClick={() => apply(ui.reorderZ(doc,selected,dir))}>{dir}</Button>)}
        <Button variant="danger" size="sm" disabled={!active || active.locked} onClick={() => apply(ui.deleteWidget(doc,selected))}>Delete</Button>
      </div>}
    </div>
    <div className="flex min-h-72 flex-1 bg-bg">
      <div className="flex min-w-0 flex-1 items-center justify-center overflow-hidden p-4 [container-type:size]">
        <div ref={canvas} onPointerDown={() => select("")} className="relative isolate overflow-hidden bg-elevated shadow-xl ring-1 ring-border [container-type:inline-size]"
          style={{width: "min(100%, "+100*width/height+"cqh)", aspectRatio: width/height}}>
          {[...doc.widgets].sort((a,b) => a.z-b.z).map(w => {
            if (w.hidden) return null;
            const [x,y,a,b] = w.rect, s = w.style;
            const chosen = !preview && w===active;
            return <div key={w.id+":"+preview} className={"absolute flex items-center justify-center "+(chosen?"outline-2 outline-accent ":"")+(preview?"": "touch-none select-none "+(w.locked?"cursor-default":"cursor-move"))}
              style={{left:pct(x),top:pct(y),width:pct(a),height:pct(b),backgroundColor:s.bg,color:s.fg,borderColor:s.border,borderWidth:s.border?1:0,borderRadius:s.radius,opacity:s.opacity,fontWeight:s.fontWeight==="medium"?500:s.fontWeight,fontSize:100*(s.fontSize??16)/width+"cqw",accentColor:s.accent}}
              onPointerDown={preview?undefined:e => start(e,w)}>
              <div inert={!preview} className={"flex size-full items-center justify-center gap-1 overflow-hidden "+(preview?"":"pointer-events-none")}>
                {w.icon}
                {w.kind==="button" ? <Button size="xs" disabled={!preview} className="size-full border-none bg-transparent !text-inherit disabled:opacity-100 hover:bg-accent-soft" onClick={() => report(w.action || w.label)}>{w.label}</Button>
                  : w.kind==="input" ? <Input aria-label={w.label} defaultValue={String(w.value??"")} placeholder={w.label} className="size-full bg-transparent"/>
                  : w.kind==="progress" ? <div className="mr-auto h-full bg-accent" style={{width:pct(Number(w.value??0)),backgroundColor:s.accent}}/>
                  : w.kind==="panel" ? null
                  : <>{w.label}
                    {w.kind==="slider" && <Slider aria-label={w.label} defaultValue={[Number(w.value??0.5)*100]} />}
                    {w.kind==="toggle" && <Switch size="sm" aria-label={w.label} defaultChecked={!!w.value}/>}
                    {w.items?.map((item,i) => <Button key={i} size="xs" onClick={() => report(item)}>{item}</Button>)}
                  </>}
              </div>
              {chosen && !w.locked && <Button size="iconXs" aria-label="Resize" className="absolute right-0 bottom-0 size-3 touch-none cursor-nwse-resize rounded-sm bg-accent" onPointerDown={e => start(e,w,true)}/>}
            </div>;
          })}
          {guides.x.map(x => <div key={x} className="pointer-events-none absolute inset-y-0 w-px bg-accent" style={{left:pct(x)}}/>)}
          {guides.y.map(y => <div key={y} className="pointer-events-none absolute inset-x-0 h-px bg-accent" style={{top:pct(y)}}/>)}
        </div>
      </div>
      {!preview && <aside className="grid w-56 shrink-0 content-start gap-3 overflow-auto border-l border-border bg-panel p-3">
        <strong>Inspector · {doc.widgets.length} layers</strong>
        <Select className="max-w-48 truncate" aria-label="Select layer" placeholder="Select a widget" value={active?.id??""}
          options={doc.widgets.map(w => ({label:(w.hidden?"Hidden · ":"")+(w.label||w.kind)+" · "+w.z,value:w.id}))} onChange={select}/>
        {active && <>
          {(["locked","hidden"] as const).map(k => <label key={k} className="flex justify-between capitalize">{k}<Switch size="sm" checked={!!active[k]} onCheckedChange={v => patch({[k]:v})}/></label>)}
          <fieldset disabled={active.locked} className="grid min-w-0 gap-2 disabled:opacity-60">
            Kind<Select value={active.kind} options={options(ui.UI_WIDGET_KINDS)} onChange={kind=>patch({kind:kind as UiWidgetKind})}/>
            {(["label","icon","hotkey","action"] as const).map(k => <label key={k} className="capitalize">{k==="action"?"Action hook":k}
              <Input value={active[k]??""} onChange={e => patch({[k]:e.target.value})}/>
            </label>)}
            Pin anchor<Select value={active.pin??"top-left"} options={options(ui.UI_PIN_ANCHORS)} onChange={pin=>patch({pin:pin as UiPinAnchor})}/>
            <div className="grid grid-cols-2 gap-2">
              {(["bg","fg","accent","border"] as const).map(k => <label key={k} className="capitalize">{k}
                <Input type="color" className="p-1" value={active.style[k]?.match(/^#[\da-f]{6}/i)?.[0]??""} onChange={e=>patch({style:{[k]:e.target.value}})}/>
              </label>)}
            </div>
            {(["radius","opacity"] as const).map(k => <label key={k} className="capitalize">{k}
              <Slider aria-label={k} max={k==="opacity"?1:80} step={k==="opacity"?0.01:1} readout={String} value={[active.style[k]??(k==="opacity"?1:0)]} onValueChange={([v])=>patch({style:{[k]:v}})}/>
            </label>)}
          </fieldset>
        </>}
      </aside>}
    </div>
    <footer className={row+" justify-around border-t border-border p-2"}>
      {ui.EXPORT_TARGETS.map(target => <div className={row} key={target.id}>
        {target.label}
        <Button size="icon" title={"Copy "+target.label} aria-label={"Copy "+target.label} onClick={()=>void output(target,false)}><Copy/></Button>
        <Button size="icon" title={"Download "+target.label} aria-label={"Download "+target.label} onClick={()=>void output(target,true)}><Download/></Button>
      </div>)}
    </footer>
  </section>;
}

export default UniversalUiPanel;
