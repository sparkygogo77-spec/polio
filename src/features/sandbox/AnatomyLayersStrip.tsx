"use client";
/**
 * Floating Layered Anatomy & Progressive Wound Peel controls for the unified Builder.
 *
 * - `AnatomyLayersStrip`: compact pill + expandable floating inspector mounted inside the
 *   3D view console (`PlayBar.tsx`). Renders `null` for standard non-layered models so
 *   guns, props, and normal mobs stay completely untouched.
 * - `AnatomyLayersLiveSection`: embedded inside the floating Anatomy Wound Lab panel
 *   (`AnatomyPanel.tsx`), staying live-synced with the active 3D layered model via the
 *   shared per-root `AnatomyLayerController` registry.
 */
import * as React from "react";
import * as THREE from "three";
import { Crosshair, Layers, RotateCcw, X } from "lucide-react";
import { frameLoop } from "@/core/lib/atRest";
import type { ModelStage } from "@/features/models/viewer";
import {
  ANATOMY_PRESET_LABELS,
  ANATOMY_REGIONS,
  ANATOMY_TIER_LABELS,
  ANATOMY_TIERS,
  hasLayeredAnatomy,
  getAnatomyController,
  isAnatomyMeshVisible,
  regionDisplayLabel,
  type AnatomyLayerController,
  type AnatomyPresetId,
  type AnatomyRegion,
  type AnatomyTier,
} from "./anatomyLayers";

const QUICK_PRESETS: readonly AnatomyPresetId[] = [
  "intact",
  "peel_outer",
  "organs_xray",
  "skeleton_only",
  "full_autopsy",
];

function wakeStage(st: ModelStage | null | undefined) {
  if (!st) return;
  st.dirty = true;
  st.rest(false);
}

/** Shared hook subscribing cleanly to a Three.js model root's live `AnatomyLayerController`. */
function useAnatomyRoot(root: THREE.Object3D | null) {
  const ctrl = React.useMemo(() => {
    if (!root) return null;
    if (!hasLayeredAnatomy(root)) return null;
    return getAnatomyController(root);
  }, [root]);
  const [, bump] = React.useState(0);
  React.useEffect(() => {
    if (!ctrl) return;
    return ctrl.subscribe(() => bump((n) => n + 1));
  }, [ctrl]);
  return ctrl;
}

function selectedRoot(st?: ModelStage | null) {
  if (!st) return null;
  const guests = st.guests ?? [];
  const followed = st.followId && st.followId !== "main" && guests.find(g => g.id === st.followId);
  if (followed && hasLayeredAnatomy(followed.root)) return followed.root;
  if (hasLayeredAnatomy(st.root)) return st.root;
  return guests.find(g => hasLayeredAnatomy(g.root))?.root ?? null;
}

// Both inspectors control the same tool. Release it with the last view of this actor.
const clickModes = new WeakMap<AnatomyLayerController, { on: boolean; listeners: Set<() => void> }>();
function usePeelMode(ctrl: AnatomyLayerController | null) {
  const mode = React.useMemo(() => {
    if (!ctrl) return null;
    const entry = clickModes.get(ctrl) ?? { on: false, listeners: new Set<() => void>() };
    clickModes.set(ctrl, entry);
    return entry;
  }, [ctrl]);
  const subscribe = React.useMemo(() => (notify: () => void) => {
    mode?.listeners.add(notify);
    return () => {
      mode?.listeners.delete(notify);
      if (mode && !mode.listeners.size) mode.on = false;
    };
  }, [mode]);
  const on = React.useSyncExternalStore(subscribe, () => !!mode?.on, () => false);
  return [on, () => {
    if (!mode) return;
    mode.on = !mode.on;
    for (const notify of mode.listeners) notify();
  }] as const;
}

const handled = new WeakSet<PointerEvent>();
function useClickToPeel(stage: () => ModelStage | null, ctrl: AnatomyLayerController | null, enabled: boolean) {
  React.useEffect(() => {
    if (!enabled || !ctrl) return;
    const st = stage();
    const canvas = st?.renderer?.domElement;
    if (!st || !canvas) return;
    const blocked = () => st.flyer?.on || document.pointerLockElement ||
      document.querySelector("[data-markup-layer]") ||
      canvas.closest("[data-float-model]")?.querySelector("[data-model-board-markup], [data-model-round-desk]");
    let down: PointerEvent | null = null;
    const onDown = (e: PointerEvent) => {
      down = !down && e.button === 0 && e.isPrimary !== false && !blocked() ? e : null;
    };
    const cancel = () => { down = null; };
    const move = (e: PointerEvent) => {
      if (down && (down.pointerId !== e.pointerId || Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 6)) cancel();
    };
    const onUp = (e: PointerEvent) => {
      move(e);
      const click = down;
      cancel();
      if (!click || handled.has(e) || e.button !== 0 || blocked() || stage() !== st || selectedRoot(st) !== ctrl.root) return;
      const rect = canvas.getBoundingClientRect();
      if (!(rect.width > 0 && rect.height > 0)) return;
      const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2);
      const ray = new THREE.Raycaster();
      ctrl.root.updateWorldMatrix(true, true);
      ray.setFromCamera(ndc, st.camera);
      const first = ray.intersectObject(ctrl.root, true).find(({object}) => {
        if (!isAnatomyMeshVisible(object)) return false;
        for (let parent = object.parent; parent; parent = parent.parent) if (!parent.visible) return false;
        return ctrl.getClassification().meshes.some(m => m.node === object);
      });
      if (!first) return;
      handled.add(e);
      ctrl.hitObject(first.object, e.shiftKey ? 70 : 25);
      wakeStage(st);
    };
    const events = new AbortController();
    const options = { capture: true, signal: events.signal };
    canvas.addEventListener("pointerdown", onDown, options);
    canvas.addEventListener("pointermove", move, options);
    canvas.addEventListener("pointercancel", cancel, options);
    canvas.addEventListener("pointerup", onUp, options);
    return () => events.abort();
  }, [stage, ctrl, enabled]);
}

function AnatomyControlsBody({
  ctrl,
  onMutate,
  clickPeel,
  onToggleClickPeel,
  compact,
}: {
  ctrl: AnatomyLayerController;
  onMutate: () => void;
  clickPeel?: boolean;
  onToggleClickPeel?: () => void;
  compact?: boolean;
}) {
  const c = ctrl.getClassification();
  const s = ctrl.getState();
  const sum = ctrl.getSummary();

  const toggleTier = (tier: AnatomyTier) => {
    ctrl.toggleTier(tier);
    onMutate();
  };
  const runPreset = (preset: AnatomyPresetId) => {
    ctrl.applyPreset(preset);
    onMutate();
  };
  const stepRegion = (region: AnatomyRegion, delta: number) => {
    ctrl.peel(region, delta);
    onMutate();
  };
  const reset = () => {
    ctrl.reset();
    onMutate();
  };

  return (
    <div data-anatomy-controls="" className="flex flex-col gap-2 text-[11.5px]">
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Anatomy layer toggles">
        {ANATOMY_TIERS.map((tier) => {
          const count = c.tierCounts[tier];
          const on = s.visibleTiers[tier];
          return (
            <button
              key={tier}
              type="button"
              data-anatomy-tier={tier}
              disabled={!count}
              aria-pressed={on}
              title={
                count > 0
                  ? `${on ? "Hide" : "Show"} ${ANATOMY_TIER_LABELS[tier]} (${count} meshes)`
                  : `No ${ANATOMY_TIER_LABELS[tier].toLowerCase()} meshes on this model`
              }
              onClick={() => toggleTier(tier)}
              className="tactile inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold"
              style={{
                background: on ? "rgba(79,240,143,.22)" : "rgba(255,255,255,.07)",
                border: on ? "1px solid rgba(79,240,143,.55)" : "1px solid rgba(255,255,255,.16)",
                color: count === 0 ? "rgba(255,255,255,.45)" : on ? "#eafff2" : "#cbd5e1",
              }}
            >
              <span>{ANATOMY_TIER_LABELS[tier]}</span>
              <span className="opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Anatomy X-Ray presets">
        {QUICK_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            data-anatomy-preset={preset}
            onClick={() => runPreset(preset)}
            className="tactile rounded px-1.5 py-0.5 text-[10.5px] font-medium"
            style={{
              background: "rgba(255,255,255,.08)",
              border: "1px solid rgba(255,255,255,.16)",
              color: "#e2e8f0",
            }}
          >
            {ANATOMY_PRESET_LABELS[preset]}
          </button>
        ))}
        {onToggleClickPeel ? (
          <button
            type="button"
            data-anatomy-click-peel={clickPeel ? "on" : "off"}
            aria-pressed={clickPeel}
            title="Click directly on the 3D model to peel layers where you hit (Shift+Click for heavy round)"
            onClick={onToggleClickPeel}
            className="tactile inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-semibold"
            style={{
              background: clickPeel ? "rgba(255,92,92,.35)" : "rgba(255,255,255,.08)",
              border: clickPeel ? "1px solid rgba(255,110,110,.7)" : "1px solid rgba(255,255,255,.16)",
              color: clickPeel ? "#ffe5e5" : "#e2e8f0",
            }}
          >
            <Crosshair className="size-3" />
            {clickPeel ? "Click Peel ON" : "Click to Peel"}
          </button>
        ) : null}
        <button
          type="button"
          data-anatomy-reset=""
          title="Restore outer skin and reset all regional wound peels"
          onClick={reset}
          className="tactile ml-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-medium"
          style={{
            background: "rgba(255,255,255,.08)",
            border: "1px solid rgba(255,255,255,.16)",
            color: "#e2e8f0",
          }}
        >
          <RotateCcw className="size-3" />
          Reset
        </button>
      </div>

      <div
        className={compact ? "grid grid-cols-3 gap-1" : "grid grid-cols-2 gap-1"}
        role="group"
        aria-label="Regional wound peel depth"
      >
        {ANATOMY_REGIONS.map((region) => {
          const rState = s.regions[region];
          const label = regionDisplayLabel(region, c.isQuadruped);
          const count = c.regionCounts[region];
          return (
            <button
              key={region}
              type="button"
              data-anatomy-region={region}
              disabled={!count}
              data-depth={rState.depth}
              title={`Click to peel ${label} deeper (0..3); right-click to heal one layer (${count} meshes)`}
              onClick={() => stepRegion(region, rState.depth >= 3 ? -3 : 1)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                stepRegion(region, -1);
              }}
              className="tactile flex items-center justify-between rounded-md px-2 py-1 text-[11px]"
              style={{
                background:
                  rState.depth === 0
                    ? "rgba(255,255,255,.06)"
                    : rState.depth === 1
                      ? "rgba(255,168,52,.22)"
                      : rState.depth === 2
                        ? "rgba(239,68,68,.28)"
                        : "rgba(220,38,38,.42)",
                border:
                  rState.depth > 0
                    ? "1px solid rgba(255,120,90,.55)"
                    : "1px solid rgba(255,255,255,.14)",
                color: count === 0 ? "rgba(255,255,255,.45)" : "#f8fafc",
              }}
            >
              <span className="font-semibold">{label}</span>
              <span className="tabular-nums opacity-85">{rState.depth}/3</span>
            </button>
          );
        })}
      </div>

      <p data-anatomy-status="" role="status" className="m-0 text-[10.5px] text-white/70">
        {s.lastHit
          ? `Hit ${regionDisplayLabel(s.lastHit.region, c.isQuadruped)} → depth ${s.lastHit.depth}/3 (${s.lastHit.strippedTiers.join(", ") || "intact"} peeled)`
          : `${sum.visibleMeshes}/${c.meshes.length} meshes shown · ${c.boneContainers.length} bones locked`}
      </p>
    </div>
  );
}

/**
 * Compact floating control strip mounted inside the 3D view's console (`PlayBar.tsx`).
 * Automatically stays hidden (`null`) whenever the active model has no layered anatomy.
 */
export function AnatomyLayersStrip({
  stage,
  slim,
}: {
  stage: () => ModelStage | null;
  slim?: boolean;
}) {
  const [root, setRoot] = React.useState<THREE.Object3D | null>(null);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    let last: THREE.Object3D | null | undefined;
    const sync = () => {
      const next = selectedRoot(stage());
      if (next === last) return;
      last = next;
      setRoot(next);
      if (!next) {
        setOpen(false);
      }
    };
    sync();
    return frameLoop(sync);
  }, [stage]);

  const ctrl = useAnatomyRoot(root);
  const [clickPeel, toggleClickPeel] = usePeelMode(ctrl);
  const layered = !!ctrl?.getClassification().isLayered;
  useClickToPeel(stage, layered ? ctrl : null, layered && clickPeel);

  const inspector = React.useRef<HTMLElement>(null);
  React.useEffect(() => {
    const panel = inspector.current;
    if (!open || !panel) return;
    const anchor = panel.parentElement!;
    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const width = panel.offsetWidth;
      panel.style.left = Math.max(6, Math.min(rect.right - width, window.innerWidth - width - 6)) + "px";
      panel.style.top = Math.max(6, Math.min(rect.top - panel.offsetHeight - 6, window.innerHeight - panel.offsetHeight - 6)) + "px";
    };
    const outside = (e: PointerEvent) => {
      if (!anchor.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); setOpen(false); }
    };
    panel.showPopover?.();
    place();
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape, true);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, ctrl]);
  if (!layered || !ctrl) return null;

  const s = ctrl.getState();
  const peeledRegions = ANATOMY_REGIONS.filter((r) => s.regions[r].depth > 0).length;
  const hiddenTiers = ANATOMY_TIERS.filter((t) => !s.visibleTiers[t]).length;
  const activeCount = peeledRegions + hiddenTiers;

  return (
    <span
      data-anatomy-strip=""
      className="relative inline-flex shrink-0 items-center gap-1"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        data-anatomy-layers-toggle=""
        aria-expanded={open}
        aria-label="Layered anatomy & wound peel controls"
        title="Inspect anatomy layers (Outer, Muscle, Organs, Skeleton) and click-to-peel wounds"
        onClick={() => setOpen((v) => !v)}
        className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 font-semibold"
        style={{
          height: slim ? 22 : 26,
          fontSize: 11,
          color: "#fff",
          background:
            open || activeCount > 0 || clickPeel
              ? "rgba(79,240,143,.28)"
              : "rgba(255,255,255,.1)",
          border:
            open || activeCount > 0 || clickPeel
              ? "1px solid rgba(79,240,143,.6)"
              : "1px solid rgba(255,255,255,.22)",
        }}
      >
        <Layers className="size-3" />
        <span>Layers</span>
        {activeCount > 0 ? (
          <span
            className="rounded px-1 text-[9.5px] font-bold"
            style={{ background: "rgba(239,68,68,.75)", color: "#fff" }}
          >
            {activeCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <section
          ref={inspector}
          popover="manual"
          data-anatomy-popover=""
          aria-label="Layered Anatomy Inspector"
          className="fixed inset-auto m-0 max-h-[90dvh] w-[310px] max-w-[90vw] overflow-y-auto rounded-xl p-2.5 shadow-2xl"
          style={{
            background: "rgba(10,8,20,.94)",
            border: "1px solid rgba(79,240,143,.45)",
            color: "#f8fafc",
            zIndex: 20,
            fontFamily: "Inter, system-ui, sans-serif",
          }}
        >
          <header className="mb-2 flex items-center justify-between gap-2">
            <strong className="text-[12px] tracking-wide text-[#7bf5ad]">
              Layered Anatomy · Wound Peel
            </strong>
            <button
              type="button"
              data-anatomy-popover-close=""
              aria-label="Close anatomy layers panel"
              onClick={() => setOpen(false)}
              className="rounded p-0.5 text-white/75 hover:bg-white/10 hover:text-white"
            >
              <X className="size-3.5" />
            </button>
          </header>
          <AnatomyControlsBody
            ctrl={ctrl}
            compact
            clickPeel={clickPeel}
            onToggleClickPeel={toggleClickPeel}
            onMutate={() => wakeStage(stage())}
          />
        </section>
      ) : null}
    </span>
  );
}

type FloatModelsHook = {
  focused?: () => string | null;
  list?: () => { id: string; name: string }[];
  smart?: (id: string) => ModelStage | null;
};

function findActiveLayeredStage(): { stage: ModelStage; root: THREE.Object3D; label: string } | null {
  if (typeof window === "undefined") return null;
  const hook = (window as unknown as { __floatModels?: FloatModelsHook }).__floatModels;
  if (!hook?.smart) return null;
  const focusedId = hook.focused?.();
  const ids = [
    ...(focusedId ? [focusedId] : []),
    ...(hook.list?.().map((m) => m.id) ?? []),
  ];
  const seen = new Set<string>();
  for (const id of ids) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const st = hook.smart(id);
    if (!st) continue;
    const root = selectedRoot(st);
    if (root) {
      const guest = st.guests?.find(g => g.root === root);
      return { stage: st, root, label: guest?.name || guest?.id || st.name || "Active model" };
    }
  }
  return null;
}

/**
 * Live 3D Layered Anatomy section embedded inside Builder's floating Anatomy Wound Lab
 * (`src/features/models/wounds/AnatomyPanel.tsx`). Auto-binds to the active layered 3D
 * model in Builder, or accepts an explicit `root` for direct embedding/testing.
 */
export function AnatomyLayersLiveSection({
  root: explicitRoot,
}: {
  root?: THREE.Object3D | null;
}) {
  const [bound, setBound] = React.useState<{
    stage: ModelStage | null;
    root: THREE.Object3D | null;
    label: string;
  }>(() => ({
    stage: null,
    root: explicitRoot ?? null,
    label: explicitRoot?.name || "3D Anatomy Model",
  }));

  React.useEffect(() => {
    if (explicitRoot !== undefined) {
      setBound({
        stage: null,
        root: explicitRoot,
        label: explicitRoot?.name || "3D Anatomy Model",
      });
      return;
    }
    const poll = () => {
      const hit = findActiveLayeredStage();
      setBound((prev) => {
        if (prev.root === (hit?.root ?? null) && prev.stage === (hit?.stage ?? null)) {
          return prev;
        }
        return hit
          ? { stage: hit.stage, root: hit.root, label: hit.label }
          : { stage: null, root: null, label: "" };
      });
    };
    poll();
    if (typeof window === "undefined") return;
    const t = window.setInterval(poll, 500);
    return () => window.clearInterval(t);
  }, [explicitRoot]);

  const ctrl = useAnatomyRoot(bound.root);
  const [clickPeel, toggleClickPeel] = usePeelMode(ctrl);
  const getStage = React.useMemo(() => () => bound.stage, [bound.stage]);
  useClickToPeel(getStage, ctrl, clickPeel);
  if (!ctrl || !ctrl.getClassification().isLayered) {
    return (
      <div
        data-anatomy-live-idle=""
        className="rounded-md border border-border/60 bg-elevated/60 px-2 py-1.5 text-[11px] text-fg-muted"
      >
        Open a layered anatomy GLB in Builder for live 3D layer X-ray &amp; regional wound peel.
      </div>
    );
  }

  return (
    <div
      data-anatomy-live-section=""
      className="space-y-1.5 rounded-md border border-emerald-400/35 bg-black/30 p-2"
    >
      <div className="flex items-center justify-between text-[11px]">
        <strong className="text-emerald-300">Live 3D Layers</strong>
        <span className="truncate text-fg-muted" title={bound.label}>
          {bound.label}
        </span>
      </div>
      <AnatomyControlsBody ctrl={ctrl} clickPeel={clickPeel}
        onToggleClickPeel={bound.stage ? toggleClickPeel : undefined} onMutate={() => wakeStage(bound.stage)} />
    </div>
  );
}
