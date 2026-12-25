"use client";
/**
 * THE BUILDER'S SCREENS, FROM THE + WHEEL (J, 18 Nov 2026: he opened an
 * Interface and could not find Add a screen; it lived only in the board's
 * right-click list). The wheel's Add piece offers "A Builder screen", which
 * opens this short list where the wheel was: each screen, how many sections
 * it has, and whether it is on the board already. A press lays it under the
 * lowest part, as the right-click list does.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Monitor } from "lucide-react";
import { create } from "zustand";
import { useStudio, type StudioNode } from "@/features/studio/board/store";
import { type BuilderScreen, loadBuilderScreens } from "../board";
import { addBuilderScreen } from "../onBoard";

const useList = create<{ at: { x: number; y: number } | null }>()(() => ({ at: null }));

/** Open the list at a point on screen (where the wheel was). */
export function openScreenList(x: number, y: number): void {
  useList.setState({ at: { x, y } });
}

export function ScreenList() {
  const at = useList((s) => s.at);
  const [screens, setScreens] = React.useState<BuilderScreen[] | null>(null);
  const nodes = useStudio((s) => s.nodes);
  React.useEffect(() => {
    if (!at || screens) return;
    let alive = true;
    loadBuilderScreens()
      .then((list) => { if (alive) setScreens(list); })
      .catch(() => { if (alive) setScreens([]); });
    return () => { alive = false; };
  }, [at, screens]);
  React.useEffect(() => {
    if (!at) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") useList.setState({ at: null }); };
    const away = (e: PointerEvent) => { if (!(e.target instanceof Element && e.target.closest("[data-iface-screen-list]"))) useList.setState({ at: null }); };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", away, true);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("pointerdown", away, true); };
  }, [at]);
  if (!at) return null;
  const have = new Set(nodes.map((n) => (n as StudioNode & { hooks?: Record<string, string> | null }).hooks?.["data-iface-screen"]).filter(Boolean));
  const left = Math.max(8, Math.min(at.x - 130, window.innerWidth - 268));
  const top = Math.max(8, Math.min(at.y - 40, window.innerHeight - 420));
  return createPortal(
    <div data-iface-screen-list="" role="menu" aria-label="Add a screen of the Builder"
      className="fixed z-[70] w-[260px] overflow-hidden rounded-lg border border-white/10 bg-[#120d1f] p-1 text-[12px] text-white shadow-2xl" style={{ left, top }}>
      <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/60">Add a screen</div>
      {!screens ? <div className="px-2 py-2 text-white/60">Reading the Builder's screens…</div> : null}
      {screens && !screens.length ? <div className="px-2 py-2 text-white/60">The Builder's screens could not be read.</div> : null}
      {screens?.map((s) => (
        <button key={s.id} type="button" role="menuitem" data-iface-screen-choice={s.id}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-white/10"
          onClick={() => { useList.setState({ at: null }); void addBuilderScreen(s); }}>
          <Monitor className="size-3.5 shrink-0 opacity-70" />
          <span className="min-w-0 flex-1 truncate">{s.name.replace(/^Builder, /, "")}{have.has(s.id) ? " (added)" : ""}</span>
          <span className="shrink-0 text-[10px] text-white/50">{s.sections.length} sections</span>
        </button>
      ))}
    </div>,
    document.body,
  );
}
