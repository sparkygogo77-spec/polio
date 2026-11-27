"use client";
/**
 * 💡 LIGHTLOOP: how a mark sits on the model, three small icons (J, 26 Nov 2026: "i want the lines to have a lot of
 * control as to how they adhere or making sure they stay as read from the same camera angle i drew it from"). On a
 * floating model's head and on the Models view's strip of chips.
 */
import * as React from "react";
import { Box, Eye, Magnet } from "lucide-react";
import type { Adhere } from "./correction";

const ADHERE_CHIPS: { v: Adhere; icon: typeof Eye; label: string }[] = [
  { v: "drawn", icon: Eye, label: "As drawn, from my view" },
  { v: "hug", icon: Magnet, label: "Hug the outline" },
  { v: "surface", icon: Box, label: "On the surface" },
];

/** 💡 LIGHTLOOP: how the marks sit on the model, three icons (J: "a lot of control as to how they adhere"). */
export function AdhereChips({ value, set }: { value: Adhere; set: (v: Adhere) => void }) {
  return (
    <span data-adhere={value} role="radiogroup" aria-label="How the mark sits on the model" className="flex shrink-0 items-center gap-0.5" onPointerDown={(e) => e.stopPropagation()}>
      {ADHERE_CHIPS.map(({ v, icon: Icon, label }) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          data-adhere-chip={v}
          title={label}
          aria-label={label}
          className="rounded p-0.5"
          style={{ color: value === v ? "#120814" : "rgba(255,255,255,.75)", background: value === v ? "#c38bff" : "transparent" }}
          onClick={(e) => { e.stopPropagation(); set(v); }}
        >
          <Icon className="size-3" />
        </button>
      ))}
    </span>
  );
}
