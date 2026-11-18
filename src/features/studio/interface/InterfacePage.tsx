"use client";
/**
 * AN INTERFACE BUILD, OPEN (J, 17 Nov 2026: "so why am i not in the interface
 * yet"). A board like the site board, holding screens instead of a page:
 *
 *   Add a screen   one of the Builder's own screens (a picture plus the
 *                  sections the interface map suggests), or a picture of any
 *                  app, dropped, pasted or chosen;
 *   Section it     named boxes on the picture: rename, move, resize, delete,
 *                  draw new ones; pressing one shows the file it maps to;
 *   Add a portion  crop a section into its own part of the build.
 *
 * A normal page in the Builder's shell: nothing frozen, nothing covering the
 * app. Kept in this browser (`board.ts`); the open site is left as it was.
 */
import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Crop, ImagePlus, Monitor, MousePointer2, Plus, SquareDashed, Trash2, X } from "lucide-react";
import { Button } from "@/core/ui/button";
import { Input } from "@/core/ui/input";
import { cn } from "@/core/lib/cn";
import { useBuilds, kindOf } from "@/features/builds/store";
import {
  type Board, type Box, type BuilderScreen, type Portion, type Screen, type Section,
  clampBox, dropPicture, loadBoard, loadBuilderScreens, newId, pictureUrl, saveBoard, screenFromBuilder, screenFromPicture,
} from "./board";

type Drag = { kind: "move" | "resize" | "draw"; id: string; start: { x: number; y: number }; from: Box };

export function InterfacePage({ id }: { id: string }) {
  const projects = useBuilds((s) => s.projects);
  const [hydrated, setHydrated] = React.useState(false);
  React.useEffect(() => { void Promise.resolve(useBuilds.persist.rehydrate()).then(() => setHydrated(true)); }, []);
  const build = projects.find((p) => p.id === id);

  const [board, setBoard] = React.useState<Board | null>(null);
  const [saveFailed, setSaveFailed] = React.useState(false);
  React.useEffect(() => { setBoard(loadBoard(id)); }, [id]);
  const update = React.useCallback((fn: (b: Board) => Board) => {
    setBoard((b) => {
      if (!b) return b;
      const next = fn(b);
      setSaveFailed(!saveBoard(id, next));
      return next;
    });
  }, [id]);

  const [screenId, setScreenId] = React.useState<string | null>(null);
  const [sectionId, setSectionId] = React.useState<string | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [drawing, setDrawing] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);

  const screen = board?.screens.find((s) => s.id === screenId) ?? board?.screens[0] ?? null;
  const section = screen?.sections.find((s) => s.id === sectionId) ?? null;

  const addScreen = React.useCallback((s: Screen) => {
    update((b) => ({ ...b, screens: [...b.screens, s] }));
    setScreenId(s.id);
    setSectionId(null);
    setAdding(false);
  }, [update]);

  const addPicture = React.useCallback(async (file: File | Blob, name?: string) => {
    setProblem(null);
    try {
      const n = name ?? ((file as File).name?.replace(/\.[a-z0-9]+$/i, "") || "Picture");
      addScreen(await screenFromPicture(file, n));
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "That picture could not be added.");
    }
  }, [addScreen]);

  /* Paste a picture anywhere on the page (not into a box being typed in). */
  React.useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, [contenteditable=true]")) return;
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith("image/"));
      const f = item?.getAsFile();
      if (f) { e.preventDefault(); void addPicture(f, "Pasted picture"); }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addPicture]);

  const setSections = (fn: (s: Section[]) => Section[]) => {
    if (!screen) return;
    update((b) => ({ ...b, screens: b.screens.map((s) => (s.id === screen.id ? { ...s, sections: fn(s.sections) } : s)) }));
  };
  const changeSection = (sid: string, patch: Partial<Section>) => setSections((all) => all.map((x) => (x.id === sid ? { ...x, ...patch } : x)));
  const removeSection = (sid: string) => { setSections((all) => all.filter((x) => x.id !== sid)); if (sectionId === sid) setSectionId(null); };

  const removeScreen = (s: Screen) => {
    void dropPicture(s);
    update((b) => ({ screens: b.screens.filter((x) => x.id !== s.id), portions: b.portions.filter((p) => p.screenId !== s.id) }));
    if (screenId === s.id) { setScreenId(null); setSectionId(null); }
  };

  const cropPortion = (sec: Section) => {
    if (!screen) return;
    const p: Portion = { id: newId("por"), name: sec.name, screenId: screen.id, box: { ...sec.box }, files: sec.files, sure: sec.sure };
    update((b) => ({ ...b, portions: [...b.portions, p] }));
  };

  /* Delete removes the pressed section, as on the site board. */
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, [contenteditable=true]")) return;
      if (e.key === "Escape") { setDrawing(false); setSectionId(null); }
      if ((e.key === "Delete" || e.key === "Backspace") && sectionId) { e.preventDefault(); removeSection(sectionId); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!board || !hydrated) return <div className="p-6 text-xs text-fg-muted">Opening…</div>;
  if (!build || kindOf(build) !== "interface") {
    return (
      <div className="mx-auto max-w-xl p-8 text-sm" data-iface-missing="">
        <p className="mb-3 text-fg">{build ? `${build.name} is not an Interface build.` : "There is no Interface build here in this browser."}</p>
        <Button asChild size="sm" variant="outline"><Link href="/builds"><ArrowLeft /> Builds</Link></Button>
      </div>
    );
  }

  return (
    <div
      className="flex h-full min-h-[calc(100dvh-44px)] flex-col"
      data-iface-board={id}
      onDragOver={(e) => { if ([...e.dataTransfer.items].some((i) => i.kind === "file")) e.preventDefault(); }}
      onDrop={(e) => {
        const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith("image/"));
        if (!files.length) return;
        e.preventDefault();
        void (async () => { for (const f of files) await addPicture(f); })();
      }}
    >
      {/* Head: back to Builds, its name, and the two ways in. */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2">
        <Button asChild size="sm" variant="ghost"><Link href="/builds"><ArrowLeft /> Builds</Link></Button>
        <span className="text-sm font-medium text-fg" data-iface-name="">{build.name}</span>
        <span className="rounded-full border border-accent/35 bg-accent-soft/40 px-2 py-px text-small text-accent">Interface</span>
        <span className="text-small text-fg-muted">{board.screens.length} screen{board.screens.length === 1 ? "" : "s"} · {board.portions.length} portion{board.portions.length === 1 ? "" : "s"}</span>
        <div className="ml-auto flex items-center gap-2">
          {saveFailed ? <span className="text-small text-down">Not saved: this browser refused the storage.</span> : null}
          <Button size="sm" variant={adding ? "subtle" : "primary"} onClick={() => setAdding((a) => !a)} data-iface-add="">
            <Plus /> Add a screen
          </Button>
        </div>
      </div>

      {adding ? <AddScreen board={board} onBuilder={(s) => addScreen(screenFromBuilder(s))} onPicture={(f) => void addPicture(f)} onClose={() => setAdding(false)} /> : null}
      {problem ? <div className="border-b border-down/30 bg-down/10 px-4 py-1.5 text-xs text-down">{problem}</div> : null}

      <div className="flex min-h-0 flex-1">
        {/* Screens, in the order they were added. */}
        <aside className="w-52 shrink-0 overflow-auto border-r border-border p-2" aria-label="Screens">
          {board.screens.length === 0 ? (
            <p className="p-2 text-small text-fg-muted">No screens yet. Add one of the Builder's screens, or drop or paste a picture of any app.</p>
          ) : null}
          <ul className="flex flex-col gap-1">
            {board.screens.map((s) => (
              <li key={s.id} className="group relative">
                <button
                  type="button"
                  data-iface-screen-tab={s.mapId ?? s.id}
                  onClick={() => { setScreenId(s.id); setSectionId(null); }}
                  className={cn("flex w-full flex-col gap-0.5 rounded-md border px-2 py-1.5 text-left text-xs", s.id === screen?.id ? "border-accent/50 bg-accent-soft/25 text-fg" : "border-transparent text-fg-muted hover:bg-hover hover:text-fg")}
                >
                  <span className="truncate pr-5">{s.name}</span>
                  <span className="text-small text-fg-muted">{s.sections.length} section{s.sections.length === 1 ? "" : "s"} · {s.from === "builder" ? "Builder" : "picture"}</span>
                </button>
                <button type="button" aria-label={`Remove ${s.name}`} title="Remove this screen" onClick={() => removeScreen(s)} className="absolute right-1 top-1 hidden rounded p-0.5 text-fg-muted hover:text-down group-hover:block">
                  <X className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {/* The screen, its sections on it. */}
        <div className="min-w-0 flex-1 overflow-auto bg-elevated/30 p-4">
          {screen ? (
            <>
              <div className="mb-2 flex items-center gap-2">
                <Input
                  value={screen.name}
                  onChange={(e) => update((b) => ({ ...b, screens: b.screens.map((s) => (s.id === screen.id ? { ...s, name: e.target.value } : s)) }))}
                  className="h-7 max-w-xs text-xs"
                  aria-label="Name of this screen"
                />
                <div className="ml-auto flex items-center gap-1">
                  <Button size="sm" variant={drawing ? "outline" : "subtle"} onClick={() => setDrawing(false)} aria-pressed={!drawing}><MousePointer2 /> Select</Button>
                  <Button size="sm" variant={drawing ? "subtle" : "outline"} onClick={() => setDrawing(true)} aria-pressed={drawing} data-iface-draw=""><SquareDashed /> Draw a section</Button>
                </div>
              </div>
              <ScreenView
                key={screen.id}
                screen={screen}
                selected={sectionId}
                drawing={drawing}
                onSelect={setSectionId}
                onChange={changeSection}
                onDraw={(box) => {
                  const s: Section = { id: newId("sec"), name: `Section ${screen.sections.length + 1}`, box, files: [], sure: "DRAWN" };
                  setSections((all) => [...all, s]);
                  setSectionId(s.id);
                  setDrawing(false);
                }}
              />
            </>
          ) : (
            <div className="grid h-full place-items-center text-center text-xs text-fg-muted">
              <div className="flex flex-col items-center gap-2">
                <Monitor className="size-6" />
                <p>Add a screen to start: the Builder's own, or a picture of any app.</p>
                <p className="text-small">Drop a picture here, or paste one (Ctrl+V).</p>
              </div>
            </div>
          )}
        </div>

        {/* The pressed section, and the portions. */}
        <aside className="flex w-72 shrink-0 flex-col gap-3 overflow-auto border-l border-border p-3" aria-label="Section and portions">
          {section && screen ? (
            <div className="flex flex-col gap-2" data-iface-detail={section.id}>
              <span className="text-small uppercase tracking-wide text-fg-muted">Section</span>
              <Input value={section.name} onChange={(e) => changeSection(section.id, { name: e.target.value })} className="h-7 text-xs" aria-label="Name of this section" data-iface-rename="" />
              <span className="text-small text-fg-muted">{section.box.w} × {section.box.h} at {section.box.x}, {section.box.y}</span>
              <div className="flex flex-col gap-1">
                <span className="text-small text-fg-muted">Code</span>
                {section.files.length ? (
                  section.files.map((f, i) => (
                    <span key={i} className="flex items-center gap-1.5 font-mono text-[11px] text-fg" data-iface-file={f.file}>
                      <span className="truncate">{f.file}{f.line ? `:${f.line}` : ""}</span>
                    </span>
                  ))
                ) : (
                  <span className="text-small text-fg-muted">{section.sure === "DRAWN" ? "Drawn by you: no file linked yet." : "The map found no file for it."}</span>
                )}
                <SureChip sure={section.sure} />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="primary" onClick={() => cropPortion(section)} data-iface-crop=""><Crop /> Add as a portion</Button>
                <Button size="sm" variant="danger" onClick={() => removeSection(section.id)} data-iface-delete=""><Trash2 /> Delete</Button>
              </div>
            </div>
          ) : (
            <p className="text-small text-fg-muted">{screen ? "Press a section to see the code it maps to, rename it or crop it into a portion. Drag to move it, its corner to resize." : ""}</p>
          )}

          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <span className="text-small uppercase tracking-wide text-fg-muted">Portions</span>
            {board.portions.length === 0 ? <p className="text-small text-fg-muted">None yet. Press a section, then Add as a portion.</p> : null}
            {board.portions.map((p) => {
              const from = board.screens.find((s) => s.id === p.screenId);
              return (
                <div key={p.id} className="flex flex-col gap-1 rounded-md border border-border bg-panel p-2" data-iface-portion={p.id}>
                  {from ? <PortionPicture screen={from} box={p.box} /> : null}
                  <div className="flex items-center gap-1">
                    <Input
                      value={p.name}
                      onChange={(e) => update((b) => ({ ...b, portions: b.portions.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x)) }))}
                      className="h-6 text-xs"
                      aria-label="Name of this portion"
                    />
                    <Button size="iconXs" variant="ghost" aria-label={`Remove ${p.name}`} onClick={() => update((b) => ({ ...b, portions: b.portions.filter((x) => x.id !== p.id) }))}><X /></Button>
                  </div>
                  <span className="truncate text-small text-fg-muted">{from?.name ?? "screen removed"}{p.files[0] ? ` · ${p.files[0].file}` : ""}</span>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}

function SureChip({ sure }: { sure: Section["sure"] }) {
  const words = sure === "MEASURED" ? "Measured: its own hook is in that file" : sure === "GUESSED" ? "Guessed: by its words or its parent" : "Drawn";
  return <span data-iface-sure={sure} className={cn("w-fit rounded-full border px-2 py-px text-small", sure === "MEASURED" ? "border-up/30 text-up" : sure === "GUESSED" ? "border-amber-400/40 text-amber-400" : "border-border text-fg-muted")}>{words}</span>;
}

/** Where a screen's picture comes from: a served file, or IndexedDB for a dropped one. */
function usePicture(screen: Screen): string | null {
  const [url, setUrl] = React.useState<string | null>(screen.picture.startsWith("idb:") ? null : screen.picture);
  React.useEffect(() => { let on = true; void pictureUrl(screen).then((u) => { if (on) setUrl(u); }); return () => { on = false; }; }, [screen]);
  return url;
}

/** A portion: its box of the screen's picture, drawn by the picture itself (nothing copied). */
function PortionPicture({ screen, box }: { screen: Screen; box: Box }) {
  const url = usePicture(screen);
  const scale = Math.min(1, 248 / box.w, 120 / box.h);
  return (
    <div
      data-iface-crop-view=""
      className="overflow-hidden rounded-sm border border-border bg-elevated"
      style={{ width: Math.max(4, box.w * scale), height: Math.max(4, box.h * scale), backgroundImage: url ? `url("${url}")` : undefined, backgroundSize: `${screen.w * scale}px ${screen.h * scale}px`, backgroundPosition: `${-box.x * scale}px ${-box.y * scale}px`, backgroundRepeat: "no-repeat" }}
    />
  );
}

function ScreenView({ screen, selected, drawing, onSelect, onChange, onDraw }: {
  screen: Screen;
  selected: string | null;
  drawing: boolean;
  onSelect: (id: string | null) => void;
  onChange: (id: string, patch: Partial<Section>) => void;
  onDraw: (box: Box) => void;
}) {
  const url = usePicture(screen);
  const ref = React.useRef<HTMLDivElement>(null);
  const [drag, setDrag] = React.useState<Drag | null>(null);
  const [ghost, setGhost] = React.useState<Box | null>(null);

  /* From a pointer on the page to a point on the picture, in its own pixels. */
  const at = (e: { clientX: number; clientY: number }) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * screen.w, y: ((e.clientY - r.top) / r.height) * screen.h };
  };
  const pct = (b: Box) => ({ left: `${(b.x / screen.w) * 100}%`, top: `${(b.y / screen.h) * 100}%`, width: `${(b.w / screen.w) * 100}%`, height: `${(b.h / screen.h) * 100}%` });

  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const p = at(e);
    const dx = p.x - drag.start.x, dy = p.y - drag.start.y;
    if (drag.kind === "draw") {
      setGhost(clampBox({ x: Math.min(drag.start.x, p.x), y: Math.min(drag.start.y, p.y), w: Math.abs(dx), h: Math.abs(dy) }, screen.w, screen.h, 1));
      return;
    }
    const b = drag.kind === "move" ? { ...drag.from, x: drag.from.x + dx, y: drag.from.y + dy } : { ...drag.from, w: drag.from.w + dx, h: drag.from.h + dy };
    onChange(drag.id, { box: clampBox(b, screen.w, screen.h) });
  };
  const onUp = () => {
    if (drag?.kind === "draw" && ghost && ghost.w >= 8 && ghost.h >= 8) onDraw(clampBox(ghost, screen.w, screen.h));
    setDrag(null);
    setGhost(null);
  };

  return (
    <div
      ref={ref}
      data-iface-screen={screen.mapId ?? screen.id}
      className={cn("relative w-full select-none overflow-hidden rounded-md border border-border bg-panel shadow-sm", drawing && "cursor-crosshair")}
      style={{ aspectRatio: `${screen.w} / ${screen.h}`, touchAction: "none" }}
      onPointerDown={(e) => {
        if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.ifacePicture) return;
        if (drawing) {
          e.currentTarget.setPointerCapture(e.pointerId);
          const p = at(e);
          setDrag({ kind: "draw", id: "", start: p, from: { ...p, w: 0, h: 0 } });
        } else onSelect(null);
      }}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={screen.name} draggable={false} data-iface-picture="1" className="pointer-events-none absolute inset-0 size-full object-fill" />
      ) : (
        <div data-iface-picture="1" className="absolute inset-0 grid place-items-center text-xs text-fg-muted"><ImagePlus className="size-5" /></div>
      )}
      {/* Biggest first, so a section inside another (Side tabs in Side panel) sits on top and can be pressed. */}
      {[...screen.sections].sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h).map((s) => {
        const on = s.id === selected;
        return (
          <div
            key={s.id}
            data-iface-section={s.name}
            data-iface-section-id={s.id}
            aria-selected={on}
            className={cn(
              "absolute rounded-[3px] border-2",
              drawing ? "pointer-events-none" : "cursor-move",
              on ? "border-accent bg-accent/10" : s.sure === "DRAWN" ? "border-dashed border-sky-400/80 hover:bg-sky-400/10" : "border-amber-400/70 hover:bg-amber-400/10",
            )}
            style={pct(s.box)}
            onPointerDown={(e) => {
              if (drawing) return;
              e.stopPropagation();
              onSelect(s.id);
              ref.current?.setPointerCapture(e.pointerId);
              setDrag({ kind: "move", id: s.id, start: at(e), from: s.box });
            }}
          >
            <span className={cn("pointer-events-none absolute left-0 top-0 max-w-full truncate rounded-br px-1 text-[10px] leading-4", on ? "bg-accent text-accent-fg" : "bg-black/70 text-white")}>{s.name}</span>
            {on ? (
              <span
                data-iface-resize=""
                title="Drag to resize"
                className="absolute -bottom-1.5 -right-1.5 size-3 cursor-nwse-resize rounded-sm border border-accent bg-panel"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  ref.current?.setPointerCapture(e.pointerId);
                  setDrag({ kind: "resize", id: s.id, start: at(e), from: s.box });
                }}
              />
            ) : null}
          </div>
        );
      })}
      {ghost ? <div className="pointer-events-none absolute border-2 border-dashed border-accent bg-accent/10" style={pct(ghost)} /> : null}
    </div>
  );
}

/** Add a screen: the Builder's own (outermost first), or a picture of any app. */
function AddScreen({ board, onBuilder, onPicture, onClose }: { board: Board; onBuilder: (s: BuilderScreen) => void; onPicture: (f: File) => void; onClose: () => void }) {
  const [list, setList] = React.useState<BuilderScreen[] | null>(null);
  React.useEffect(() => { void loadBuilderScreens().then(setList); }, []);
  const file = React.useRef<HTMLInputElement>(null);
  const have = new Set(board.screens.map((s) => s.mapId).filter(Boolean));
  return (
    <div className="border-b border-border bg-panel px-4 py-3" data-iface-add-panel="">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-xs font-medium text-fg">Add a screen</span>
        <span className="text-small text-fg-muted">The Builder's own screens, from the outermost in, with the sections the interface map found. Or a picture of any app.</span>
        <Button size="iconXs" variant="ghost" className="ml-auto" aria-label="Close" onClick={onClose}><X /></Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {list === null ? <span className="text-small text-fg-muted">Reading the Builder's screens…</span> : null}
        {list?.length === 0 ? <span className="text-small text-down">The Builder's screens could not be read.</span> : null}
        {list?.map((s) => (
          <button
            key={s.id}
            type="button"
            data-iface-pick={s.id}
            onClick={() => onBuilder(s)}
            className="flex w-40 flex-col overflow-hidden rounded-md border border-border bg-elevated text-left text-xs hover:border-border-strong"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.picture} alt="" loading="lazy" className="aspect-[16/10] w-full object-cover" />
            <span className="truncate px-1.5 pt-1 text-fg">{s.name.replace(/^Builder, /, "")}</span>
            <span className="px-1.5 pb-1 text-small text-fg-muted">{s.sections.length} sections{have.has(s.id) ? " · added" : ""}</span>
          </button>
        ))}
        <button
          type="button"
          data-iface-pick="picture"
          onClick={() => file.current?.click()}
          className="flex w-40 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border bg-elevated p-3 text-center text-xs text-fg-muted hover:border-border-strong hover:text-fg"
        >
          <ImagePlus className="size-5" />
          A picture of any app
          <span className="text-small">choose, drop or paste</span>
        </button>
        <input ref={file} type="file" accept="image/*" multiple hidden data-iface-file-input="" onChange={(e) => { for (const f of e.target.files ?? []) onPicture(f); e.target.value = ""; }} />
      </div>
    </div>
  );
}
