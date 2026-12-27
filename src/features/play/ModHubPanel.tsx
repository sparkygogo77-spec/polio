"use client";
/**
 * 🏠 MOD HUB SANDBOX PANEL (Goal 1):
 * Floating unified Builder panel giving 1-click access to all 5 dedicated Sandbox Presets
 * (Nuketown Match, Hostile Cave Arena, Moon Crater & Low-G, PixelGore+ Wound Lab, Co-Op Boss Arena),
 * every major Builder setting group (Gunplay/ADS, Movement/Slide/Flight, PixelGore+, Combat/TTK, Mobs/Bosses),
 * and a clean Reset to Default Sandbox action — all inside the existing shared Builder sandbox.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { GripVertical, Home, RotateCcw, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { Badge, Button, Segmented, Slider, Switch } from "@/core/ui";
import type { ModelStage } from "../models/viewer";
import { useSandbox } from "../creatures/sandbox";
import { HUB_GROUPS } from "../hub/mob/mobGroups";
import { followHelpers, mobOf } from "../hub/mob/mobKnobs";
import { MobGroups } from "../hub/mob/MobTools";
import { clearDayOverride, overrideDay, setDay, useDay } from "../models/engine/day";
import { clockOf } from "../models/engine/daylight";
import { TUNE as PLAYER_TUNE } from "../playtest/physics";
import { boundStage } from "../tune/stageSettings";
import { clearZombiesOverride, overrideZombies, useZombies } from "../zombies/tune";
import { HIGHLIGHT_EVENT, type HighlightDetail } from "../agents/coordpanel/groupChatModel";
import { defaultsFor, deriveBallistics, useBallistics, type FireMode } from "./ballistics";
import { createDefenseBuild } from "./defenseBuild";
import { openGunSettings } from "./gunSettings/store";
import type { PlayKit } from "./kit";
import type { DestructionPreset } from "./killstreakTablet";
import {
  MOD_HUB_PRESET_LIST,
  MOD_HUB_SETTING_GROUPS,
  NIGHT_MOB_SPAWN_EGGS,
  applyPresetToLiveSandbox,
  deriveCombatPreview,
  primaryGun,
  resetLiveSandbox,
  setBossScale,
  useModHub,
  type LiveKitLike,
  type LiveSandboxAdapters,
  type LiveStageLike,
  type ModHubPresetId,
  type ModHubTabId,
  type SkillPresetId,
} from "./modHubPresets";
import { useModPhysics } from "./modPhysics";
import {
  PIXELGORE_FIELDS,
  PIXELGORE_SWITCHES,
  resetPixelGoreSettings,
  updatePhysicsSettings,
  updatePixelGoreSettings,
  usePhysicsSettings,
  usePixelGoreSettings,
} from "./physicsSettings";
import { WEAPON_SHAPES, WEAPON_SHAPE_PROFILES, type WeaponShape } from "./pixelGore";
import { usePowerSlam, type LandingMode } from "./powerSlam";
import { sniperSight } from "./sniperAds";
import { useWallJump } from "./wallJump";

type Props = {
  stage?: ModelStage | null;
  kit?: PlayKit | null;
  onClose: () => void;
  onOpenLab?: (labId: string) => void;
};

const TABS: readonly { id: ModHubTabId; label: string }[] = [
  { id: "presets", label: "Sandboxes" },
  ...MOD_HUB_SETTING_GROUPS.map((g) => ({ id: g.id as ModHubTabId, label: g.shortLabel })),
];

const DESTRUCTION_OPTIONS: { value: DestructionPreset; label: string }[] = [
  { value: "map_safe", label: "Map-Safe" },
  { value: "tactical", label: "Tactical" },
  { value: "real_game_guided", label: "Full Blast" },
];

const SKILL_OPTIONS: { value: SkillPresetId; label: string }[] = [
  { value: "classic", label: "Classic" },
  { value: "balanced", label: "Balanced" },
  { value: "agility", label: "Agility" },
];

const LANDING_OPTIONS: { value: LandingMode; label: string }[] = [
  { value: "dissolve", label: "Dissolve" },
  { value: "plough", label: "Plough" },
  { value: "stop", label: "Stop" },
];

const FIRE_MODE_OPTIONS: { value: FireMode; label: string }[] = [
  { value: "Semi", label: "Semi" },
  { value: "Burst", label: "Burst" },
  { value: "Auto", label: "Auto" },
];

const DEFENSE_MAP_OPTIONS = [
  { value: "nuketown", label: "Nuketown" },
  { value: "hijacked", label: "Hijacked" },
  { value: "arena", label: "Arena" },
  { value: "moon_crater", label: "Moon" },
];

const DAY_PRESETS: readonly [string, number][] = [
  ["Morning", 7],
  ["Day", 10.5],
  ["Dusk", 17.6],
  ["Starfield", 0.5],
];

const WEAPON_SHAPE_OPTIONS = WEAPON_SHAPES.map((shape) => ({
  value: shape,
  label: WEAPON_SHAPE_PROFILES[shape].label,
}));

/** SandboxLabs draws this panel too, so its dock is fetched only when a shortcut needs it. */
const OwnLabs = React.lazy(() => import("./SandboxLabs").then((m) => ({ default: m.SandboxLabs })));

/** Asks a lab dock already on the page to open this lab. False when there is none, or it could not. */
function openInDock(labId: string, kit: PlayKit | null): boolean {
  if (!document.querySelector("[data-lab-dock]")) return false;
  const detail: HighlightDetail & { kit: PlayKit | null } = { kit, panel: "sandbox", selector: `[data-lab="${labId}"]`, label: "", ms: 1600, from: "modhub" };
  window.dispatchEvent(new CustomEvent(HIGHLIGHT_EVENT, { detail }));
  return !!detail.handled;
}

const PANEL_W = 416;
type PanelSpot = { left: number; top: number; maxHeight?: number };
/** Where the panel opens: at the view's right, beside its side pane and the cards docked there when there is room. */
function openingSpot(view: HTMLElement | null | undefined): PanelSpot {
  const root = view?.closest<HTMLElement>("[data-float-model]") ?? view;
  const box = root?.getBoundingClientRect();
  const width = Math.min(26 * (parseFloat(getComputedStyle(document.documentElement).fontSize) || PANEL_W / 26), window.innerWidth * 0.94);
  const pane = root ? parseFloat(getComputedStyle(root).getPropertyValue("--pane-right")) || 0 : 0;
  let right = Math.min(window.innerWidth, box?.right ?? window.innerWidth) - pane - 16;
  for (const card of document.querySelectorAll<HTMLElement>("[data-rate-corner] > *, [data-hand-panel], [data-physics-panel]")) {
    const r = card.getBoundingClientRect();
    if (r.width && r.height && r.left < right && r.right > right - width && r.left - 8 - width >= 8) right = r.left - 8;
  }
  const left = Math.max(8, right - width), top = Math.max(56, Math.min((box?.top ?? 0) + 56, window.innerHeight * 0.2));
  /* In Play it ends above the hotbar and the buttons over it. */
  const bar = document.querySelector("[data-play-hotbar]")?.getBoundingClientRect();
  const under = bar?.height && bar.left < left + width && bar.right > left ? bar.top - 8 - top : 0;
  return { left, top, maxHeight: under >= 240 ? under : undefined };
}

/** The one mob J has selected: the same folded settings as its own page. */
function SelectedMob({ stage }: { stage: ModelStage | null }) {
  const id = useSandbox((s) => s.selected);
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const mob = stage?.world && !(id === "main" ? stage.mainIsItem() : stage.guest(id ?? "")?.item) ? mobOf(stage, id ?? "") : null;
  const shown = !!mob;
  /* its health moves by itself, and a hitbox ring follows it */
  React.useEffect(() => {
    if (!stage || !shown) return;
    const t = window.setInterval(() => { followHelpers(stage); redraw(); }, 400);
    return () => window.clearInterval(t);
  }, [stage, shown]);
  if (!stage || !mob) return <p className="text-small text-fg-muted" data-mod-hub-mob="">Select a mob in the sandbox to change its settings.</p>;
  return (
    <div className="space-y-1.5" data-mod-hub-mob={mob.id}>
      <h3 className="truncate text-small font-medium">{mob.name}</h3>
      <div className="flex flex-col gap-2 rounded-lg p-1.5 text-small" style={{ background: "#120c22" }}>
        <MobGroups key={mob.id} st={stage} mob={mob} item={false} only={HUB_GROUPS} done={redraw} />
      </div>
    </div>
  );
}

export function ModHubPanel({ stage, kit, onClose, onOpenLab }: Props) {
  const hub = useModHub();
  const physics = usePhysicsSettings();
  const gore = usePixelGoreSettings();
  const modPhys = useModPhysics();
  const wallJump = useWallJump();
  const landingMode = usePowerSlam((s) => s.mode);
  const day = useDay();
  const zombies = useZombies();
  const [query, setQuery] = React.useState("");
  const [pos, setPos] = React.useState<PanelSpot | null>(null);
  const [behindLab, setBehindLab] = React.useState(false);
  const [ownLab, setOwnLab] = React.useState<{ id: string; n: number } | null>(null);
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const drag = React.useRef<{ x: number; y: number } | null>(null);
  const boxRef = React.useRef<HTMLElement>(null);

  const candidate = stage === undefined ? boundStage() : stage;
  const liveStage = kit && candidate?.playKit() !== kit ? null : candidate;
  const liveKit = kit ?? liveStage?.playKit?.() ?? null;
  const player = liveStage?.flyer?.player;
  const held = liveKit?.hotbar?.held;
  const sniperHeld = held?.kind === "gun" && !!sniperSight(`${held.label} ${held.id} ${held.url ?? ""}`, "", false);

  const openLab = (labId: string) => {
    setBehindLab(true);
    if (onOpenLab) onOpenLab(labId);
    else if (!openInDock(labId, liveKit)) setOwnLab((was) => ({ id: labId, n: (was?.n ?? 0) + 1 }));
  };

  React.useLayoutEffect(() => {
    setPos((was) => was ?? openingSpot(liveStage?.renderer?.domElement));
    const resize = () => setPos(openingSpot(liveStage?.renderer?.domElement));
    window.addEventListener("resize", resize);
    /* The panel needs the cursor. */
    if (liveStage?.flyer?.on) liveStage.flyer.freeMouse();
    return () => window.removeEventListener("resize", resize);
  }, [liveStage]);

  /* Esc: the search first, then the panel. On the window, ahead of the page (the focus may be anywhere); Fly leaves it to us. */
  const escape = React.useRef(() => {});
  React.useEffect(() => {
    escape.current = () => (query ? setQuery("") : onClose());
  });
  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("[data-markup-layer],[data-play-inventory]")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) escape.current();
    };
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  }, []);

  const adapters = React.useCallback((): LiveSandboxAdapters => ({
    stage: liveStage as unknown as LiveStageLike | null,
    kit: liveKit as unknown as LiveKitLike | null,
    preserveCamera: true,
    /* over J's own time and sliders for this session, never saved as his */
    setDay: overrideDay,
    clearDay: clearDayOverride,
    setZombies: ({ on, startRound, gameSpeed }) => {
      overrideZombies({ ...(startRound !== undefined ? { startRound } : {}), ...(gameSpeed !== undefined ? { gameSpeed } : {}) });
      useZombies.getState().set({ on, tuneOpen: false });
    },
    clearZombies: () => {
      clearZombiesOverride();
      useZombies.getState().set({ on: false, tuneOpen: false });
    },
  }), [liveStage, liveKit]);

  const launchPreset = (presetId: ModHubPresetId) => {
    if (!liveStage) {
      useModHub.setState({ statusNote: "Open Mod Hub from the model you want to play." });
      return;
    }
    applyPresetToLiveSandbox(presetId, adapters());
    redraw();
  };

  const resetSandbox = () => {
    if (!liveStage) {
      useModHub.setState({ statusNote: "Open Mod Hub from the model you want to reset." });
      return;
    }
    resetLiveSandbox(adapters());
    redraw();
  };

  const gun = held?.kind === "gun" ? liveKit?.gun : null;
  const fallback = primaryGun(hub.config);
  const activeGunId = gun?.gunId() || fallback?.url || fallback?.id || "modhub_primary";
  const activeGunName = gun?.gunName() || fallback?.label || "M1911";
  const savedBallistics = useBallistics((s) => s.guns[activeGunId]);
  const ballistics = savedBallistics ?? {
    ...defaultsFor(activeGunName),
    mode: hub.config.combat.fireMode,
    rpm: hub.config.combat.rpm,
    bulletMm: hub.config.combat.bulletMm,
    power: hub.config.combat.gunPower,
    chipScale: hub.config.combat.chipScale,
    kickScale: hub.config.combat.kickScale,
  };
  const gunStats = deriveBallistics(activeGunName, ballistics);
  const combatPreview = deriveCombatPreview(hub.config, "M4");

  const patchBallistics = (patch: Partial<{ mode: FireMode; rpm: number; bulletMm: number; power: number; chipScale: number; kickScale: number }>) => {
    useBallistics.getState().update(activeGunId, activeGunName, patch);
    hub.patchConfig({
      combat: {
        ...(patch.mode ? { fireMode: patch.mode } : {}),
        ...(patch.rpm !== undefined ? { rpm: patch.rpm } : {}),
        ...(patch.bulletMm !== undefined ? { bulletMm: patch.bulletMm } : {}),
        ...(patch.power !== undefined ? { gunPower: patch.power } : {}),
        ...(patch.chipScale !== undefined ? { chipScale: patch.chipScale } : {}),
        ...(patch.kickScale !== undefined ? { kickScale: patch.kickScale } : {}),
      },
    });
    liveStage?.wakeFights?.();
  };

  const q = query.trim().toLowerCase();
  const filteredPresets = MOD_HUB_PRESET_LIST.filter(
    (p) =>
      !q ||
      `${p.name} ${p.tagline} ${p.description} ${p.goalTag} ${p.badges.join(" ")}`.toLowerCase().includes(q),
  );
  const matchedGroups = MOD_HUB_SETTING_GROUPS.filter(
    (g) => !q || `${g.label} ${g.summary} ${g.keywords.join(" ")}`.toLowerCase().includes(q),
  );

  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  const panel = (
    <aside
      ref={boxRef}
      role="dialog"
      aria-label="Mod Hub Sandbox"
      data-mod-hub-panel=""
      data-mod-hub-preset={hub.activePresetId ?? "default"}
      onPointerDown={stop}
      onPointerUp={stop}
      onWheel={stop}
      onKeyDown={stop}
      style={{ ...(pos ?? { right: 16, top: 56 }), zIndex: behindLab ? 55 : 165 }}
      className="fixed flex max-h-[min(76dvh,calc(100dvh-8.5rem))] w-[min(26rem,94vw)] flex-col overflow-hidden rounded-xl border border-border-strong bg-panel/95 text-plain text-fg shadow-2xl backdrop-blur-md select-none"
    >
      {/* Header */}
      <header className="flex shrink-0 items-center gap-1.5 border-b border-border bg-panel px-2.5 py-2">
        <div
          className="flex min-w-0 flex-1 cursor-grab touch-none items-center gap-1.5 active:cursor-grabbing"
          onPointerDown={(e) => {
            if (e.button !== 0 || !boxRef.current) return;
            const r = boxRef.current.getBoundingClientRect();
            drag.current = { x: e.clientX - r.left, y: e.clientY - r.top };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!drag.current || !boxRef.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            setPos({
              left: Math.max(8, Math.min(window.innerWidth - boxRef.current.offsetWidth - 8, e.clientX - drag.current.x)),
              top: Math.max(8, Math.min(window.innerHeight - boxRef.current.offsetHeight - 8, e.clientY - drag.current.y)),
            });
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
        >
          <GripVertical className="size-3.5 shrink-0 text-fg-muted" />
          <Home className="size-3.5 shrink-0 text-accent" />
          <strong className="truncate text-large">Mod Hub</strong>
          <Badge variant={hub.activePresetId ? "accent" : "outline"} className="ml-1 shrink-0 text-[10px]">
            {hub.activePresetId
              ? MOD_HUB_PRESET_LIST.find((p) => p.id === hub.activePresetId)?.shortName ?? "Custom"
              : "Default"}
          </Badge>
        </div>
        <Button
          size="xs"
          variant="ghost"
          data-mod-hub-reset=""
          title="Reset to Default Sandbox (preserves camera, tabs & ratings)"
          onClick={resetSandbox}
        >
          <RotateCcw className="size-3" /> Reset
        </Button>
        <Button size="iconXs" variant="ghost" aria-label="Close Mod Hub" onClick={onClose}>
          <X className="size-3.5" />
        </Button>
      </header>

      {/* Search & Unified Setting Group Tabs */}
      <div className="shrink-0 space-y-1.5 border-b border-border px-2.5 py-2">
        <label className="flex h-7 items-center gap-1.5 rounded-md border border-border bg-elevated/40 px-2 text-fg-muted">
          <Search className="size-3.5 shrink-0" />
          <input
            type="search"
            data-mod-hub-search=""
            aria-label="Search Mod Hub presets and settings"
            placeholder="Find a sandbox or setting…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={stop}
            className="min-w-0 flex-1 bg-transparent text-small text-fg outline-none placeholder:text-fg-muted"
          />
        </label>
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Mod Hub sections">
          {TABS.map((tab) => {
            const active = hub.activeTab === tab.id;
            return (
              <Button
                key={tab.id}
                role="tab"
                size="xs"
                data-mod-hub-tab={tab.id}
                aria-selected={active}
                variant={active ? "primary" : "ghost"}
                onClick={() => hub.setTab(tab.id)}
              >
                {tab.label}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Body */}
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain p-2.5">
        {/* Live Telemetry Banner */}
        <div
          data-mod-hub-status=""
          className="flex flex-wrap items-center justify-between gap-1 rounded-lg border border-border bg-elevated/40 px-2 py-1.5 text-small"
        >
          <span className="truncate font-medium text-fg">{hub.statusNote}</span>
          <span className="tabular-nums text-fg-muted">
            {physics.gravityScale.toFixed(2)}×G · {clockOf(day.hour)} · {WEAPON_SHAPE_PROFILES[gore.weaponShape].label}
          </span>
        </div>

        {/* Search quick-jumps across setting groups */}
        {q && matchedGroups.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-elevated/30 p-1.5 text-small">
            <span className="text-fg-muted">Jump to:</span>
            {matchedGroups.map((g) => (
              <Button key={g.id} size="xs" variant="subtle" onClick={() => { hub.setTab(g.id); setQuery(""); }}>
                {g.label}
              </Button>
            ))}
          </div>
        )}

        {/* TAB 0: 5 DEDICATED 1-CLICK SANDBOX PRESETS */}
        {hub.activeTab === "presets" && (
          <div className="space-y-2" data-mod-hub-presets="">
            <div className="flex items-center justify-between text-small text-fg-muted">
              <span>5 dedicated sandboxes · shared Builder world</span>
              <span>{liveStage ? "Stage live" : "Config ready"}</span>
            </div>
            {filteredPresets.map((preset) => {
              const active = hub.activePresetId === preset.id;
              return (
                <section
                  key={preset.id}
                  data-mod-hub-preset-card={preset.id}
                  className={`space-y-1.5 rounded-lg border p-2.5 transition-colors ${
                    active ? "border-accent bg-accent-soft/40" : "border-border bg-elevated/35"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          aria-hidden
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ background: preset.accent }}
                        />
                        <h3 className="truncate font-semibold text-fg">{preset.name}</h3>
                        <span className="text-[10px] text-fg-muted">{preset.goalTag}</span>
                      </div>
                      <p className="mt-0.5 text-small text-fg-muted">{preset.tagline}</p>
                    </div>
                    <Button
                      size="xs"
                      data-mod-hub-launch={preset.id}
                      variant={active ? "primary" : "default"}
                      aria-pressed={active}
                      onClick={() => launchPreset(preset.id)}
                    >
                      <Sparkles className="size-3" /> {active ? "Re-Apply" : "Launch"}
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {preset.badges.map((badge) => (
                      <span
                        key={badge}
                        className="rounded border border-border bg-panel/80 px-1.5 py-0.5 text-[10.5px] text-fg-muted"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                </section>
              );
            })}
            {!filteredPresets.length && (
              <p role="status" className="py-4 text-center text-small text-fg-muted">
                No sandbox preset matches &ldquo;{query}&rdquo;.
              </p>
            )}
            <Button
              size="sm"
              variant="outline"
              data-mod-hub-reset-full=""
              className="w-full"
              onClick={resetSandbox}
            >
              <RotateCcw className="size-3.5" /> Reset to Default Sandbox
            </Button>
          </div>
        )}

        {/* TAB 1: GUNPLAY & ADS */}
        {hub.activeTab === "gunplay" && (
          <div className="space-y-2.5" data-mod-hub-section="gunplay">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold">Gunplay &amp; ADS</h3>
                <p className="text-small text-fg-muted">Active weapon: {activeGunName}</p>
              </div>
              <Button size="xs" variant="subtle" disabled={!gun} title={gun ? undefined : "Hold a gun first"} onClick={() => openGunSettings("aim")}>
                <SlidersHorizontal className="size-3" /> Gun Settings (B)
              </Button>
            </div>
            <div className="space-y-1">
              <span className="text-small text-fg-muted">Fire Mode</span>
              <Segmented
                size="xs"
                aria-label="Fire Mode"
                className="w-full [&_button]:flex-1"
                value={ballistics.mode}
                onChange={(v) => patchBallistics({ mode: v as FireMode })}
                options={FIRE_MODE_OPTIONS}
              />
            </div>
            <div>
              <div className="flex justify-between text-small text-fg-muted">
                <span>Fire Rate Cap</span>
                <b className="text-fg tabular-nums">{ballistics.rpm} RPM</b>
              </div>
              <Slider
                aria-label="Fire Rate Cap"
                min={60}
                max={1200}
                step={10}
                value={[ballistics.rpm]}
                onValueChange={([v]) => patchBallistics({ rpm: v! })}
              />
            </div>
            <div>
              <div className="flex justify-between text-small text-fg-muted">
                <span>Bullet Caliber</span>
                <b className="text-fg tabular-nums">{ballistics.bulletMm.toFixed(2)} mm</b>
              </div>
              <Slider
                aria-label="Bullet Caliber"
                min={4}
                max={25}
                step={0.1}
                value={[ballistics.bulletMm]}
                onValueChange={([v]) => patchBallistics({ bulletMm: v! })}
              />
            </div>
            <div>
              <div className="flex justify-between text-small text-fg-muted">
                <span>Gun Power</span>
                <b className="text-fg tabular-nums">{ballistics.power.toFixed(1)}×</b>
              </div>
              <Slider
                aria-label="Gun Power"
                min={0.5}
                max={6}
                step={0.1}
                value={[ballistics.power]}
                onValueChange={([v]) => patchBallistics({ power: v! })}
              />
            </div>
            <div>
              <div className="flex justify-between text-small text-fg-muted">
                <span>Destruction / Chip Force</span>
                <b className="text-fg tabular-nums">{(ballistics.chipScale ?? 1).toFixed(2)}×</b>
              </div>
              <Slider
                aria-label="Destruction Chip Force"
                min={0.2}
                max={3}
                step={0.05}
                value={[ballistics.chipScale ?? 1]}
                onValueChange={([v]) => patchBallistics({ chipScale: v! })}
              />
            </div>
            <div>
              <div className="flex justify-between text-small text-fg-muted">
                <span>Pistol Shake Limit</span>
                <b className="text-fg tabular-nums">{physics.pistolShakeCapDeg.toFixed(2)}°</b>
              </div>
              <Slider
                aria-label="Pistol Shake Limit"
                min={0.2}
                max={2}
                step={0.05}
                value={[physics.pistolShakeCapDeg]}
                onValueChange={([v]) => updatePhysicsSettings({ pistolShakeCapDeg: v! })}
              />
            </div>
            <p className="rounded-md border border-border bg-elevated/40 p-2 text-small text-fg-muted tabular-nums">
              {gunStats.velocity} m/s · {gunStats.damage} dmg · {gunStats.impact.toFixed(2)}× push · carves{" "}
              {gunStats.radius} blk · head burst {gunStats.canBurst ? "ON" : "OFF"}
            </p>
            <div className="flex flex-wrap gap-1">
              <Button size="xs" variant="ghost" onClick={() => openLab("adsView")}>ADS Viewmodel Lab</Button>
              <Button size="xs" variant="ghost" onClick={() => openLab("recoilPellets")}>Recoil &amp; Pellets</Button>
              <Button size="xs" variant="ghost" disabled={!sniperHeld} title={sniperHeld ? undefined : "Hold a sniper first"} onClick={() => openLab("sniper")}>Sniper ADS</Button>
            </div>
          </div>
        )}

        {/* TAB 2: MOVEMENT, SLIDE & FLIGHT */}
        {hub.activeTab === "movement" && (
          <div className="space-y-2.5" data-mod-hub-section="movement">
            <div>
              <div className="flex justify-between text-small text-fg-muted">
                <span>Gravity Multiplier</span>
                <b className="text-fg tabular-nums">
                  {physics.gravityScale.toFixed(2)}× ({PLAYER_TUNE.gravity.toFixed(1)} b/s²)
                </b>
              </div>
              <Slider
                aria-label="Gravity Multiplier"
                min={0.1}
                max={2.5}
                step={0.05}
                value={[physics.gravityScale]}
                onValueChange={([v]) => {
                  if (!Number.isFinite(v)) return;
                  const { gravity } = hub.patchConfig({ gravity: { gravityScale: v } });
                  updatePhysicsSettings({ gravityScale: gravity.gravityScale });
                  PLAYER_TUNE.gravity = gravity.playerGravity;
                }}
              />
            </div>
            <div>
              <div className="flex justify-between text-small text-fg-muted">
                <span>Jump Launch Speed</span>
                <b className="text-fg tabular-nums">{PLAYER_TUNE.jump.toFixed(1)} b/s</b>
              </div>
              <Slider
                aria-label="Jump Launch Speed"
                min={2}
                max={20}
                step={0.2}
                value={[PLAYER_TUNE.jump]}
                onValueChange={([v]) => {
                  if (!Number.isFinite(v)) return;
                  PLAYER_TUNE.jump = hub.patchConfig({ gravity: { jumpSpeed: v } }).gravity.jumpSpeed;
                  redraw();
                }}
              />
            </div>
            <div>
              <div className="flex justify-between text-small text-fg-muted">
                <span>Flight Speed</span>
                <b className="text-fg tabular-nums">{PLAYER_TUNE.flySpeed.toFixed(0)} b/s</b>
              </div>
              <Slider
                aria-label="Flight Speed"
                min={10}
                max={150}
                step={2}
                value={[PLAYER_TUNE.flySpeed]}
                onValueChange={([v]) => {
                  if (!Number.isFinite(v)) return;
                  PLAYER_TUNE.flySpeed = hub.patchConfig({ gravity: { flySpeed: v } }).gravity.flySpeed;
                  if (player) player.speed = Math.max(10.92, PLAYER_TUNE.flySpeed * 0.25);
                  redraw();
                }}
              />
            </div>
            <div className="space-y-1 border-t border-border pt-2">
              <div className="flex justify-between text-small text-fg-muted">
                <span>Sky &amp; Time of Day</span>
                <b className="text-fg tabular-nums">{clockOf(day.hour)}</b>
              </div>
              <div className="flex flex-wrap gap-1">
                {DAY_PRESETS.map(([label, hour]) => (
                  <Button
                    key={label}
                    size="xs"
                    variant={Math.abs(day.hour - hour) < 0.4 ? "subtle" : "ghost"}
                    onClick={() => {
                      setDay({ hour, run: false });
                      hub.patchConfig({ lighting: { hour, starfield: hour <= 2 || hour >= 22 } });
                    }}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5 border-t border-border pt-2 text-small">
              <label className="flex items-center justify-between gap-2">
                <span>Super Speed</span>
                <Switch
                  size="sm"
                  aria-label="Super Speed"
                  disabled={!player}
                  checked={!!player?.superSpeed}
                  onCheckedChange={(on) => {
                    if (player) player.superSpeed = on;
                    hub.patchConfig({ movement: { superSpeed: on } });
                    redraw();
                  }}
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>Titanfall Slide &amp; Slide-Hop</span>
                <Switch
                  size="sm"
                  aria-label="Titanfall Slide"
                  checked={modPhys.slideEnabled}
                  onCheckedChange={(slideEnabled) => modPhys.update({ slideEnabled })}
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>Frost Walker Long Glide</span>
                <Switch
                  size="sm"
                  aria-label="Frost Walker"
                  checked={modPhys.frostWalker}
                  onCheckedChange={(frostWalker) => modPhys.update({ frostWalker })}
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>Wall-Jump &amp; Gun Flip</span>
                <Switch
                  size="sm"
                  aria-label="Wall-Jump Physics"
                  checked={wallJump.enabled}
                  onCheckedChange={(enabled) => wallJump.update({ enabled })}
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>Survival Mode (No Double-Space Fly)</span>
                <Switch
                  size="sm"
                  aria-label="Survival Mode No Fly"
                  checked={wallJump.survivalNoFly}
                  onCheckedChange={(survivalNoFly) => {
                    wallJump.update({ survivalNoFly });
                    hub.patchConfig({ movement: { survivalNoFly } });
                    if (survivalNoFly && liveStage?.flyer?.play && player?.mode === "fly") player.setMode("walk");
                  }}
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>Time-Slow Bubble &amp; Water Running</span>
                <Switch
                  size="sm"
                  aria-label="Time-Slow and Water Run"
                  checked={modPhys.timeSlowEnabled && modPhys.waterRunEnabled}
                  onCheckedChange={(on) => modPhys.update({ timeSlowEnabled: on, waterRunEnabled: on })}
                />
              </label>
            </div>
            <div className="space-y-1 border-t border-border pt-2">
              <span className="text-small text-fg-muted">Power Landing Mode</span>
              <Segmented
                size="xs"
                aria-label="Power Landing Mode"
                className="w-full [&_button]:flex-1"
                value={landingMode}
                onChange={(v) => usePowerSlam.getState().setMode(v as LandingMode)}
                options={LANDING_OPTIONS}
              />
            </div>
          </div>
        )}

        {/* TAB 3: PIXELGORE+ WOUNDS & CORPSES */}
        {hub.activeTab === "pixelgore" && (
          <div className="space-y-2.5" data-mod-hub-section="pixelgore">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">PixelGore+ Wounds &amp; Corpses</h3>
              <Button size="xs" variant="subtle" onClick={() => resetPixelGoreSettings()}>Reset Gore+</Button>
            </div>
            <div className="space-y-1">
              <span className="text-small text-fg-muted">Weapon Wound Shape</span>
              <Segmented
                size="xs"
                aria-label="PixelGore Weapon Wound Shape"
                className="grid h-auto grid-cols-3 gap-1 p-1 [&_button]:h-6 [&_button]:justify-center"
                value={gore.weaponShape}
                onChange={(v) => {
                  updatePixelGoreSettings({ weaponShape: v as WeaponShape });
                  hub.patchConfig({ pixelGore: { weaponShape: v as WeaponShape } });
                }}
                options={WEAPON_SHAPE_OPTIONS}
              />
            </div>
            <div className="space-y-1 text-small">
              {PIXELGORE_SWITCHES.map((key) => {
                const label = PIXELGORE_FIELDS[key].label;
                return (
                  <label key={key} className="flex items-center justify-between gap-2">
                    <span>{label}</span>
                    <Switch
                      size="sm"
                      aria-label={label}
                      checked={gore[key]}
                      onCheckedChange={(checked) => {
                        updatePixelGoreSettings({ [key]: checked });
                        hub.patchConfig({ pixelGore: { [key]: checked } });
                      }}
                    />
                  </label>
                );
              })}
            </div>
            <div>
              <div className="flex justify-between text-small text-fg-muted">
                <span>Corpse Decay Speed</span>
                <b className="text-fg tabular-nums">
                  {gore.decayMinutes <= 0 ? "Frozen" : `${gore.decayMinutes.toFixed(1)} min`}
                </b>
              </div>
              <Slider
                aria-label="Corpse Decay Speed"
                min={PIXELGORE_FIELDS.decayMinutes.min}
                max={PIXELGORE_FIELDS.decayMinutes.max}
                step={PIXELGORE_FIELDS.decayMinutes.step}
                value={[gore.decayMinutes]}
                onValueChange={([v]) => {
                  updatePixelGoreSettings({ decayMinutes: v! });
                  hub.patchConfig({ pixelGore: { decayMinutes: v! } });
                }}
              />
            </div>
            <div>
              <div className="flex justify-between text-small text-fg-muted">
                <span>Limb Dismember Force</span>
                <b className="text-fg tabular-nums">{physics.dismemberForceThreshold.toFixed(2)}×</b>
              </div>
              <Slider
                aria-label="Limb Dismember Force"
                min={0.3}
                max={2}
                step={0.05}
                value={[physics.dismemberForceThreshold]}
                onValueChange={([v]) => updatePhysicsSettings({ dismemberForceThreshold: v! })}
              />
            </div>
            <div className="flex flex-wrap gap-1 pt-1">
              <Button size="xs" variant="default" onClick={() => launchPreset("pixelgore_wound_lab")}>
                Launch Wound Lab Sandbox
              </Button>
              <Button size="xs" variant="ghost" onClick={() => openLab("anatomy")}>
                Anatomy Preview
              </Button>
            </div>
          </div>
        )}

        {/* TAB 4: COMBAT, TTK & PENETRATION */}
        {hub.activeTab === "combat" && (
          <div className="space-y-2.5" data-mod-hub-section="combat">
            <div className="space-y-1">
              <span className="text-small text-fg-muted">Skill Ceiling &amp; TTK Profile · S&amp;D preview</span>
              <Segmented
                size="xs"
                aria-label="Skill Ceiling Profile (S&amp;D preview)"
                className="w-full [&_button]:flex-1"
                value={hub.config.combat.skillPreset}
                onChange={(v) => hub.patchConfig({ combat: { skillPreset: v as SkillPresetId } })}
                options={SKILL_OPTIONS}
              />
            </div>
            <div>
              <div className="flex justify-between text-small text-fg-muted">
                <span>Body Bullets to Kill · S&amp;D preview</span>
                <b className="text-fg tabular-nums">{hub.config.combat.bulletsToKillBody} shots</b>
              </div>
              <Slider
                aria-label="Body Bullets to Kill (S&amp;D preview)"
                min={2}
                max={12}
                step={1}
                value={[hub.config.combat.bulletsToKillBody]}
                onValueChange={([v]) => hub.patchConfig({ combat: { bulletsToKillBody: v! } })}
              />
            </div>
            <p className="rounded-md border border-border bg-elevated/40 p-2 text-small text-fg-muted tabular-nums">
              M4 Body: <b className="text-fg">{combatPreview.body.hp.toFixed(1)} HP</b> ({combatPreview.body.shots ?? "—"} stk) ·
              Head: <b className="text-fg">{combatPreview.head.hp.toFixed(1)} HP</b> ({combatPreview.head.shots ?? "—"} stk) ·
              Anti-1-Shot cap {Math.round(combatPreview.rules.skill.antiOneShotCap * 100)}%
            </p>
            <div className="space-y-1 border-t border-border pt-2">
              <div className="flex justify-between text-small text-fg-muted">
                <span>Destruction Mode · S&amp;D preview</span>
                <b className="text-fg tabular-nums">{Math.round(hub.config.combat.blockDestruction * 100)}% blocks</b>
              </div>
              <Segmented
                size="xs"
                aria-label="Destruction Mode (S&amp;D preview)"
                className="w-full [&_button]:flex-1"
                value={hub.config.combat.destructionPreset}
                onChange={(v) => hub.patchConfig({ combat: { destructionPreset: v as DestructionPreset } })}
                options={DESTRUCTION_OPTIONS}
              />
            </div>
            <div className="space-y-1.5 border-t border-border pt-2">
              <label className="flex items-center justify-between gap-2 text-small">
                <span>Limit Defense Blocks ({combatPreview.defenseCap || 16} cap)</span>
                <Switch
                  size="sm"
                  aria-label="Limit Defense Blocks"
                  checked={hub.config.combat.defenseLimited}
                  onCheckedChange={(defenseLimited) => {
                    const map = hub.config.combat.defenseMap ?? "nuketown";
                    hub.patchConfig({ combat: { defenseLimited, defenseMap: map } });
                    liveKit?.edits?.setDefenseBudget(defenseLimited ? createDefenseBuild(map) : undefined);
                  }}
                />
              </label>
              <Segmented
                size="xs"
                aria-label="Defense Map Preset"
                className="w-full [&_button]:flex-1"
                value={hub.config.combat.defenseMap ?? "nuketown"}
                onChange={(v) => {
                  const defenseMap = v as "nuketown" | "hijacked" | "arena" | "moon_crater";
                  hub.patchConfig({ combat: { defenseMap } });
                  if (hub.config.combat.defenseLimited) {
                    liveKit?.edits?.setDefenseBudget(createDefenseBuild(defenseMap));
                  }
                }}
                options={DEFENSE_MAP_OPTIONS}
              />
            </div>
            <div className="flex flex-wrap gap-1 pt-1">
              <Button size="xs" variant="default" onClick={() => launchPreset("nuketown_match")}>
                Launch Nuketown Match
              </Button>
              <Button size="xs" variant="ghost" onClick={() => openLab("sndMatch")}>
                S&amp;D + TTK Lab
              </Button>
            </div>
          </div>
        )}

        {/* TAB 5: MOBS & BOSSES */}
        {hub.activeTab === "mobs" && (
          <div className="space-y-2.5" data-mod-hub-section="mobs">
            <SelectedMob stage={liveStage} />
            <label className="flex items-center justify-between gap-2 text-small font-medium">
              <span>BO3 Zombies Wave Mode</span>
              <Switch
                size="sm"
                aria-label="BO3 Zombies Wave Mode"
                checked={zombies.on}
                onCheckedChange={(on) => {
                  useZombies.getState().set({ on, tuneOpen: false });
                  hub.patchConfig({ mobs: { zombiesMode: on } });
                }}
              />
            </label>
            <div>
              <div className="flex justify-between text-small text-fg-muted">
                <span>Zombie Start Round</span>
                <b className="text-fg tabular-nums">Round {zombies.tune.startRound}</b>
              </div>
              <Slider
                aria-label="Zombie Start Round"
                min={1}
                max={50}
                step={1}
                value={[zombies.tune.startRound]}
                onValueChange={([v]) => {
                  useZombies.getState().setTune({ startRound: v! });
                  hub.patchConfig({ mobs: { zombieStartRound: v! } });
                }}
              />
            </div>
            <div>
              <div className="flex justify-between text-small text-fg-muted">
                <span>Zombie Crawl Speed Cap</span>
                <b className="text-fg tabular-nums">{physics.zombieCrawlSpeedCap.toFixed(2)}× walk</b>
              </div>
              <Slider
                aria-label="Zombie Crawl Speed Cap"
                min={0.15}
                max={0.6}
                step={0.01}
                value={[physics.zombieCrawlSpeedCap]}
                onValueChange={([v]) => updatePhysicsSettings({ zombieCrawlSpeedCap: v! })}
              />
            </div>
            <div className="space-y-1.5 border-t border-border pt-2">
              <div className="flex items-center justify-between text-small">
                <span className="font-medium">Spawn Hostile Mobs</span>
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={!liveKit || !liveStage?.flyer?.play}
                  onClick={() => {
                    liveKit?.queueNight([]);
                    liveKit?.night?.dispose();
                    liveStage?.wakeFights?.();
                  }}
                >
                  Clear Pack
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {NIGHT_MOB_SPAWN_EGGS.map((egg) => (
                  <Button
                    key={egg.name}
                    size="xs"
                    variant="ghost"
                    disabled={!liveKit || !liveStage?.flyer?.play}
                    title={liveStage?.flyer?.play ? undefined : "Press Play first"}
                    className="justify-start"
                    onClick={() => {
                      liveKit?.spawnNight([egg]);
                      liveStage?.wakeFights?.();
                    }}
                  >
                    <span
                      aria-hidden
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: egg.shell, border: `1px solid ${egg.spots}` }}
                    />
                    {egg.name}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5 border-t border-border pt-2">
              <div className="flex items-center justify-between text-small">
                <span className="font-medium">Co-Op Boss Scale</span>
                <b className="tabular-nums">{hub.config.mobs.boss.scale.toFixed(1)}×</b>
              </div>
              <Slider
                aria-label="Co-Op Boss Scale"
                min={1}
                max={5}
                step={0.1}
                value={[hub.config.mobs.boss.scale]}
                onValueChange={([v]) => {
                  hub.patchConfig({ mobs: { boss: { scale: v! } } });
                  setBossScale(liveStage as unknown as LiveStageLike | null, v!);
                  liveStage?.wakeFights?.();
                }}
              />
              <label className="flex items-center justify-between gap-2 text-small">
                <span>AI Co-Op Wingman Partner</span>
                <Switch
                  size="sm"
                  aria-label="AI Co-Op Wingman Partner"
                  checked={hub.config.mobs.boss.wingman}
                  onCheckedChange={(wingman) => hub.patchConfig({ mobs: { boss: { wingman } } })}
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-1 pt-1">
              <Button size="xs" variant="default" onClick={() => launchPreset("hostile_cave_arena")}>
                Cave Arena
              </Button>
              <Button size="xs" variant="default" onClick={() => launchPreset("coop_boss_arena")}>
                Co-Op Boss Arena
              </Button>
              <Button size="xs" variant="ghost" disabled={!liveKit} title={liveKit ? undefined : "Press Play first"} onClick={() => openLab("mobs")}>
                MIB AI Lab
              </Button>
              <Button size="xs" variant="ghost" onClick={() => openLab("doomBoss")}>
                Doom Boss Lab
              </Button>
            </div>
          </div>
        )}
        {ownLab && (
          <section aria-label="Labs" data-mod-hub-labs="" className="border-t border-border pt-2">
            <React.Suspense fallback={null}>
              <OwnLabs key={ownLab.n} kit={liveKit} first={ownLab.id} />
            </React.Suspense>
          </section>
        )}
      </div>
    </aside>
  );

  return typeof document === "undefined" ? panel : createPortal(panel, document.body);
}
