import type { SystemManifest } from "./types";

/**
 * Pure-metadata registry of optional Builder Systems & Simulators.
 *
 * Architectural invariant (enforced by tests/sys-host-separation.mjs):
 *   - ZERO static imports of any system's code, Three.js, Web Audio, or physics solvers here.
 *   - Every entry uses a lazy dynamic import() so core Builder remains a thin holder/displayer
 *     and users only load the exact systems they choose to open.
 */
export const SYSTEMS_CATALOG: readonly SystemManifest[] = [
  {
    id: "equalizer",
    name: "Sony 10-Band Equalizer Studio",
    shortName: "Equalizer",
    tagline: "Live 10-band Web Audio EQ, real biquad curve, Song Map & 'What was that?' loop.",
    description:
      "Ported and refined from Claude's 10-band Sony EQ: live dual-FFT meters, real peaking-biquad transfer curve, Solo/Cut band isolation, Practice Beat, preset bank, 1-click Sony export, and floating Builder mode.",
    category: "audio",
    accent: "#a78bfa",
    estBundleKb: 64,
    runtimeTech: ["Web Audio API", "Dual FFT", "Biquad Filter Bank"],
    defaultEnabled: true,
    supportsFloat: true,
    routeAlias: "/equalizer",
    load: () => import("./equalizer/SystemView").then((m) => ({ default: m.EqualizerSystemView })),
    loadFloat: () => import("./equalizer/FloatView").then((m) => ({ default: m.EqualizerFloatView })),
  },
  {
    id: "nano-banana",
    name: "Nano Banana 3 Studio (Local Gate)",
    shortName: "Nano Banana 3",
    tagline: "Drive Nano Banana 3 through J's Gemini plan with local confirmation by default.",
    description:
      "Connects locally to Polio Helper (127.0.0.1:47821) for J's Gemini subscription. Locks direct execution to localhost and asks for confirmation by default.",
    category: "ai-studio",
    accent: "#facc15",
    estBundleKb: 38,
    runtimeTech: ["Local Polio Helper", "Owner Gate", "Approval Queue"],
    defaultEnabled: true,
    safetyNote: "Only localhost can send. Visitor drafts stay in their browser.",
    load: () => import("./nano-banana/NanoBananaSystem").then((m) => ({ default: m.NanoBananaSystem })),
  },
  {
    id: "phone-teardown",
    name: "Dissected Phone 3D Teardown",
    shortName: "Phone Teardown",
    tagline: "Interactive 9-layer exploded 3D hardware dissection: Galaxy S24+ & iPhone 17.",
    description:
      "Inspect real internal smartphone architecture layer by layer — AMOLED display, Armor Aluminum 2 midframe, 1.6x vapor chamber, Snapdragon 8 Gen 3 PCB, triple OIS cameras, 4900 mAh battery, thermal & power-rail overlays.",
    category: "hardware",
    accent: "#38bdf8",
    estBundleKb: 145,
    runtimeTech: ["Three.js 3D", "Exploded CAD Layers", "Thermal/Power X-Ray"],
    defaultEnabled: true,
    load: () => import("./phone-teardown/PhoneTeardownSystem").then((m) => ({ default: m.PhoneTeardownSystem })),
  },
  {
    id: "car-service",
    name: "Vehicle-Specific Service & Torque Guides",
    shortName: "Car Service",
    tagline: "Strict vehicle-locked 3D step-by-step procedures — starting with 2023 BMW M340i.",
    description:
      "Schema-enforced vehicle-specific repair bay: 2023 BMW M340i (G20 / B58B30O1 / ZF 8HP51) oil change, spark plugs, and transmission fluid + pan swap with exact socket sizes, Nm/ft-lb torques, 3D bay callouts, and live 30–40°C fill-temp simulator.",
    category: "automotive",
    accent: "#60a5fa",
    estBundleKb: 158,
    runtimeTech: ["Three.js 3D Bay", "Strict Chassis Schema", "Torque & Temp Sim"],
    defaultEnabled: true,
    load: () => import("./car-service/CarServiceSystem").then((m) => ({ default: m.CarServiceSystem })),
  },
  {
    id: "mod-workshop",
    name: "Universal Modification Workshop",
    shortName: "Mod Workshop",
    tagline: "Click-in-3D parts bay with openable hoods, real engine swaps & plain-English physics beyond stat bars.",
    description:
      "Hands-on 3D modification bay starting with Corvette V8, Honda Civic Type R, 2011 Red BMW 335i, and Speedboat: swap turbos, superchargers, brakes, intercoolers, tires, coilovers, diffs, and props directly on the model and watch real heat soak, brake fade, unsprung bounce, squat, and planing respond.",
    category: "automotive",
    accent: "#f43f5e",
    estBundleKb: 168,
    runtimeTech: ["Three.js 3D Bay", "Animated Cutaway Engines", "Coupled Physics Bench"],
    defaultEnabled: true,
    routeAlias: "/workshop",
    load: () => import("./mod-workshop/ModWorkshopSystem").then((m) => ({ default: m.ModWorkshopSystem })),
  },
  {
    id: "vfx-studio",
    name: "Live VFX & Shader Pass Studio",
    shortName: "Live VFX",
    tagline: "Learn real-time VFX step by step: GLSL shaders, particles, shockwaves & bloom passes.",
    description:
      "Interactive live visual effects workbench with pass-by-pass breakdown (Base → Emission → Shockwave Distortion → Chromatic Aberration → Bloom Composite), real-time particle emitter controls, and editable shader uniforms.",
    category: "vfx",
    accent: "#f472b6",
    estBundleKb: 122,
    runtimeTech: ["WebGL2 / GLSL", "Multi-Pass Pipeline", "Particle Emitter"],
    defaultEnabled: true,
    load: () => import("./vfx-studio/VfxStudioSystem").then((m) => ({ default: m.VfxStudioSystem })),
  },
  {
    id: "demolition-sim",
    name: "Simulated Real-Life Structural Demolition",
    shortName: "Demolition Sim",
    tagline: "Structural load-path, column stress, sequential blast timing & rigid-body collapse.",
    description:
      "Real-time 3D multi-story frame demolition physics: place sequential millisecond charges on load-bearing columns, watch live compressive/shear stress redistribute, trigger progressive pancake or directional topple collapses, and scrub slow-motion.",
    category: "physics",
    accent: "#fb923c",
    estBundleKb: 162,
    runtimeTech: ["Three.js 3D", "Load-Path Solver", "Rigid-Body Fracture"],
    defaultEnabled: true,
    load: () => import("./demolition-sim/DemolitionSimSystem").then((m) => ({ default: m.DemolitionSimSystem })),
  },
  {
    id: "aero-sim",
    name: "Aerodynamics & Wind Tunnel Simulator",
    shortName: "Aero Sim",
    tagline: "Live NACA airfoil & car ground-effect airflow streamlines, pressure field, stall & L/D.",
    description:
      "Interactive wind tunnel with real thin-airfoil + viscous stall solver: test NACA airfoils and rear-wing/diffuser car aero, sweep angle of attack & airspeed, view live Cp pressure colors, vortex shedding, downforce/lift, and drag polars.",
    category: "physics",
    accent: "#34d399",
    estBundleKb: 118,
    runtimeTech: ["Canvas2D Streamlines", "Airfoil & Stall Solver", "Cp Pressure Field"],
    defaultEnabled: true,
    load: () => import("./aero-sim/AeroSimSystem").then((m) => ({ default: m.AeroSimSystem })),
  },
  {
    id: "lightsaber-lab",
    name: "Lightsaber Physics Lab",
    shortName: "Lightsaber Lab",
    tagline: "Build a saber, ignite it, then cut, clash, deflect and throw it.",
    description:
      "A 3D plasma-blade bench: swings with real weight, posts that split where the blade went with glowing edges that cool, a sparring partner that parries, bolts to send back, a thrown saber that flies home, and a slider for every number.",
    category: "physics",
    accent: "#3b8bff",
    estBundleKb: 150,
    runtimeTech: ["Three.js 3D", "Convex Cut Solver", "Web Audio Hum"],
    defaultEnabled: true,
    load: () => import("./lightsaber-lab/LightsaberLabSystem").then((m) => ({ default: m.LightsaberLabSystem })),
  },
  {
    id: "pc-benchmark-hud",
    name: "PC Optimization Benchmark & Live Infographic HUD",
    shortName: "PC Benchmark HUD",
    tagline: "Before/After Task Manager benchmark, calibrated gain predictor & customizable corner HUD.",
    description:
      "Universal Builder benchmark & corner HUD system: measures real Before vs After process/RAM/CPU gains from Polio PC Control Center optimizations, calibrates future-user gain estimates, and floats customizable live infographics in any screen corner.",
    category: "hardware",
    accent: "#6366f1",
    estBundleKb: 24,
    runtimeTech: ["Live Loopback Feed", "Calibrated Predictor", "Floating Corner HUD"],
    defaultEnabled: true,
    supportsFloat: true,
    load: () => import("./pc-benchmark-hud/SystemView").then((m) => ({ default: m.PcBenchmarkHudSystemView })),
    loadFloat: () => import("./pc-benchmark-hud/FloatView").then((m) => ({ default: m.PcBenchmarkHudFloatView })),
  },
  {
    id: "bmw-car-screen",
    name: "2022 BMW 540i Ultrawide Builder Screen (Android Auto)",
    shortName: "BMW 540i Screen",
    tagline: "Customizable 10.25\"/12.3\" iDrive 7 widescreen: Builder agents, voice, PC HUD, B58 drive & EQ.",
    description:
      "Ultrawide touch-first Builder dashboard designed for a 2022 BMW 540i (G30 LCI iDrive 7) with Wireless Android Auto companion support: add, remove, or reorder Builder Agents & Voice, Live PC Benchmark HUD, B58 Drive Modes, Media/Harman Kardon EQ, and Quick Nav.",
    category: "automotive",
    accent: "#38bdf8",
    estBundleKb: 28,
    runtimeTech: ["iDrive 7 Ultrawide", "Web Speech Voice", "Android Auto Companion"],
    defaultEnabled: true,
    load: () => import("./bmw-car-screen/SystemView").then((m) => ({ default: m.BmwCarScreenSystemView })),
  },
];

export function getSystemById(id: string | undefined): SystemManifest | undefined {
  if (!id) return undefined;
  return SYSTEMS_CATALOG.find((s) => s.id === id);
}
