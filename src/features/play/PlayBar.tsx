"use client";
import * as React from "react";
import { frameLoop } from "@/core/lib/atRest";
import { createPortal } from "react-dom";
import { Button } from "@/core/ui";
import { BallisticsPanel, type GunPanelData } from "./BallisticsPanel";
import type { ModelStage } from "../models/viewer";
import { ModPhysicsPanel, openPanel, type PanelId } from "./ModPhysicsPanel";
import { ModHubPanel } from "./ModHubPanel";
import { applyPendingPlay, useModHubHost, type LiveStageLike } from "./modHubPresets";
import { HandPanel, GunFinish } from "./HandPanel";
import { Inventory, ItemIcon } from "./InventoryOverlay";
import { NIGHT_MOB_SPAWN_EGGS as eggs, type Egg } from "./nightMobs";
import { SLOTS, type HeldItem } from "./hotbar";
import "./review.css";

export type HotbarState = { item: HeldItem; slots: (HeldItem | null)[]; inventory: boolean; selected: number; breaking: { t: number; total: number } | null; sprinting: boolean; ammo?: string | null } | null;

export function PlayHotbar({ stage, host, read, press }: { stage: () => ModelStage | null; host: HTMLElement; read: () => HotbarState; press: (slot: number) => void }) {
  const [showEggs, setShowEggs] = React.useState(false);
  const modHub = useModHubHost("playbar");
  const spawn = (list: readonly Egg[]) => {
    const current = stage();
    current?.playKit()?.spawnNight(list);
    current?.wakeFights();
  };
  const [openPanels, setOpenPanels] = React.useState<PanelId[]>([]);
  const [s, setS] = React.useState<(HotbarState & { gun?: GunPanelData; superSpeed?: boolean; slideSpeed: number }) | null>(null);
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
          const el = document.elementsFromPoint(cx, y).find((e) => !self.current?.contains(e) && !e.closest("[data-mark-words-3d],[data-play-inventory],[data-mod-physics],[data-small-wheel],[data-sandui-menu-shade],[data-sandui-placed],[data-sandui-placed]+span,[data-mod-hub-panel]"));
          if (el && el !== host && el.tagName !== "CANVAS") covered = y;
        }
        const want = Math.round(r.bottom - covered) + 6;
        setLift((l) => (Math.abs(l - want) > 3 ? want : l));
        const root = host.closest<HTMLElement>("[data-float-model]") ?? host, cs = getComputedStyle(root);
        const px = (n: string) => parseFloat(cs.getPropertyValue(n)) || 0;
        let from = 4;
        root.querySelectorAll<HTMLElement>("[data-sandbox-panels],[data-minimap],[data-sandui-launcher]").forEach((e) => { const b = e.getBoundingClientRect(); if (b.height > 0 && b.left - r.left < r.width / 3 && b.bottom > r.bottom - want - 70) from = Math.max(from, b.right - r.left + 6); });
        const to = r.width - px("--pane-right") - px("--lab-w") - 4;
        const size = Math.max(22, Math.min(40, Math.floor((to - from - 10) / SLOTS.length))), half = (size * SLOTS.length + 8) / 2;
        const left = Math.round(Math.max(from + half, Math.min(to - half, (to + (from > 4 ? 0 : 4)) / 2)));
        setRoom((v) => (Math.abs(v.left - left) > 1 || v.size !== size ? { left, size } : v));
      }
      const st = stage();
      if (applyPendingPlay(st as unknown as LiveStageLike | null)) st?.wakeFights();
      const state = read();
      const gun = state?.item.kind === "gun" ? st?.playKit()?.gun : null;
      const v = state && { ...state, slideSpeed: Math.round((st?.flyer?.player.body.slide?.speed ?? 0) * 200) / 10, superSpeed: st?.flyer?.player.superSpeed,
        gun: gun ? { id: gun.gunId(), name: gun.gunName(), rate: gun.state.w.rpm_max, damage: gun.state.w.damage, clip: gun.state.len.g_fire ?? 0 } : undefined };
      const k = JSON.stringify(v);
      if (k !== last) { last = k; setS(v); }
    };
    /* ⚡ GROUNDWORK: it stands while the view does (left alone for minutes, a hidden tab). */
    return frameLoop(tick);
  }, [read, host, stage]);
  if (!s) return null;
  const item = s.item, st = stage();
  const size = room.size;
  return createPortal(
    <>
    <style>{`[data-float-model]:has([data-play-hotbar]) [data-anvil-bar] { display: none !important }`}</style>
    {!s.gun && <HandPanel />}
    {s.gun && !s.inventory && <style>{`
      [data-float-model]:has([data-ballistics]) [data-gun-tune],
      [data-float-model]:has([data-ballistics]) [data-hand-panel] { display: none !important }
    `}</style>}
    {s.gun && !s.inventory && <BallisticsPanel gun={s.gun} label={item.label}><GunFinish kit={st?.playKit()} key={s.gun.id} /></BallisticsPanel>}
    <ModPhysicsPanel stage={st} hidden={s.inventory} speed={s.slideSpeed} superSpeed={!!s.superSpeed}
      openPanels={openPanels} togglePanel={id => setOpenPanels(list => openPanel(list, id))} />
    {modHub.here && !s.inventory && (
      <ModHubPanel stage={st} onClose={modHub.close} />
    )}
    <div ref={self} data-play-hotbar="" onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}
      style={{ position: "absolute", left: room.left || "calc((100% - var(--pane-right, 0px) - var(--lab-w, 0px)) / 2)", bottom: lift, transform: "translateX(-50%)", zIndex: 4, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, fontFamily: "Inter, system-ui, sans-serif", userSelect: "none" }}>
      {!s.inventory && <div className="relative flex items-center gap-1">
        <Button size="xs" data-mod-hub-toggle="" aria-expanded={modHub.open} variant={modHub.open ? "subtle" : "default"}
          title="Mod Hub Home: 5 dedicated sandboxes & all Builder settings"
          onClick={modHub.toggle}>Mod Hub</Button>
        <Button size="xs" aria-expanded={showEggs} onClick={() => setShowEggs(!showEggs)}>Night Mobs</Button>
        {showEggs && <div className="absolute bottom-full left-1/2 mb-1 grid max-h-[48vh] w-64 -translate-x-1/2 grid-cols-2 gap-1 overflow-auto rounded-lg border border-border bg-panel p-2" onWheel={e => e.stopPropagation()}>
          <b className="col-span-2 text-large text-fg">Spawn Eggs</b>
          {eggs.map(egg => <Button key={egg.name} size="xs" variant="ghost" className="justify-start" onClick={() => spawn([egg])}>
            <span className="h-4 w-3 rounded-full" style={{ background: "radial-gradient(circle at 35% 35%, "+egg.spots+" 16%, transparent 18%), radial-gradient(circle at 65% 70%, "+egg.spots+" 20%, "+egg.shell+" 22%)" }} />
            {egg.name}
          </Button>)}
          <Button size="xs" className="col-span-2" onClick={() => spawn(eggs)}>Spawn Night Pack</Button>
        </div>}
      </div>}
      <div data-play-item-name="" style={{ maxWidth: size * SLOTS.length, textOverflow: "ellipsis", overflow: "hidden", fontSize: 11, fontWeight: 600, color: "#fff", textShadow: "0 1px 2px #000", height: 18, lineHeight: "18px", whiteSpace: "nowrap" }}>{item.label}{s.ammo ? <b data-gun-ammo="" style={{ marginLeft: 8, fontSize: 16, color: s.ammo.startsWith("0 ") ? "#ff8a7a" : "#fff" }}>{s.ammo}</b> : ""}{s.breaking ? ` · breaking ${Math.round((s.breaking.t / Math.max(0.01, s.breaking.total)) * 100)}%` : ""}</div>
      <div role="group" aria-label="Hotbar" className="flex gap-px rounded-lg border border-border bg-panel/90 p-0.5">
        {SLOTS.map((sl, i) => {
          const on = s.selected === i, entry = s.slots[i];
          const label = `${sl.key} · ${entry?.label ?? "Empty slot"}`;
          return <Button key={sl.key} data-play-slot={sl.key} aria-pressed={on} title={label} aria-label={label}
            variant={on ? "subtle" : "ghost"} className="shrink-0 p-0 aria-pressed:border-accent"
            style={{ width: size - 1, height: size }} onClick={() => press(i)}>
            {entry && <ItemIcon key={entry.url ?? entry.id} item={entry} size={size - 5} />}
            <span className="absolute right-0 bottom-0 rounded-sm bg-panel/90 px-0.5 text-small font-bold text-fg">{sl.key}</span>
          </Button>;
        })}
      </div>
    </div>
    {s.inventory && st && <Inventory stage={st} />}</>,
    host,
  );
}
