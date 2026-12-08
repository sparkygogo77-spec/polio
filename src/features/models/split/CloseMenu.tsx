"use client";
/**
 * 🧭 ONEBAR (J, 2 Dec 2026: "not every option should be easily exitable with esc or with an x either"): a model, a
 * sim or a page in the workspace closes from its ⋯ menu, never from a bare × one slip away.
 */
import * as React from "react";
import { MoreHorizontal, X } from "lucide-react";

export function CloseMenu({ label, onClose, color, item, one = false }: { label: string; onClose: () => void; color?: string; item?: Record<string, string>; one?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const box = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    if (!open || one) return;
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("pointerdown", off, true);
    return () => window.removeEventListener("pointerdown", off, true);
  }, [open, one]);
  /* 🧊 ONESANDBOX (J, 7 Dec 2026: "I need one button deletes for these"): a floating model or sandbox closes with one press. */
  if (one) {
    return (
      <span className="relative ml-auto inline-flex" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" data-close-one="" {...item} aria-label={label} title={label} className="tactile rounded p-0.5 hover:bg-white/10" style={{ color }} onClick={onClose}>
          <X style={{ width: 14, height: 14 }} />
        </button>
      </span>
    );
  }
  return (
    <span ref={box} className="relative ml-auto inline-flex" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" data-close-menu="" aria-expanded={open} aria-label={`More for ${label}`} title="More" className="rounded p-0.5 hover:bg-white/10" style={{ color }} onClick={() => setOpen((v) => !v)}>
        <MoreHorizontal style={{ width: 14, height: 14 }} />
      </button>
      {open ? (
        <span role="menu" className="absolute right-0 top-full z-30 mt-1 flex flex-col rounded-md p-1" style={{ background: "rgba(10,6,20,.96)", border: "1px solid rgba(255,255,255,.2)", minWidth: 150 }}>
          <button type="button" role="menuitem" {...item} className="tactile flex items-center gap-1.5 rounded px-2 py-1 text-left text-[12px] text-white hover:bg-white/10" onClick={() => { setOpen(false); onClose(); }}>
            <X style={{ width: 12, height: 12 }} />{label}
          </button>
        </span>
      ) : null}
    </span>
  );
}
