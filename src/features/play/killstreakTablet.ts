/**
 * Killstreak Tactical Tablet Engine (pure TypeScript, zero DOM, Fabric-JSON ready).
 *
 * Unified one-button tablet in the player's Minecraft hands:
 * - While open: player is stuck looking down at the tablet (headPitchLockedDown = true),
 *   can still move around (canMove = true), and cannot look up until closing/cancelling or finishing.
 * - Four live camera POV feeds from the same tablet button:
 *   1. Guided Missile Strike (cancelling mid-flight LOSES the scorestreak; customizable destruction;
 *      default Map-Safe low destruction for MP maps, scalable up to Real-Game Guided max blast)
 *   2. Recon Drone (aerial camera POV, thermal/zoom, target pings, persists when closing tablet)
 *   3. RC-XD (ground-level fast RC car camera POV, boost/jump, remote detonation)
 *   4. Placeable Tactical Cameras (place multiple cameras, cycle & pan/tilt/zoom from the same tablet)
 */

export type Vec3 = { x: number; y: number; z: number };
export type FeedMode = "missile" | "drone" | "rcxd" | "camera";
export type StrikeGuidance = "guided" | "laser_pinpoint";
export type DestructionPreset = "map_safe" | "tactical" | "real_game_guided";

export type DestructionConfig = {
  preset: DestructionPreset | "custom";
  /** 0 = zero block breaking (scorch only), 1 = full real-game crater & building devastation. */
  blockDestruction: number;
  /** Lethal kill radius in metres/blocks. */
  killRadius: number;
  /** Visual fireball / shockwave / plume multiplier. */
  visualScale: number;
  guidance: StrikeGuidance;
};

export const DESTRUCTION_PRESETS: Record<DestructionPreset, Omit<DestructionConfig, "preset">> = {
  map_safe: {
    blockDestruction: 0.12,
    killRadius: 11,
    visualScale: 1.15,
    guidance: "guided",
  },
  tactical: {
    blockDestruction: 0.48,
    killRadius: 14,
    visualScale: 1.35,
    guidance: "guided",
  },
  real_game_guided: {
    blockDestruction: 1.0,
    killRadius: 19,
    visualScale: 1.75,
    guidance: "guided",
  },
};

export type TargetEntity = {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  tagged: boolean;
};

export type PlacedCamera = {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  zoom: number;
};

export type PlayerTabletPose = {
  holdingTablet: boolean;
  /** Stuck looking down at the Minecraft hands tablet until closed/cancelled or finished. */
  headPitchLockedDown: boolean;
  lookPitchRad: number;
  armsPose: "normal" | "two_hand_tablet_hold";
  /** Player can still walk/strafe while looking down at the tablet. */
  canMove: boolean;
  canLookAround: boolean;
  position: Vec3;
};

export type BlastDebris = {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
};

export type BlastEvent = {
  source: "missile" | "rcxd";
  impact: Vec3;
  age: number;
  duration: number;
  killRadius: number;
  craterRadius: number;
  craterDepth: number;
  blockDestruction: number;
  visualScale: number;
  destroyedBlocks: number;
  scorchedBlocks: number;
  fragileCleared: number;
  killed: { id: string; name: string; distance: number }[];
  wounded: { id: string; name: string; distance: number; damage: number }[];
  streakLabel: string;
  debris: BlastDebris[];
};

export type MissileState = {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  boosted: boolean;
  altitudeStart: number;
  guidance: StrikeGuidance;
  laserTarget?: Vec3;
};

export type DroneState = {
  deployed: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  zoom: 1 | 2 | 4;
  thermal: boolean;
  battery: number; // 0..100
};

export type RcxdState = {
  deployed: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  vy: number;
  boosting: boolean;
  fuel: number; // 0..100
};

export type TabletControlInput = {
  /** Player body movement (still allowed while holding tablet!). */
  playerMoveX?: number;
  playerMoveZ?: number;
  /** Active feed steering / panning (-1..1). */
  steerX?: number;
  steerY?: number;
  /** Vertical / altitude / jump (-1..1). */
  altitude?: number;
  turn?: number;
  boost?: boolean;
};

// Pointer IDs own only their own controls. Opposing directions cancel until one releases.
export function tabletInput(keys: Set<string>, pointers: Map<number, string[]>): TabletControlInput {
  const held = new Set(keys);
  for (const buttons of pointers.values()) for (const button of buttons) held.add(button);
  const axis = (positive: string, negative: string) => Number(held.has(positive)) - Number(held.has(negative));
  return {
    playerMoveX: axis("arrowright", "arrowleft"),
    playerMoveZ: axis("arrowdown", "arrowup"),
    steerX: axis("d", "a"),
    steerY: axis("s", "w"),
    turn: axis("e", "q"),
    altitude: Number(held.has(" ")) - Number(held.has("c") || held.has("control")),
    boost: held.has("shift"),
  };
}

export type KillstreakTabletState = {
  tabletOpen: boolean;
  activeFeed: FeedMode;
  pose: PlayerTabletPose;
  charges: { missile: number; drone: number; rcxd: number };
  lastNotice: string;
  cancelledMissileLostCount: number;
  destruction: DestructionConfig;
  laserTarget: Vec3;
  missile: MissileState;
  drone: DroneState;
  rcxd: RcxdState;
  cameras: PlacedCamera[];
  activeCameraIndex: number;
  targets: TargetEntity[];
  blast: BlastEvent | null;
  time: number;
};

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const finite = (v: number, fallback = 0) => (Number.isFinite(v) ? v : fallback);

export function defaultTargets(): TargetEntity[] {
  return [
    { id: "t1", name: "Squad Lead", x: 0.5, y: 0, z: -2.0, hp: 100, maxHp: 100, alive: true, tagged: false },
    { id: "t2", name: "Breacher", x: -3.2, y: 0, z: 1.8, hp: 100, maxHp: 100, alive: true, tagged: false },
    { id: "t3", name: "Sniper", x: 4.1, y: 0, z: 2.6, hp: 100, maxHp: 100, alive: true, tagged: false },
    { id: "t4", name: "Flanker", x: -1.4, y: 0, z: -5.4, hp: 100, maxHp: 100, alive: true, tagged: false },
    { id: "t5", name: "Anchor", x: 6.8, y: 0, z: -4.2, hp: 100, maxHp: 100, alive: true, tagged: false },
    { id: "t6", name: "Spotter", x: -8.5, y: 0, z: -9.5, hp: 100, maxHp: 100, alive: true, tagged: false },
  ];
}

export function defaultCameras(): PlacedCamera[] {
  return [
    { id: "cam-mid", label: "Mid Courtyard", x: -11, y: 4.8, z: 9, yaw: -0.78, pitch: -0.34, zoom: 1 },
    { id: "cam-a", label: "Bomb Site A", x: 12, y: 5.5, z: -10, yaw: 2.35, pitch: -0.38, zoom: 1 },
    { id: "cam-flank", label: "Flank Alley", x: 0, y: 3.6, z: -14, yaw: 0, pitch: -0.22, zoom: 1 },
  ];
}

export function makeDestructionConfig(
  preset: DestructionPreset = "map_safe",
  overrides: Partial<DestructionConfig> = {},
): DestructionConfig {
  const base = DESTRUCTION_PRESETS[preset];
  return {
    preset,
    blockDestruction: clamp(finite(overrides.blockDestruction ?? base.blockDestruction, base.blockDestruction), 0, 1),
    killRadius: clamp(finite(overrides.killRadius ?? base.killRadius, base.killRadius), 5, 24),
    visualScale: clamp(finite(overrides.visualScale ?? base.visualScale, base.visualScale), 0.6, 2.0),
    guidance: overrides.guidance ?? base.guidance,
  };
}

export function applyDestructionPreset(state: KillstreakTabletState, preset: DestructionPreset): KillstreakTabletState {
  return { ...state, destruction: makeDestructionConfig(preset, { guidance: state.destruction.guidance }) };
}

export function setLaserTarget(state: KillstreakTabletState, x: number, z: number): KillstreakTabletState {
  if (state.missile.active) return state;
  return { ...state, laserTarget: { x: clamp(finite(x), -20, 20), y: 0, z: clamp(finite(z), -20, 20) } };
}

export function createKillstreakTabletState(
  preset: DestructionPreset = "map_safe",
): KillstreakTabletState {
  return {
    tabletOpen: false,
    activeFeed: "missile",
    pose: {
      holdingTablet: false,
      headPitchLockedDown: false,
      lookPitchRad: 0,
      armsPose: "normal",
      canMove: true,
      canLookAround: true,
      position: { x: 0, y: 0, z: 18 },
    },
    charges: { missile: 2, drone: 1, rcxd: 2 },
    lastNotice: "Ready — tap the Tablet button to connect to Drone, Guided Missile, RC-XD, or Cameras.",
    cancelledMissileLostCount: 0,
    destruction: makeDestructionConfig(preset),
    laserTarget: { x: 0, y: 0, z: -1 },
    missile: {
      active: false,
      x: 0,
      y: 72,
      z: 10,
      vx: 0,
      vy: -24,
      vz: -3.5,
      yaw: 0,
      pitch: -1.35,
      boosted: false,
      altitudeStart: 72,
      guidance: "guided",
    },
    drone: {
      deployed: false,
      x: -4,
      y: 22,
      z: 10,
      yaw: -0.25,
      pitch: -0.78,
      zoom: 1,
      thermal: true,
      battery: 100,
    },
    rcxd: {
      deployed: false,
      x: 0,
      y: 0.35,
      z: 14,
      yaw: 0,
      speed: 0,
      vy: 0,
      boosting: false,
      fuel: 100,
    },
    cameras: defaultCameras(),
    activeCameraIndex: 0,
    targets: defaultTargets(),
    blast: null,
    time: 0,
  };
}

function setPoseForTablet(state: KillstreakTabletState, open: boolean): PlayerTabletPose {
  return {
    ...state.pose,
    holdingTablet: open,
    headPitchLockedDown: open,
    lookPitchRad: open ? -0.95 : 0,
    armsPose: open ? "two_hand_tablet_hold" : "normal",
    canMove: true,
    canLookAround: !open,
  };
}

function streakName(kills: number): string {
  if (kills >= 5) return "UNSTOPPABLE MULTI-KILL (" + kills + "x)";
  if (kills === 4) return "QUAD FEED!";
  if (kills === 3) return "TRIPLE KILL!";
  if (kills === 2) return "DOUBLE KILL!";
  if (kills === 1) return "DIRECT KILL";
  return "BLAST IMPACT";
}

function createDebris(impact: Vec3, count: number, scale: number, seedBase: number): BlastDebris[] {
  const colors = ["#ff6b2b", "#ffaa33", "#4a3b31", "#6d655e", "#2b2420", "#ffd966"];
  let seed = (Math.floor(seedBase * 1000) + 7919) >>> 0;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const out: BlastDebris[] = [];
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const spd = (5 + rand() * 14) * scale;
    out.push({
      id: i,
      x: impact.x + (rand() - 0.5) * 1.4,
      y: impact.y + 0.4 + rand() * 0.8,
      z: impact.z + (rand() - 0.5) * 1.4,
      vx: Math.cos(a) * spd,
      vy: (7 + rand() * 15) * scale,
      vz: Math.sin(a) * spd,
      size: 0.25 + rand() * 0.45,
      color: colors[i % colors.length]!,
    });
  }
  return out;
}

export function triggerBlast(
  state: KillstreakTabletState,
  source: "missile" | "rcxd",
  impact: Vec3,
): { state: KillstreakTabletState; blast: BlastEvent } {
  const isMissile = source === "missile";
  const d = state.destruction;
  const killRadius = isMissile ? d.killRadius : Math.max(4.5, d.killRadius * 0.58);
  const visualScale = isMissile ? d.visualScale : Math.max(0.75, d.visualScale * 0.72);
  const blockDestruction = isMissile ? d.blockDestruction : d.blockDestruction * 0.7;

  // Map-safe (blockDestruction <= 0.15) preserves map ground/buildings: only scorch + fragile clear.
  const craterRadius = blockDestruction <= 0.15 ? 0 : Math.round((isMissile ? 11 : 5) * blockDestruction * 10) / 10;
  const craterDepth = blockDestruction <= 0.15 ? 0 : Math.max(1, Math.round((isMissile ? 7 : 3) * blockDestruction));
  const destroyedBlocks = craterRadius <= 0 ? 0 : Math.round(Math.PI * craterRadius * craterRadius * craterDepth * 0.58);
  const scorchedBlocks = Math.round(Math.PI * Math.pow(killRadius * 0.55, 2));
  const fragileCleared = Math.round(Math.PI * Math.pow(killRadius * 0.45, 2) * 0.35);

  const killed: BlastEvent["killed"] = [];
  const wounded: BlastEvent["wounded"] = [];
  const nextTargets = state.targets.map((t) => {
    if (!t.alive) return t;
    const dist = Math.hypot(t.x - impact.x, t.y - impact.y, t.z - impact.z);
    if (dist <= killRadius) {
      killed.push({ id: t.id, name: t.name, distance: Math.round(dist * 10) / 10 });
      return { ...t, hp: 0, alive: false };
    }
    if (dist <= killRadius * 1.45) {
      const falloff = 1 - (dist - killRadius) / (killRadius * 0.45);
      const damage = Math.round(clamp(falloff, 0.15, 0.9) * 85);
      const hp = Math.max(1, t.hp - damage);
      wounded.push({ id: t.id, name: t.name, distance: Math.round(dist * 10) / 10, damage });
      return { ...t, hp };
    }
    return t;
  });

  const blast: BlastEvent = {
    source,
    impact: { ...impact },
    age: 0,
    duration: isMissile ? 2.6 : 1.9,
    killRadius,
    craterRadius,
    craterDepth,
    blockDestruction,
    visualScale,
    destroyedBlocks,
    scorchedBlocks,
    fragileCleared,
    killed,
    wounded,
    streakLabel: streakName(killed.length),
    debris: createDebris(impact, isMissile ? 42 : 24, visualScale, state.time + impact.x),
  };

  const nextState: KillstreakTabletState = {
    ...state,
    tabletOpen: false,
    pose: setPoseForTablet(state, false),
    targets: nextTargets,
    missile: isMissile ? { ...state.missile, active: false } : state.missile,
    rcxd: !isMissile ? { ...state.rcxd, deployed: false, speed: 0 } : state.rcxd,
    blast,
    lastNotice: `${isMissile ? "Guided Missile" : "RC-XD"} impact — ${blast.streakLabel} (${killed.length} killed, ${destroyedBlocks} blocks broken).`,
  };
  return { state: nextState, blast };
}

/** Single unified Tablet Button: opens the tablet looking down in your hands and connects to the chosen feed. */
export function tapTabletButton(
  state: KillstreakTabletState,
  feed?: FeedMode,
): KillstreakTabletState {
  const targetFeed = feed ?? state.activeFeed;

  // If already open on this exact feed, tapping the tablet button closes/cancels it.
  if (state.tabletOpen && (!feed || feed === state.activeFeed)) {
    return closeOrCancelTablet(state);
  }

  // Validate before cancelling the current feed, especially a live missile.
  if (targetFeed === "camera" && !state.cameras.length) {
    return { ...state, lastNotice: "No cameras left. Place a camera first." };
  }
  if (targetFeed !== "camera" && state.charges[targetFeed] <= 0 &&
      !(targetFeed === "drone" && state.drone.deployed) &&
      !(targetFeed === "rcxd" && state.rcxd.deployed)) {
    const name = targetFeed === "missile" ? "Missile" : targetFeed === "drone" ? "Drone" : "RC-XD";
    return { ...state, lastNotice: name + " unavailable. Restock to deploy." };
  }

  // Switching away from an active Guided Missile mid-flight counts as cancelling & losing it!
  let base = state;
  if (state.tabletOpen && state.activeFeed === "missile" && state.missile.active && targetFeed !== "missile") {
    base = closeOrCancelTablet(state);
  }

  if (targetFeed === "missile") {
    if (!base.missile.active) {
      return {
        ...base,
        tabletOpen: true,
        activeFeed: "missile",
        pose: setPoseForTablet(base, true),
        charges: { ...base.charges, missile: base.charges.missile - 1 },
        missile: {
          active: true,
          x: 0,
          y: 72,
          z: 10,
          vx: 0,
          vy: -22,
          vz: -3.2,
          yaw: 0,
          pitch: -1.38,
          boosted: false,
          altitudeStart: 72,
          guidance: base.destruction.guidance,
          laserTarget: base.destruction.guidance === "laser_pinpoint" ? { ...base.laserTarget } : undefined,
        },
        blast: null,
        lastNotice: base.destruction.guidance === "laser_pinpoint" ? "Laser locked. Closing forfeits the missile." : "Tablet open (looking down) — Guided Missile live! Steer to target or Boost to slam. Closing cancels & loses strike.",
      };
    }
  }

  if (targetFeed === "drone") {
    if (!base.drone.deployed) {
      return {
        ...base,
        tabletOpen: true,
        activeFeed: "drone",
        pose: setPoseForTablet(base, true),
        charges: { ...base.charges, drone: base.charges.drone - 1 },
        drone: { ...base.drone, deployed: true, battery: 100 },
        lastNotice: "Tablet open (looking down) — Recon Drone camera live. Close tablet anytime; drone stays on station.",
      };
    }
    return {
      ...base,
      tabletOpen: true,
      activeFeed: "drone",
      pose: setPoseForTablet(base, true),
      lastNotice: "Reconnected to Recon Drone camera feed via Tablet.",
    };
  }

  if (targetFeed === "rcxd") {
    if (!base.rcxd.deployed) {
      return {
        ...base,
        tabletOpen: true,
        activeFeed: "rcxd",
        pose: setPoseForTablet(base, true),
        charges: { ...base.charges, rcxd: base.charges.rcxd - 1 },
        rcxd: {
          deployed: true,
          x: base.pose.position.x,
          y: 0.35,
          z: base.pose.position.z - 2,
          yaw: 0,
          speed: 0,
          vy: 0,
          boosting: false,
          fuel: 100,
        },
        lastNotice: "Tablet open (looking down) — RC-XD deployed! Drive, boost, and tap Detonate near targets.",
      };
    }
    return {
      ...base,
      tabletOpen: true,
      activeFeed: "rcxd",
      pose: setPoseForTablet(base, true),
      lastNotice: "Reconnected to RC-XD camera feed via Tablet.",
    };
  }

  // Tactical Cameras: always free to tap in & out from the single tablet button
  return {
    ...base,
    tabletOpen: true,
    activeFeed: "camera",
    pose: setPoseForTablet(base, true),
    lastNotice: `Tablet open (looking down) — Live feed: ${base.cameras[base.activeCameraIndex]?.label ?? "Camera 1"}.`,
  };
}

/** Close/Cancel tablet: unlocks player look. Cancelling an in-flight Guided Missile LOSES the scorestreak! */
export function closeOrCancelTablet(state: KillstreakTabletState): KillstreakTabletState {
  if (!state.tabletOpen) return state;
  if (state.activeFeed === "missile" && state.missile.active) {
    return {
      ...state,
      tabletOpen: false,
      pose: setPoseForTablet(state, false),
      missile: { ...state.missile, active: false },
      cancelledMissileLostCount: state.cancelledMissileLostCount + 1,
      lastNotice: "Guided Missile cancelled mid-flight — scorestreak LOST (not refunded).",
    };
  }
  const feedLabel = state.activeFeed === "drone"
    ? "Drone left hovering on station"
    : state.activeFeed === "rcxd"
      ? "RC-XD parked — tap Tablet to resume"
      : "Closed Tactical Camera feed";
  return {
    ...state,
    tabletOpen: false,
    pose: setPoseForTablet(state, false),
    lastNotice: `${feedLabel}. Head look unlocked.`,
  };
}

export function placeCameraAt(state: KillstreakTabletState, point: Vec3, label?: string): KillstreakTabletState {
  let num = state.cameras.length + 1;
  while (state.cameras.some((c) => c.id === "cam-custom-" + num)) num++;
  const cam: PlacedCamera = {
    id: `cam-custom-${num}`,
    label: label?.trim() || `Tac Cam ${num}`,
    x: Math.round(point.x * 10) / 10,
    y: Math.max(1.4, Math.round((point.y + 2.2) * 10) / 10),
    z: Math.round(point.z * 10) / 10,
    yaw: Math.atan2(point.x, point.z),
    pitch: -0.25,
    zoom: 1,
  };
  const cameras = [...state.cameras, cam];
  return {
    ...state,
    cameras,
    activeCameraIndex: cameras.length - 1,
    lastNotice: `Placed ${cam.label} — tap the Tablet button anytime to view.`,
  };
}

export function placeCameraNearPlayer(state: KillstreakTabletState): KillstreakTabletState {
  const { x, y, z } = state.pose.position;
  const yaw = state.cameras[state.activeCameraIndex]?.yaw ?? 0;
  return placeCameraAt(state, { x: x - 4 * Math.sin(yaw), y, z: z - 4 * Math.cos(yaw) });
}

export function zoomCamera(state: KillstreakTabletState): KillstreakTabletState {
  const cameras = state.cameras.map((cam, i) => i !== state.activeCameraIndex ? cam :
    { ...cam, zoom: cam.zoom === 1 ? 2 : cam.zoom === 2 ? 4 : 1 });
  return { ...state, cameras };
}

export function removeCamera(state: KillstreakTabletState): KillstreakTabletState {
  const cameras = state.cameras.filter((_, i) => i !== state.activeCameraIndex);
  const base = !cameras.length && state.activeFeed === "camera" ? closeOrCancelTablet(state) : state;
  return {
    ...base, cameras,
    activeCameraIndex: cameras.length ? Math.min(state.activeCameraIndex, cameras.length - 1) : 0,
    lastNotice: cameras.length ? "Camera removed." : "No cameras left. Place a camera to reconnect.",
  };
}

export function cycleCamera(state: KillstreakTabletState, delta = 1): KillstreakTabletState {
  if (!state.cameras.length) return state;
  const nextIdx = (state.activeCameraIndex + delta + state.cameras.length) % state.cameras.length;
  return {
    ...state,
    activeCameraIndex: nextIdx,
    lastNotice: `Switched camera feed to ${state.cameras[nextIdx]!.label}.`,
  };
}

export function pingTargetsFromDrone(state: KillstreakTabletState): KillstreakTabletState {
  if (!state.drone.deployed) return state;
  let newlyTagged = 0;
  const targets = state.targets.map((t) => {
    if (!t.alive) return t;
    const dist = Math.hypot(t.x - state.drone.x, t.z - state.drone.z);
    if (dist <= 24 && !t.tagged) {
      newlyTagged++;
      return { ...t, tagged: true };
    }
    return t;
  });
  return {
    ...state,
    targets,
    lastNotice: newlyTagged > 0 ? `Recon Drone tagged ${newlyTagged} enemy target(s)!` : "Recon ping complete — all nearby targets already tagged.",
  };
}

export function stepKillstreakTablet(
  state: KillstreakTabletState,
  dtRaw: number,
  input: TabletControlInput = {},
): KillstreakTabletState {
  const dt = clamp(finite(dtRaw, 0), 0, 0.2);
  if (dt <= 0) return state;

  let next: KillstreakTabletState = {
    ...state,
    time: state.time + dt,
  };

  // 1. Player can ALWAYS move even while stuck looking down at the tablet!
  const pmx = clamp(finite(input.playerMoveX ?? 0), -1, 1);
  const pmz = clamp(finite(input.playerMoveZ ?? 0), -1, 1);
  if (pmx !== 0 || pmz !== 0) {
    const moveSpeed = next.tabletOpen ? 3.2 : 5.2; // slightly slower walking while looking down at tablet
    next = {
      ...next,
      pose: {
        ...next.pose,
        position: {
          x: clamp(next.pose.position.x + pmx * moveSpeed * dt, -26, 26),
          y: next.pose.position.y,
          z: clamp(next.pose.position.z + pmz * moveSpeed * dt, -26, 26),
        },
      },
    };
  }

  // 2. Step active blast visual debris & timer
  if (next.blast) {
    const age = next.blast.age + dt;
    if (age >= next.blast.duration) {
      next = { ...next, blast: null };
    } else {
      const debris = next.blast.debris.map((d) => {
        const ny = Math.max(0.15, d.y + d.vy * dt);
        const grounded = ny <= 0.16;
        return {
          ...d,
          x: d.x + d.vx * dt * (grounded ? 0.25 : 1),
          y: ny,
          z: d.z + d.vz * dt * (grounded ? 0.25 : 1),
          vy: grounded ? 0 : d.vy - 18.5 * dt,
        };
      });
      next = { ...next, blast: { ...next.blast, age, debris } };
    }
  }

  const sx = clamp(finite(input.steerX ?? 0), -1, 1);
  const sy = clamp(finite(input.steerY ?? 0), -1, 1);
  const alt = clamp(finite(input.altitude ?? 0), -1, 1);

  // 3. Step Guided Missile Strike
  if (next.missile.active) {
    const m = next.missile;
    const boosted = Boolean(input.boost || m.boosted);
    const speedY = boosted ? -48 : -23;
    const lock = m.guidance === "laser_pinpoint" ? m.laserTarget : undefined;
    const remaining = m.y / -speedY;
    const vx = lock ? (lock.x - m.x) / remaining : clamp(m.vx + sx * 18 * dt, -20, 20);
    const vz = lock ? (lock.z - m.z) / remaining : clamp(m.vz + sy * 18 * dt, -20, 20);
    const nx = clamp(m.x + vx * dt, -24, 24);
    const ny = m.y + speedY * dt;
    const nz = clamp(m.z + vz * dt, -24, 24);

    if (ny <= 0.2) {
      const res = triggerBlast(next, "missile", lock ?? { x: nx, y: 0, z: nz });
      return res.state;
    }
    next = {
      ...next,
      missile: {
        ...m,
        x: nx,
        y: ny,
        z: nz,
        vx: vx * Math.pow(0.82, dt * 10),
        vy: speedY,
        vz: vz * Math.pow(0.82, dt * 10),
        boosted,
      },
    };
  }

  // 4. Step Recon Drone (battery ticks slowly while deployed)
  if (next.drone.deployed) {
    const d = next.drone;
    const active = next.tabletOpen && next.activeFeed === "drone";
    const speed = input.boost ? 14 : 8.5;
    const yaw = active ? d.yaw - clamp(input.turn ?? 0, -1, 1) * 2 * dt : d.yaw;
    const dx = sx * Math.cos(yaw) + sy * Math.sin(yaw);
    const dz = sy * Math.cos(yaw) - sx * Math.sin(yaw);
    const nx = active ? clamp(d.x + dx * speed * dt, -26, 26) : d.x;
    const nz = active ? clamp(d.z + dz * speed * dt, -26, 26) : d.z;
    const ny = active ? clamp(d.y + alt * 7 * dt, 7, 36) : d.y;
    const battery = Math.max(0, d.battery - dt * (active ? 1.8 : 0.6));
    if (battery <= 0) {
      next = {
        ...next,
        drone: { ...d, deployed: false, battery: 0 },
        tabletOpen: active ? false : next.tabletOpen,
        pose: active ? setPoseForTablet(next, false) : next.pose,
        lastNotice: "Recon Drone battery depleted — returned to player view.",
      };
    } else {
      next = { ...next, drone: { ...d, x: nx, y: ny, z: nz, yaw, battery } };
    }
  }

  // 5. Step RC-XD
  if (next.rcxd.deployed) {
    // Disconnected cars coast and land, then park without consuming fuel.
    const active = next.tabletOpen && next.activeFeed === "rcxd";
    const boosting = active && Boolean(input.boost);
    const r = next.rcxd;
    const yaw = active ? r.yaw - sx * 2.4 * dt : r.yaw;
    const targetSpeed = active ? -sy * (boosting ? 16 : 9.5) : 0;
    const speed = r.speed + (targetSpeed - r.speed) * Math.min(1, dt * 8);
    let vy = r.vy;
    let y = r.y;
    if (active && alt > 0.5 && y <= 0.36) vy = 6.2; // RC-XD hop!
    y = Math.max(0.35, y + vy * dt);
    vy = y <= 0.35 ? 0 : vy - 18 * dt;
    const nx = clamp(r.x - Math.sin(yaw) * speed * dt, -24, 24);
    const nz = clamp(r.z - Math.cos(yaw) * speed * dt, -24, 24);
    const fuel = Math.max(0, r.fuel - dt * (active ? boosting ? 3.5 : 1.4 : 0));
    if (fuel <= 0) {
      return triggerBlast(next, "rcxd", { x: nx, y: 0, z: nz }).state;
    }
    next = {
      ...next,
      rcxd: { ...r, x: nx, y, z: nz, yaw, speed, vy, boosting, fuel },
    };
  }

  // 6. Step Tactical Camera pan/tilt
  if (next.tabletOpen && next.activeFeed === "camera" && next.cameras[next.activeCameraIndex]) {
    if (sx !== 0 || sy !== 0) {
      const cams = next.cameras.map((c, idx) =>
        idx !== next.activeCameraIndex
          ? c
          : {
              ...c,
              yaw: c.yaw - sx * 1.4 * dt,
              pitch: clamp(c.pitch + sy * 1.0 * dt, -1.1, 0.25),
            },
      );
      next = { ...next, cameras: cams };
    }
  }

  return next;
}

export function exportKillstreakModJson(state: KillstreakTabletState) {
  return {
    version: 1,
    target: "Fabric",
    system: "killstreak_tactical_tablet",
    tabletPose: {
      armsPose: "two_hand_tablet_hold",
      headPitchLockedDown: true,
      lookPitchRad: -0.95,
      canMoveWhileHolding: true,
      canLookAroundWhileHolding: false,
      cancelMissileLosesStreak: true,
    },
    destruction: state.destruction,
    presets: DESTRUCTION_PRESETS,
    cameras: state.cameras,
  };
}
