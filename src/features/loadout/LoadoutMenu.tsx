"use client";
/**
 * 🎒 LOADOUT: the create-a-class menu. Controlled: give it a catalogue and a `menu.ts` state, it hands back the next one.
 * Arrows/WASD move, Enter picks, Esc or Backspace goes back, Tab changes class, 1 to 5 jump; the mouse does the same.
 */
import * as React from "react";
import * as m from "./menu";

export function LoadoutMenu({ catalogue: cat, state: s, onChange }: { catalogue: m.Catalogue; state: m.MenuState; onChange: (next: m.MenuState) => void }) {
  const root = React.useRef<HTMLDivElement>(null);
  const [renaming, setRenaming] = React.useState<number | null>(null);

  /* Real focus follows the cursor, as long as the keys are already here (never taken from a text box elsewhere). */
  React.useEffect(() => {
    const el = root.current;
    if (!el || renaming !== null) return;
    const at = document.activeElement;
    if (at !== document.body && !el.contains(at)) return;
    el.querySelector<HTMLElement>("[data-cursor]")?.focus({ preventScroll: true });
  }, [s.level, s.cursor, s.slot, renaming]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).tagName === "INPUT") return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const drills = s.level === "slots" || s.level === "sockets";
    let next: m.MenuState | null = null;
    if (key === "ArrowUp" || key === "w") next = m.move(cat, s, -1);
    else if (key === "ArrowDown" || key === "s") next = m.move(cat, s, 1);
    else if (key === "ArrowRight" || key === "d") next = drills || s.level === "items" ? m.enter(cat, s) : s;
    else if (key === "ArrowLeft" || key === "a") next = m.back(cat, s);
    else if (key === "Enter") {
      /* A focused crumb, tab or Rename button keeps its own Enter. */
      if ((e.target as HTMLElement).closest("[data-own-enter]")) return;
      next = m.enter(cat, s);
    } else if (key === "Escape" || key === "Backspace") {
      /* At the top Esc is let through, and leaves the menu. */
      if (s.level === "slots") { (document.activeElement as HTMLElement | null)?.blur(); return; }
      next = m.back(cat, s);
    } else if (key === "Tab") next = m.jumpSlot(s, s.slot + (e.shiftKey ? -1 : 1));
    else if (/^[1-5]$/.test(key)) next = m.jumpSlot(s, Number(key) - 1);
    else if (key === "F2") setRenaming(s.slot);
    else return;
    e.preventDefault();
    e.stopPropagation();
    if (next) onChange(next);
  }

  const here = s.classes[s.slot]!;
  const row = (at: number, onPick: () => void, children: React.ReactNode, held = false) => (
    <button
      key={at}
      type="button"
      data-row={at}
      data-cursor={s.cursor === at ? "" : undefined}
      data-held={held ? "" : undefined}
      tabIndex={s.cursor === at ? 0 : -1}
      aria-current={s.cursor === at || undefined}
      aria-pressed={s.level === "attach" || s.level === "items" ? held : undefined}
      onMouseMove={() => { if (s.cursor !== at) onChange(m.point(cat, s, at)); }}
      onFocus={() => { if (s.cursor !== at) onChange(m.point(cat, s, at)); }}
      onClick={onPick}
      className="flex w-full items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-left text-xs text-fg data-[cursor]:bg-accent/15 data-[cursor]:outline data-[cursor]:outline-2 data-[cursor]:outline-accent data-[held]:border-accent"
    >
      {children}
    </button>
  );
  const pickRow = (at: number) => () => onChange(m.enter(cat, m.point(cat, s, at)));
  const socket = cat.sockets[s.socket]!;
  const held = here.picks[socket.id];

  return (
    <div ref={root} onKeyDown={onKeyDown} data-loadout-menu="" data-level={s.level} data-slot={s.slot} className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Classes">
        {s.classes.map((c, n) => (
          <button
            key={n}
            type="button"
            data-own-enter=""
            data-tab={n}
            aria-pressed={s.slot === n}
            onClick={() => onChange(m.jumpSlot(s, n))}
            className="rounded-md border border-border px-2 py-1 text-[11px] text-fg-muted aria-pressed:border-accent aria-pressed:text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span className="opacity-60">{n + 1}</span> {c.name}
          </button>
        ))}
      </div>

      <nav aria-label="Where you are" className="flex flex-wrap items-center gap-1 text-[11px]">
        {m.crumbs(cat, s).map((c, n, all) => (
          <React.Fragment key={c.level}>
            {n > 0 && <span className="text-fg-muted">›</span>}
            <button type="button" data-own-enter="" data-crumb={c.level} onClick={() => onChange(m.backTo(cat, s, c.level))} className={n === all.length - 1 ? "text-fg" : "text-fg-muted underline"}>
              {c.label}
            </button>
          </React.Fragment>
        ))}
        {s.level !== "slots" && (
          <button type="button" data-own-enter="" data-back="" onClick={() => onChange(m.back(cat, s))} className="ml-auto rounded border border-border px-2 py-0.5 text-fg-muted">
            ← Back
          </button>
        )}
      </nav>

      <div className="flex flex-col gap-1">
        {s.level === "slots" && s.classes.map((c, n) => (
          <div key={n} className="flex items-center gap-1">
            {renaming === n ? (
              <input
                autoFocus
                data-rename-box=""
                aria-label={`Name of class ${n + 1}`}
                defaultValue={c.name}
                maxLength={m.NAME_MAX}
                onBlur={(e) => { onChange(m.rename(s, n, e.target.value)); setRenaming(null); }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") e.currentTarget.blur();
                  if (e.key === "Escape") { e.currentTarget.value = c.name; e.currentTarget.blur(); }
                }}
                className="w-full rounded-md border border-accent bg-transparent px-3 py-2 text-xs text-fg"
              />
            ) : (
              row(n, pickRow(n), <><span>{c.name}</span><span className="truncate text-fg-muted">{m.findItem(cat, c.picks[cat.sockets[0]!.id]?.item)?.name}</span></>)
            )}
            <button type="button" data-own-enter="" data-rename={n} onClick={() => setRenaming(n)} className="shrink-0 rounded border border-border px-2 py-2 text-[11px] text-fg-muted">
              Rename
            </button>
          </div>
        ))}
        {s.level === "sockets" && cat.sockets.map((k, n) => {
          const p = here.picks[k.id];
          return row(n, pickRow(n), <>
            <span className="text-fg-muted">{k.label}</span>
            <span>{m.findItem(cat, p?.item)?.name}{p?.attachments.length ? ` +${p.attachments.length}` : ""}</span>
          </>);
        })}
        {s.level === "items" && m.itemsFor(cat, socket.kind).map((i, n) =>
          row(n, pickRow(n), <><span>{i.name}</span><span className="text-fg-muted">{held?.item === i.id ? "✓ held" : ""}</span></>, held?.item === i.id))}
        {s.level === "attach" && (m.findItem(cat, held?.item)?.attachments ?? []).map((a, n) => {
          const on = !!held?.attachments.includes(a.id);
          return row(n, pickRow(n), <>
            <span>{on ? "■" : "□"} {a.name}</span>
            <span className="text-fg-muted">{Object.entries(a.stats ?? {}).map(([k, v]) => `${v > 0 ? "+" : ""}${v} ${k}`).join("  ")}</span>
          </>, on);
        })}
      </div>

      {s.level === "attach" && <p className="text-[11px] text-fg-muted">{held?.attachments.length ?? 0} of {m.MAX_ATTACH} fitted</p>}
      <p role="status" className="min-h-4 text-[11px] text-warn">{s.note}</p>
      <p className="text-[11px] text-fg-muted">↑↓ or W S move · Enter picks · Esc back · Tab next class · 1–5 jump · F2 rename</p>
    </div>
  );
}
