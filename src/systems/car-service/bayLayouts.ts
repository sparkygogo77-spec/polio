/**
 * What each car's 3D bay is made of, as plain data (no Three.js) so tests can rebuild it and
 * prove every camera really sees its part. Shapes are simplified teaching blocks, not to scale.
 *
 * Axes for every car: front = +Z, up = +Y, driver side (US) = +X, passenger side = -X.
 */
export type Vec3 = readonly [number, number, number];

export interface BayPiece {
  id: string;
  shape: "box" | "cylinder";
  /** box: [width, height, depth]. cylinder: [topRadius, bottomRadius, height, sides]. */
  size: readonly number[];
  color: number;
  pos: Vec3;
  rot?: Vec3;
  finish?: "metal" | "carbon";
  metalness?: number;
  /** Short label for this piece's callout ring. Pieces without one never get a ring of their own. */
  callout?: string;
  /** Drawn only while its own step is active (a dipstick pulled out to be read). */
  onlyWhenActive?: boolean;
}

const box = (id: string, size: Vec3, color: number, pos: Vec3, extra: Partial<BayPiece> = {}): BayPiece => ({ id, shape: "box", size, color, pos, ...extra });
const cyl = (id: string, size: readonly [number, number, number, number], color: number, pos: Vec3, extra: Partial<BayPiece> = {}): BayPiece => ({ id, shape: "cylinder", size, color, pos, ...extra });

const HALF_PI = Math.PI / 2;

/* ---------- 2023 BMW M340i: straight six + ZF 8-speed ---------- */
const BMW_CYL_Z = [0, 1, 2, 3, 4, 5].map((c) => 1.85 - c * 0.62);

const BMW_BAY: readonly BayPiece[] = [
  box("b58-block", [1.75, 1.5, 4.1], 0x64748b, [0, 0.25, 0.5], { finish: "metal" }),
  box("b58-valve-cover", [1.45, 0.55, 3.85], 0x1e293b, [0, 1.25, 0.5], { finish: "carbon", metalness: 0.25, callout: "Engine cover" }),
  cyl("oil-filler-cap", [0.28, 0.28, 0.24, 18], 0x334155, [0.22, 1.64, 1.95], { callout: "Oil filler cap" }),
  ...BMW_CYL_Z.flatMap((z, i) => [
    box("ignition-coils", [0.32, 0.28, 0.34], 0x0f172a, [-0.12, 1.62, z], { callout: `Cyl ${i + 1}` }),
    cyl("spark-plug-wells", [0.11, 0.11, 0.55, 12], 0x94a3b8, [-0.12, 1.32, z], { callout: `Cyl ${i + 1}` }),
  ]),
  cyl("b58-oil-filter", [0.34, 0.36, 0.72, 18], 0x0f172a, [1.08, 0.92, -1.05]),
  cyl("b58-oil-filter", [0.2, 0.2, 0.16, 6], 0x475569, [1.08, 1.35, -1.05], { callout: "Oil filter cap" }),
  box("cowl-brace", [4.4, 0.32, 1.35], 0x1e293b, [0, 2.02, -1.95], { metalness: 0.2, callout: "Cowl tray" }),
  box("cowl-brace", [0.18, 0.12, 2.55], 0x94a3b8, [1.1, 1.92, -0.75], { rot: [0, -0.35, 0], metalness: 0.85, callout: "Brace" }),
  box("cowl-brace", [0.18, 0.12, 2.55], 0x94a3b8, [-1.1, 1.92, -0.75], { rot: [0, 0.35, 0], metalness: 0.85, callout: "Brace" }),
  cyl("b58-turbo", [0.42, 0.42, 0.95, 18], 0x78350f, [-1.18, 0.45, 0.3], { rot: [HALF_PI, 0, 0], metalness: 0.7 }),
  box("b58-sump", [1.65, 0.65, 3.6], 0x334155, [0, -0.75, 0.5], { metalness: 0.6 }),
  cyl("oil-drain-plug", [0.18, 0.18, 0.22, 6], 0xf59e0b, [0.42, -1.14, 0.85], { metalness: 0.85, callout: "Drain bolt" }),
  box("undertray-hatch", [2.5, 0.08, 2.4], 0x0f172a, [0, -1.42, 0.65], { metalness: 0.1, callout: "Undertray flap" }),
  cyl("zf-case", [0.95, 0.78, 3.1, 16], 0x64748b, [0, -0.1, -3.1], { rot: [HALF_PI, 0, 0], finish: "metal", metalness: 0.7 }),
  box("zf-pan", [1.55, 0.48, 2.35], 0x111827, [0, -0.98, -3.15], { metalness: 0.15, callout: "Pan + filter" }),
  cyl("zf-drain-plug", [0.16, 0.16, 0.18, 6], 0x38bdf8, [0, -1.26, -2.75], { callout: "Drain plug" }),
  cyl("zf-fill-plug", [0.16, 0.16, 0.24, 6], 0x10b981, [-0.88, -0.58, -3.72], { rot: [0, 0, HALF_PI], metalness: 0.85, callout: "Fill plug" }),
  box("idrive-console", [2.4, 0.9, 0.25], 0x0f172a, [0, 1.3, -5.3], { metalness: 0.3, callout: "iDrive screen" }),
];

/* ---------- 2023 Ford Mustang GT: V8 with two leaning banks + 10R80 ---------- */
const LEAN = Math.PI / 4;
/** A point `along` a bank's lean, shifted `inward` toward the engine's middle. side: -1 passenger, +1 driver. */
const onBank = (side: -1 | 1, along: number, z: number, inward = 0): Vec3 => [
  side * (along - inward) * Math.SQRT1_2,
  (along + inward) * Math.SQRT1_2,
  z,
];

const fordBank = (side: -1 | 1, firstCyl: number): BayPiece[] => {
  const rot: Vec3 = [0, 0, -side * LEAN];
  const bank = side === -1 ? "Bank 1" : "Bank 2";
  const shift = side === -1 ? 0 : -0.12;
  return [
    box("coyote-heads", [1.0, 0.7, 2.95], 0x94a3b8, onBank(side, 1.15, 0), { rot, finish: "metal" }),
    box("coyote-valve-covers", [1.1, 0.35, 2.95], 0x1e293b, onBank(side, 1.65, 0), { rot, finish: "carbon", metalness: 0.25 }),
    box("coyote-coil-covers", [0.5, 0.1, 2.75], 0x1d4ed8, onBank(side, 2.2, 0), { rot, metalness: 0.2, callout: `${bank} cover` }),
    ...[0, 1, 2, 3].flatMap((i) => {
      const z = 1.15 - i * 0.75 + shift;
      const callout = `Cyl ${firstCyl + i}`;
      return [
        box("coyote-coils", [0.28, 0.36, 0.32], 0x0f172a, onBank(side, 1.95, z), { rot, callout }),
        cyl("coyote-plug-wells", [0.12, 0.12, 0.5, 12], 0xe2e8f0, onBank(side, 1.6, z), { rot, callout }),
      ];
    }),
  ];
};

const FORD_BAY: readonly BayPiece[] = [
  box("coyote-block", [1.3, 1.4, 2.95], 0x64748b, [0, 0, 0], { finish: "metal" }),
  ...fordBank(-1, 1),
  ...fordBank(1, 5),
  box("coyote-intake", [1.15, 0.55, 2.5], 0x0f172a, [0, 1.4, -0.1], { metalness: 0.15 }),
  cyl("coyote-crank-pulley", [0.42, 0.42, 0.22, 20], 0x475569, [0, -0.25, 1.6], { rot: [HALF_PI, 0, 0], metalness: 0.8 }),
  cyl("coyote-oil-filler", [0.17, 0.17, 0.2, 16], 0xfacc15, onBank(-1, 1.9, 1.3, 0.36), { rot: [0, 0, LEAN], callout: "Oil filler cap" }),
  cyl("coyote-dipstick-tube", [0.035, 0.035, 1.9, 8], 0x94a3b8, [0.72, 0.85, 1.62], { metalness: 0.8 }),
  box("coyote-oil-dipstick", [0.3, 0.16, 0.1], 0xfacc15, [0.72, 1.88, 1.62], { callout: "Engine oil dipstick" }),
  box("coyote-oil-pan", [1.5, 0.6, 2.6], 0x111827, [0, -1.0, 0], { metalness: 0.1 }),
  cyl("coyote-drain-plug", [0.2, 0.2, 0.14, 20], 0xfacc15, [0.38, -1.35, -0.6], { metalness: 0.05 }),
  box("coyote-drain-plug", [0.3, 0.08, 0.07], 0xeab308, [0.38, -1.45, -0.6], { metalness: 0.05, callout: "¼-turn drain plug" }),
  cyl("coyote-oil-filter", [0.3, 0.3, 0.62, 20], 0xf8fafc, [0.98, -0.42, 1.0], { rot: [0, 0, HALF_PI], metalness: 0.3, callout: "Spin-on filter" }),
  box("underbody-shield", [2.7, 0.08, 2.7], 0x1f2937, [0, -1.68, 0.2], { metalness: 0.1, callout: "Underbody shield" }),
  box("mustang-cowl", [4.4, 0.25, 0.8], 0x1e293b, [0, 2.05, -2.1], { metalness: 0.2 }),
  cyl("tenr80-case", [0.95, 0.62, 3.3, 16], 0x64748b, [0, -0.1, -3.2], { rot: [HALF_PI, 0, 0], finish: "metal", metalness: 0.7 }),
  box("tenr80-pan", [1.4, 0.4, 2.0], 0x111827, [0, -0.95, -3.1], { metalness: 0.15, callout: "10R80 pan" }),
  cyl("tenr80-dipstick-plug", [0.15, 0.15, 0.34, 6], 0x10b981, [-0.88, -0.4, -2.9], { rot: [0, 0, HALF_PI], metalness: 0.7, callout: "Dipstick plug" }),
  cyl("tenr80-dipstick-stub", [0.13, 0.13, 0.14, 6], 0x10b981, [-2.2, -0.4, -2.9], { rot: [0, 0, HALF_PI], onlyWhenActive: true }),
  cyl("tenr80-dipstick-stub", [0.04, 0.04, 0.5, 8], 0xcbd5e1, [-1.9, -0.4, -2.9], { rot: [0, 0, HALF_PI], onlyWhenActive: true }),
  cyl("tenr80-dipstick-stub", [0.06, 0.06, 0.24, 8], 0x22c55e, [-1.54, -0.4, -2.9], { rot: [0, 0, HALF_PI], onlyWhenActive: true, callout: "B: read here" }),
  cyl("tenr80-dipstick-stub", [0.05, 0.05, 0.2, 8], 0xf97316, [-1.3, -0.4, -2.9], { rot: [0, 0, HALF_PI], onlyWhenActive: true }),
  cyl("mustang-exhaust", [0.17, 0.17, 4.6, 14], 0x9a3412, [-1.35, -1.12, -2.6], { rot: [HALF_PI, 0, 0], metalness: 0.6 }),
  box("mustang-dash", [3.4, 0.5, 0.4], 0x1e293b, [0, 1.15, -4.7], { metalness: 0.1 }),
  box("mustang-scan-tool", [0.6, 0.8, 0.12], 0x0ea5e9, [1.0, 1.35, -5.1], { metalness: 0.2, callout: "Live fluid temp" }),
  box("mustang-shifter", [0.5, 0.12, 0.7], 0x334155, [0, 0.65, -5.5], { metalness: 0.3 }),
  cyl("mustang-shifter", [0.13, 0.09, 0.45, 12], 0x0f172a, [0, 0.92, -5.5], { callout: "Gear selector" }),
];

const LAYOUTS: Readonly<Record<string, readonly BayPiece[]>> = {
  "bmw-2023-m340i-g20-rwd": BMW_BAY,
  "ford-2023-mustang-gt-s550-10r80": FORD_BAY,
};

/** The parts of one car. An unknown car gets an empty bay, never another car's engine. */
export function bayLayoutFor(vehicleId: string): readonly BayPiece[] {
  return Object.hasOwn(LAYOUTS, vehicleId) ? LAYOUTS[vehicleId]! : [];
}
