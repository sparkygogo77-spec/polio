"use client";
/**
 * ✋ PLAYHAND (J, 3 Dec 2026: "I need the controls to be my buttons 1-10"): the hotbar at the bottom of the view while
 * you Play in the sandbox, drawn like the game's: ten dark slots, the chosen one with a white frame, the key under each.
 * 🧠 SIMFABLE (J, 16 Dec: "replace my hotbar with in game items only"): nine slots on 1 to 9, each its own item with its own
 * icon; the framed one is what is in your hand. The controls are letter keys of their own (hotbar.ts KEYS).
 */
import * as React from "react";
import { frameLoop } from "@/core/lib/atRest";
import { createPortal } from "react-dom";
import { Hand, Crosshair, Flashlight, Gem, Zap } from "lucide-react";
import { HandPanel } from "./HandPanel";
import { HAND, ITEMS, SLOTS, type HeldItem } from "./hotbar";

/** One item's icon, by kind (a power is no lantern: J, "there is no reason the lantern should be here rn i have doom beam selected"). */
function ItemIcon({ item }: { item: HeldItem }) {
  if (item.kind === "block") return <span aria-hidden style={{ width: 20, height: 20, background: item.colour, borderTop: `6px solid ${item.top ?? item.colour}`, transform: "rotate(45deg) scale(.85)", boxShadow: "inset -3px -3px 0 rgba(0,0,0,.25)" }} />;
  if (item.kind === "hand") return <Hand style={{ width: 20, height: 20, color: "#e0b48c" }} />;
  if (item.kind === "gun") return <Crosshair style={{ width: 20, height: 20, color: "#d9dde3" }} />;
  if (item.kind === "power") return <Zap style={{ width: 20, height: 20, color: item.colour ?? "#1fd65a" }} fill="currentColor" />;
  if (item.kind === "lantern") return <Flashlight style={{ width: 20, height: 20, color: "#5dffa8" }} />;
  return <Gem style={{ width: 20, height: 20, color: "#c9a8ff" }} />;
}

export type HotbarState = { item: string; slots?: (string | null)[]; selected: number; breaking: { t: number; total: number } | null; sprinting: boolean; ammo?: string | null } | null;

export function PlayHotbar({ host, read, press }: { host: HTMLElement; read: () => HotbarState; press: (slot: number) => void }) {
  const [s, setS] = React.useState<HotbarState>(null);
  /* Above whatever the page lays over the view's bottom edge (the take's time bar, Mark up's row): found by looking up
     from the bottom middle for the first spot where the view itself shows. */
  const [lift, setLift] = React.useState(8);
  /* 🔨 ANVIL (J, 11 Dec: "lets fix the menu layout here there is a ton of overlap"): the bar keeps clear of the panel icons
     on the left, the lab and the side pane; with little room its slots are smaller. */
  const [room, setRoom] = React.useState({ left: 0, size: 40 });
  const self = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    let last = "", measured = 0;
    const tick = () => {
      if (performance.now() - measured > 400) {
        measured = performance.now();
        const r = host.getBoundingClientRect(), cx = r.left + r.width / 2;
        /* The highest covered spot in the view's lower third (the hotbar itself is looked through). */
        let covered = r.bottom;
        /* 🖍 MARKNOTES: bars that wrap (the C-Panel open) reach past the lower third, and the hotbar lay on the note box.
           So on up to the middle, as long as each next bar starts within 24 px of the last; a note's own box is looked through. */
        for (let y = r.bottom - 2; y > r.bottom - r.height * 0.6; y -= 4) {
          if (y < r.bottom - r.height / 3 && covered - y > 24) break;
          const el = document.elementsFromPoint(cx, y).find((e) => !self.current?.contains(e) && !e.closest("[data-mark-words-3d]"));
          if (el && el !== host && el.tagName !== "CANVAS") covered = y;
        }
        const want = Math.round(r.bottom - covered) + 6;
        setLift((l) => (Math.abs(l - want) > 3 ? want : l));
        const root = host.closest<HTMLElement>("[data-float-model]") ?? host, cs = getComputedStyle(root);
        const px = (n: string) => parseFloat(cs.getPropertyValue(n)) || 0;
        let from = 4;
        root.querySelectorAll<HTMLElement>("[data-sandbox-panels],[data-minimap]").forEach((e) => { const b = e.getBoundingClientRect(); if (b.height > 0 && b.left - r.left < r.width / 3 && b.bottom > r.bottom - want - 70) from = Math.max(from, b.right - r.left + 6); });
        const to = r.width - px("--pane-right") - px("--lab-w") - 4;
        const size = Math.max(22, Math.min(40, Math.floor((to - from - 10) / SLOTS.length))), half = (size * SLOTS.length + 8) / 2;
        const left = Math.round(Math.max(from + half, Math.min(to - half, (to + (from > 4 ? 0 : 4)) / 2)));
        setRoom((v) => (Math.abs(v.left - left) > 1 || v.size !== size ? { left, size } : v));
      }
      const v = read();
      const k = JSON.stringify(v);
      if (k !== last) { last = k; setS(v); }
    };
    /* ⚡ GROUNDWORK: it stands while the view does (left alone for minutes, a hidden tab). */
    return frameLoop(tick);
  }, [read, host]);
  if (!s) return null;
  const item = s.item === HAND.id ? HAND : ITEMS.find((i) => i.id === s.item) ?? ITEMS[0]!;
  const size = room.size;
  return createPortal(
    <><HandPanel /><div ref={self} data-play-hotbar="" onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}
      style={{ position: "absolute", left: room.left || "calc((100% - var(--pane-right, 0px) - var(--lab-w, 0px)) / 2)", bottom: lift, transform: "translateX(-50%)", zIndex: 4, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, fontFamily: "Inter, system-ui, sans-serif", userSelect: "none" }}>
      <div data-play-item-name="" style={{ fontSize: 11, fontWeight: 600, color: "#fff", textShadow: "0 1px 2px #000", height: 18, lineHeight: "18px", whiteSpace: "nowrap" }}>{item.label}{s.ammo ? <b data-gun-ammo="" style={{ marginLeft: 8, fontSize: 16, color: s.ammo.startsWith("0 ") ? "#ff8a7a" : "#fff" }}>{s.ammo}</b> : ""}{s.breaking ? ` · breaking ${Math.round((s.breaking.t / Math.max(0.01, s.breaking.total)) * 100)}%` : ""}</div>
      <div style={{ display: "flex", padding: 2, background: "rgba(0,0,0,.45)", border: "2px solid rgba(40,40,40,.9)", borderRadius: 2 }}>
        {SLOTS.map((sl, i) => {
          const on = s.selected === i, id = s.slots?.[i] ?? null, it = id ? ITEMS.find((x) => x.id === id) ?? null : null;
          return (
            <button key={sl.key} type="button" data-play-slot={sl.key} data-control={sl.control} aria-pressed={on} data-slot-item={id ?? ""} title={`${sl.key}: ${it ? it.label : "Empty"}`}
              onClick={() => press(i)}
              style={{ position: "relative", width: size, height: size, margin: 0, padding: 0, background: "rgba(139,139,139,.35)", border: on ? "3px solid #fff" : "2px solid rgba(80,80,80,.9)", boxShadow: on ? "0 0 0 1px #000" : "inset 1px 1px 0 rgba(255,255,255,.15)", display: "grid", placeItems: "center", cursor: "pointer" }}>
              {it ? <ItemIcon item={it} /> : null}
              <span style={{ position: "absolute", right: 2, bottom: 0, fontSize: 10, fontWeight: 700, color: "#fff", textShadow: "1px 1px 0 #3f3f3f" }}>{sl.key}</span>
            </button>
          );
        })}
      </div>
    </div></>,
    host,
  );
}
