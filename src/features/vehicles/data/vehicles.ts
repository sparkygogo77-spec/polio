/** Six common US cars. Every number carries the page it was read on, or says it is an estimate. Pure data. */
import type { Fact, Gearbox, RoadLoad, Spec, VehicleData, VehicleId } from "../types.ts";

export const SOURCES = {
  f150Towing: "https://www.vdm.ford.com/content/dam/brand_ford/en_us/brand/towing/pdf/2024-Ford-F-150-Towing-Guide.pdf",
  f150Specs: "https://media.ford.com/content/dam/fordmedia/North%20America/US/product/2024/f150/2024%20Ford%20F-150%20Tech%20Specs.pdf",
  f150Steering: "https://www.fromtheroad.ford.com/content/dam/fordmediasite/us/en/library/2024/specs/2024-Ford-F-150-Technical-Specs.pdf",
  tenSpeed: "https://en.wikipedia.org/wiki/Ford-GM_10-speed_automatic_transmission",
  jeep: "https://s3.amazonaws.com/chryslermedia.iconicweb.com/mediasite/specs/2026_JP_Wrangler_SPl4u58u77eeicb0t51n2lc8s5fg.pdf",
  civic: "https://hondanews.com/en-US/releases/release-c28e8d1efb94e520fef21ff3f800cb30-2025-honda-civic-sedan-specifications-features",
  camryPress: "https://pressroom.toyota.com/toyota-camry-goes-exclusively-hybrid-plus-a-new-look-and-more-technology/",
  camryWiki: "https://en.wikipedia.org/wiki/Toyota_Camry_(XV80)",
  ornl: "https://info.ornl.gov/sites/publications/files/Pub26762.pdf",
  teslaManual: "https://www.tesla.com/ownersmanual/modely/en_ca/GUID-E414862C-CFA1-4A0B-9548-BE21C32CAA58.html",
  teslaWiki: "https://en.wikipedia.org/wiki/Tesla_Model_Y",
  teslaPack: "https://insideevs.com/news/594613/tesla-model-y-long-range-made-in-texas/",
  mustangSpecs: "https://www.fromtheroad.ford.com/content/dam/fordmediasite/us/en/library/2026/specs/2026_Mustang_Technical_Specs.pdf",
  mustangData: "https://auto-data.net/en/ford-mustang-vii-gt-5.0-v8-446hp-51123",
  epa2024: "https://www.epa.gov/system/files/documents/2025-05/24-testcar-2025-05.xlsx",
  epa2025: "https://www.epa.gov/system/files/documents/2026-01/25-testcar-2026-01-21.xlsx",
} as const;

const EST = "Estimate for teaching: not confirmed on a maker's page.";
const s = (value: number, unit: string, source: string): Spec => ({ value, unit, source, status: "sourced" });
const e = (value: number, unit: string, why = EST): Spec => ({ value, unit, source: why, status: "estimated" });
const f = (text: string, source: string): Fact => ({ text, source, status: "sourced" });
const g = (text: string): Fact => ({ text, source: "General knowledge: not checked against a maker's page.", status: "estimated" });
const list = (values: readonly number[], source: string): Spec[] => values.map((v) => s(v, ":1", source));

/** The three drag numbers and the test weight, from one row of an EPA test-car file. */
const epa = (source: string, note: string, a: number, b: number, c: number, testLb: number): RoadLoad => {
  const at = (value: number, unit: string): Spec => ({ ...s(value, unit, source), note });
  return { a: at(a, "lbf"), b: at(b, "lbf per mph"), c: at(c, "lbf per mph²"), testLb: at(testLb, "lb") };
};
/** The Jeep that was tested is not the Rubicon, so its figures are only an estimate for ours. */
const epaJeep = (note: string, a: number, b: number, c: number): RoadLoad => {
  const why = `Estimate: from the EPA row ${note} The Rubicon has a 4.10 axle and bigger tyres, so it likely drags more. File: ${SOURCES.epa2025}`;
  return { a: e(a, "lbf", why), b: e(b, "lbf per mph", why), c: e(c, "lbf per mph²", why), testLb: e(4500, "lb", why) };
};
const disc = (front: number, rear: number) => {
  const why = "Estimate: the weight of one disc was not found. Change it with the slider.";
  return { front: e(front, "lb", why), rear: e(rear, "lb", why) };
};

const SEARCH = "Read in search results.";
const noted = (spec: Spec, note: string): Spec => ({ ...spec, note });

const TEN_SPEED = [4.696, 2.985, 2.146, 1.769, 1.52, 1.275, 1, 0.854, 0.689, 0.636];
const tenSpeed = (axle: Spec, roadLoad: RoadLoad): Gearbox => ({ id: "auto", name: "10-speed automatic", ratios: list(TEN_SPEED, SOURCES.tenSpeed), axle, roadLoad });

const MOTOR_SHARE = "Estimate: the EPA rates both motors together at 390 hp (291 kW). The split between front and rear is our guess.";

/** The hybrid gear set the page works with: a 2007 car, because that one was taken apart and counted. */
export const POWER_SPLIT = {
  note: "Example gear set from the 2007 Camry, counted by Oak Ridge National Laboratory. The 2025 unit is not confirmed.",
  sunTeeth: s(30, "teeth", SOURCES.ornl),
  ringTeeth: s(78, "teeth", SOURCES.ornl),
  planetTeeth: s(23, "teeth", SOURCES.ornl),
  finalRatio: s(3.542, ":1", SOURCES.ornl),
  /** 57 ring teeth over 23 sun teeth: how far the drive motor is geared down before it joins the ring. */
  motorReduction: s(57 / 23, ":1", SOURCES.ornl),
} as const;

export const VEHICLES: readonly VehicleData[] = [
  {
    id: "f150", name: "Ford F-150", exact: "2024 Ford F-150, 3.5L EcoBoost V6, 4x4",
    oneLine: "A separate steel frame carries the load, with leaf springs at the back.",
    color: "#60a5fa", kind: "stepped", frame: "ladder", body: "pickup", engineDirection: "lengthways", cylinders: 6,
    driven: "all", frontAxle: "independent", rearAxle: "solid", rearSprings: "leaf",
    engine: {
      name: "3.5L twin-turbo V6", litres: s(3.5, "L", SOURCES.f150Specs),
      hp: s(400, "hp", SOURCES.f150Specs), hpRpm: s(6000, "rpm", SOURCES.f150Specs),
      torqueLbFt: s(500, "lb-ft", SOURCES.f150Specs), torqueRpm: s(3100, "rpm", SOURCES.f150Specs),
      idleRpm: e(650, "rpm"), redlineRpm: e(6500, "rpm"),
    },
    motors: null, batteryChargeKw: null,
    gearboxes: [tenSpeed(e(3.73, ":1", "Your own input: the ratio for this exact truck was not confirmed. 3.73 is only a starting value."),
      epa(SOURCES.epa2024, "Row F150 PICKUP 4WD, 3.5L, 10-speed, 2024, 3.31 axle.", 25.9, 0.325, 0.03346, 5500))],
    lowRange: null,
    curbLb: e(4950, "lb"), frontShare: e(0.57, "of weight"), wheelbaseIn: e(145, "in"), trackIn: e(67, "in"),
    cgHeightIn: e(28, "in"), tyreDiameterIn: e(32, "in"), efficiency: e(0.85, "of power"),
    rollStiffness: e(1450, "lb-ft per degree"), barStiffness: e(450, "lb-ft per degree"), discLb: disc(26, 22),
    towingLb: s(13500, "lb", SOURCES.f150Towing),
    gcwrLb: e(17000, "lb", "Your own input: the limit for this exact truck was not confirmed. Read it off the real truck's towing guide."),
    steering: { circleFt: noted(s(47.8, "ft", SOURCES.f150Steering), `For the 145.4 in wheelbase. ${SEARCH}`), ratio: null, turns: null, layout: "rack" },
    compare: {
      chassis: g("Body bolted on a ladder frame"),
      engineDirection: g("Lengthways, in front"),
      driven: f("All four, through a transfer case", SOURCES.f150Specs),
      gearbox: f("10-speed automatic", SOURCES.tenSpeed),
      front: g("Independent, wishbones and coils"),
      rear: f("Solid axle on leaf springs", SOURCES.f150Specs),
      brakes: g("Friction discs only"),
      weight: e2("57 / 43"),
      path: g("Engine, gearbox, transfer case, two shafts, two axles"),
      steering: g("Rack across the car, with two tie rods"),
    },
    notes: ["Up to 13,500 lb of towing is for the right setup, not every F-150.", "Low range is left out: its ratio was not confirmed for this truck."],
  },
  {
    id: "wrangler", name: "Jeep Wrangler Rubicon", exact: "2026 Jeep Wrangler Rubicon, 4-door, 3.6L V6",
    oneLine: "Two solid axles, two lockers and a very low crawling gear.",
    color: "#a3e635", kind: "stepped", frame: "ladder", body: "boxy", engineDirection: "lengthways", cylinders: 6,
    driven: "all", frontAxle: "solid", rearAxle: "solid", rearSprings: "coil",
    engine: {
      name: "3.6L V6", litres: s(3.6, "L", SOURCES.jeep),
      hp: s(285, "hp", SOURCES.jeep), hpRpm: s(6400, "rpm", SOURCES.jeep),
      torqueLbFt: s(260, "lb-ft", SOURCES.jeep), torqueRpm: s(4800, "rpm", SOURCES.jeep),
      idleRpm: e(700, "rpm"), redlineRpm: s(6600, "rpm", SOURCES.jeep),
    },
    motors: null, batteryChargeKw: null,
    gearboxes: [
      { id: "manual", name: "6-speed manual", ratios: list([5.13, 2.63, 1.53, 1, 0.81, 0.72], SOURCES.jeep), axle: s(4.1, ":1", SOURCES.jeep), curbLb: s(4594, "lb", SOURCES.jeep), frontLb: s(2435, "lb", SOURCES.jeep), gcwrLb: s(8500, "lb", SOURCES.jeep), towingLb: s(3500, "lb", SOURCES.jeep),
        roadLoad: epaJeep("Wrangler Unlimited 4X4, 3.6L, manual, 2025, 3.45 axle.", 27.42, 0.5418, 0.03192) },
      { id: "auto", name: "8-speed automatic", ratios: list([4.71, 3.13, 2.1, 1.67, 1.28, 1, 0.84, 0.67], SOURCES.jeep), axle: s(4.1, ":1", SOURCES.jeep), curbLb: s(4623, "lb", SOURCES.jeep), frontLb: s(2451, "lb", SOURCES.jeep),
        roadLoad: epaJeep("Wrangler Unlimited 4X4, 3.6L, automatic, 2025, 3.45 axle.", 29.47, 0.4751, 0.03152) },
    ],
    lowRange: s(4, ":1", SOURCES.jeep),
    curbLb: s(4623, "lb", SOURCES.jeep), frontShare: s(2451 / 4623, "of weight", SOURCES.jeep), wheelbaseIn: s(118.4, "in", SOURCES.jeep),
    trackIn: s(64.4, "in", SOURCES.jeep), cgHeightIn: e(29, "in"), tyreDiameterIn: s(32.7, "in", SOURCES.jeep), efficiency: e(0.85, "of power"),
    rollStiffness: e(700, "lb-ft per degree"), barStiffness: e(500, "lb-ft per degree"), discLb: disc(22, 16),
    towingLb: s(5000, "lb", SOURCES.jeep), gcwrLb: s(10300, "lb", SOURCES.jeep),
    steering: { circleFt: noted(s(38.8, "ft", SOURCES.jeep), "4-door."), ratio: s(14.9, ":1", SOURCES.jeep), turns: s(3.2, "turns", SOURCES.jeep), layout: "box" },
    compare: {
      chassis: g("Body bolted on a ladder frame"),
      engineDirection: g("Lengthways, in front"),
      driven: f("All four, with low range and lockers at both ends", SOURCES.jeep),
      gearbox: f("6-speed manual or 8-speed automatic", SOURCES.jeep),
      front: f("Solid axle on links, track bar and coils", SOURCES.jeep),
      rear: f("Solid axle on links, track bar and coils", SOURCES.jeep),
      brakes: g("Friction discs only"),
      weight: f("53 / 47", SOURCES.jeep),
      path: f("Engine, gearbox, transfer case, two shafts, two solid axles", SOURCES.jeep),
      steering: { ...g("Steering box on the frame and long rods to the solid axle, with electro-hydraulic help"), source: "The box and rods are general knowledge. The electro-hydraulic help is in Jeep's own sheet." },
    },
    notes: ["The front sway bar can be unhooked by a switch so the axle can move further.", "Tyre height is worked out from the listed size, LT285/70R17."],
  },
  {
    id: "civic", name: "Honda Civic", exact: "2025 Honda Civic sedan LX, 2.0L",
    oneLine: "A one-piece body with the whole drivetrain packed sideways over the front wheels.",
    color: "#f87171", kind: "cvt", frame: "unibody", body: "sedan", engineDirection: "sideways", cylinders: 4,
    driven: "front", frontAxle: "independent", rearAxle: "independent", rearSprings: "coil",
    engine: {
      name: "2.0L four-cylinder", litres: s(2, "L", SOURCES.civic),
      hp: s(150, "hp", SOURCES.civic), hpRpm: s(6400, "rpm", SOURCES.civic),
      torqueLbFt: s(133, "lb-ft", SOURCES.civic), torqueRpm: s(4000, "rpm", SOURCES.civic), torqueRpmEnd: s(5000, "rpm", SOURCES.civic),
      idleRpm: e(700, "rpm"), redlineRpm: s(6700, "rpm", SOURCES.civic),
    },
    motors: null, batteryChargeKw: null,
    gearboxes: [{ id: "cvt", name: "CVT (belt, no steps)", ratios: list([2.526, 0.408], SOURCES.civic), axle: s(3.941, ":1", SOURCES.civic),
      roadLoad: epa(SOURCES.epa2025, "Row CIVIC 4Dr, 2.0L 150 hp, CVT, 2025.", 27.55, -0.1589, 0.01902, 3125) }],
    lowRange: null,
    curbLb: s(2877, "lb", SOURCES.civic), frontShare: s(0.61, "of weight", SOURCES.civic), wheelbaseIn: s(107.7, "in", SOURCES.civic),
    trackIn: s(61.5, "in", SOURCES.civic), cgHeightIn: e(21, "in"), tyreDiameterIn: s(25.3, "in", SOURCES.civic), efficiency: e(0.85, "of power"),
    rollStiffness: e(520, "lb-ft per degree"), barStiffness: e(330, "lb-ft per degree"), discLb: disc(16, 10), towingLb: null, gcwrLb: null,
    steering: { circleFt: noted(s(36.1, "ft", SOURCES.civic), "LX. The Sport needs 38.1 ft."), ratio: s(11.3, ":1", SOURCES.civic), turns: s(2.3, "turns", SOURCES.civic), layout: "rack" },
    compare: {
      chassis: g("One-piece body (unibody)"),
      engineDirection: g("Sideways, in front"),
      driven: g("Front"),
      gearbox: f("CVT: any ratio from 2.526 to 0.408", SOURCES.civic),
      front: f("MacPherson struts", SOURCES.civic),
      rear: f("Independent, multi-link", SOURCES.civic),
      brakes: g("Friction discs only"),
      weight: f("61 / 39", SOURCES.civic),
      path: g("Engine, belt gearbox, two short front shafts"),
      steering: g("Rack across the car, with two tie rods"),
    },
    notes: ["Tyre height is worked out from the listed size, 215/55R16.", "The 1.5L turbo is not in this sedan's 2025 list. It lives on in the Civic Si (200 hp, read in search results only)."],
  },
  {
    id: "camry", name: "Toyota Camry Hybrid", exact: "2025 Toyota Camry, front-wheel drive",
    oneLine: "One small gear set blends an engine and two electric machines.",
    color: "#2dd4bf", kind: "hybrid", frame: "unibody", body: "sedan", engineDirection: "sideways", cylinders: 4,
    driven: "front", frontAxle: "independent", rearAxle: "independent", rearSprings: "coil",
    engine: {
      name: "2.5L four-cylinder (A25A-FXS)", litres: s(2.5, "L", SOURCES.camryWiki),
      hp: s(184, "hp", SOURCES.camryWiki), hpRpm: s(6000, "rpm", SOURCES.camryWiki),
      torqueLbFt: s(163, "lb-ft", SOURCES.camryWiki), torqueRpm: s(5200, "rpm", SOURCES.camryWiki),
      idleRpm: e(1000, "rpm"), redlineRpm: e(6300, "rpm"),
    },
    motors: { front: { name: "Drive motor (MG2)", torqueNm: e(200, "N·m"), powerKw: e(100, "kW"), ratio: s((57 / 23) * 3.542, ":1", SOURCES.ornl) } },
    batteryChargeKw: e(30, "kW", "Estimate: about the 41 hp gap between the 225 hp total and the 184 hp engine."),
    gearboxes: [{ id: "split", name: "Planetary power split", ratios: [], axle: s(3.542, ":1", SOURCES.ornl),
      roadLoad: epa(SOURCES.epa2025, "Row CAMRY HEV FF LE, 2025.", 21.055, 0.18592, 0.016342, 3750) }],
    lowRange: null,
    curbLb: s(3450, "lb", SOURCES.camryPress), frontShare: e(0.6, "of weight"), wheelbaseIn: e(111, "in"), trackIn: e(63, "in"),
    cgHeightIn: e(21.5, "in"), tyreDiameterIn: e(26.5, "in"), efficiency: e(1, "of power", "Losses are left out so the power sums stay easy to check."),
    rollStiffness: e(580, "lb-ft per degree"), barStiffness: e(360, "lb-ft per degree"), discLb: disc(19, 11), towingLb: null, gcwrLb: null,
    steering: { circleFt: e(38, "ft", "Estimate: listings disagree, 37.4 ft and 38.1 ft, so we use 38."), ratio: null, turns: null, layout: "rack" },
    compare: {
      chassis: g("One-piece body (unibody)"),
      engineDirection: g("Sideways, in front"),
      driven: f("Front (all-wheel drive is a separate version)", SOURCES.camryPress),
      gearbox: f("Planetary power split, no steps", SOURCES.ornl),
      front: g("MacPherson struts"),
      rear: f("Independent, multi-link", SOURCES.camryPress),
      brakes: g("Motor slows the car first, friction discs do the rest"),
      weight: e2("60 / 40"),
      path: f("Engine and motors meet in one gear set, then two front shafts", SOURCES.ornl),
      steering: g("Rack across the car, with two tie rods"),
    },
    notes: ["225 hp is the total. The weight is the lightest trim of a 3,450 to 3,649 lb range.", "The gear teeth are from the 2007 Camry. The 2025 unit, its motor torque and its battery size are not confirmed."],
  },
  {
    id: "model-y", name: "Tesla Model Y", exact: "Tesla Model Y Long Range, all-wheel drive",
    oneLine: "A flat battery under the floor, a motor at each end and one gear.",
    color: "#c084fc", kind: "electric", frame: "unibody", body: "crossover", engineDirection: "none", cylinders: 0,
    driven: "all", frontAxle: "independent", rearAxle: "independent", rearSprings: "coil",
    engine: null,
    motors: {
      front: { name: "Front induction motor", torqueNm: e(220, "N·m"), powerKw: e(118, "kW", MOTOR_SHARE), ratio: s(9, ":1", SOURCES.teslaManual) },
      rear: { name: "Rear permanent-magnet motor", torqueNm: e(330, "N·m"), powerKw: e(173, "kW", MOTOR_SHARE), ratio: s(9, ":1", SOURCES.teslaManual) },
    },
    batteryChargeKw: e(85, "kW"),
    gearboxes: [{ id: "single", name: "One fixed gear at each end", ratios: [], axle: s(9, ":1", SOURCES.teslaManual),
      roadLoad: epa(SOURCES.epa2025, "Row Model Y Long Range AWD, 2025, rated 390 hp.", 37.77, -0.1538, 0.02044, 4750) }],
    lowRange: null,
    curbLb: e(4400, "lb"), frontShare: e(0.48, "of weight"), wheelbaseIn: e(114, "in"), trackIn: e(64, "in"),
    cgHeightIn: e(20, "in"), tyreDiameterIn: e(28, "in"), efficiency: e(0.92, "of power"),
    rollStiffness: e(900, "lb-ft per degree"), barStiffness: e(520, "lb-ft per degree"), discLb: disc(24, 20), towingLb: null, gcwrLb: null,
    steering: { circleFt: noted(s(39.8, "ft", SOURCES.teslaManual), `5 seats. ${SEARCH}`), ratio: null, turns: noted(s(2.4, "turns", SOURCES.teslaManual), SEARCH), layout: "rack" },
    compare: {
      chassis: g("One-piece body with a flat battery pack bolted under it"),
      engineDirection: g("No engine"),
      driven: f("All four, a motor at each end", SOURCES.teslaManual),
      gearbox: f("One fixed 9:1 gear at each end", SOURCES.teslaManual),
      front: g("Independent, wishbones and coils"),
      rear: g("Independent, multi-link"),
      brakes: g("Motors slow the car first, friction discs do the rest"),
      weight: e2("48 / 52"),
      path: f("Battery, two motors, two gear sets, four short shafts", SOURCES.teslaManual),
      steering: f("Electric rack across the car", SOURCES.teslaManual),
    },
    notes: ["This car's pack uses 2170 cells and is not structural: it is a flat box under a normal floor.", "Some Texas-built cars had a structural pack with 4680 cells, where the pack is the floor.", "The EPA rates the car at 390 hp (291 kW) in all. How that splits between front and rear is our guess, and so is the motor torque."],
  },
  {
    id: "mustang", name: "Ford Mustang GT", exact: "Ford Mustang GT, 5.0L V8 (2024 power, 2026 gearing sheet)",
    oneLine: "A high-revving V8 in front sends everything to the back wheels.",
    color: "#fb923c", kind: "stepped", frame: "unibody", body: "coupe", engineDirection: "lengthways", cylinders: 8,
    driven: "rear", frontAxle: "independent", rearAxle: "independent", rearSprings: "coil",
    engine: {
      name: "5.0L V8", litres: s(5, "L", SOURCES.mustangSpecs),
      hp: s(480, "hp", SOURCES.mustangSpecs), hpRpm: s(7150, "rpm", SOURCES.mustangSpecs),
      torqueLbFt: s(415, "lb-ft", SOURCES.mustangSpecs), torqueRpm: s(4900, "rpm", SOURCES.mustangSpecs),
      idleRpm: e(700, "rpm"), redlineRpm: e(7500, "rpm"),
    },
    motors: null, batteryChargeKw: null,
    gearboxes: [
      { id: "manual", name: "6-speed manual", ratios: list([3.23, 2.1, 1.42, 1, 0.81, 0.62], SOURCES.mustangSpecs), axle: s(3.55, ":1", SOURCES.mustangSpecs),
        roadLoad: epa(SOURCES.epa2024, "Row Mustang, 5.0L, manual, 2024, 3.55 axle.", 36.15, 0.2252, 0.01911, 4250) },
      tenSpeed(s(3.15, ":1", SOURCES.mustangSpecs), epa(SOURCES.epa2024, "Row Mustang, 5.0L, automatic, 2024, 3.15 axle.", 39.09, -0.2024, 0.02314, 4250)),
    ],
    lowRange: null,
    curbLb: s(3821, "lb", SOURCES.mustangData), frontShare: e(0.54, "of weight"), wheelbaseIn: s(107.05, "in", SOURCES.mustangData),
    trackIn: s(63.5, "in", SOURCES.mustangData), cgHeightIn: e(20, "in"), tyreDiameterIn: e(27, "in"), efficiency: e(0.85, "of power"),
    rollStiffness: e(850, "lb-ft per degree"), barStiffness: e(650, "lb-ft per degree"), discLb: disc(28, 18), towingLb: null, gcwrLb: null,
    steering: { circleFt: noted(s(37.8, "ft", SOURCES.mustangSpecs), `With 18 or 19 in wheels; 40.0 ft with 20 in. 2026 sheet. ${SEARCH}`), ratio: noted(s(15.5, ":1", SOURCES.mustangSpecs), SEARCH), turns: null, layout: "rack" },
    compare: {
      chassis: g("One-piece body (unibody)"),
      engineDirection: g("Lengthways, in front"),
      driven: g("Rear"),
      gearbox: f("6-speed manual or 10-speed automatic", SOURCES.mustangSpecs),
      front: g("MacPherson-type struts"),
      rear: f("Independent, multi-link", SOURCES.mustangData),
      brakes: g("Friction discs only"),
      weight: e2("54 / 46"),
      path: f("Engine, gearbox, one long driveshaft, limited-slip rear", SOURCES.mustangSpecs),
      steering: f("Electric rack across the car", SOURCES.mustangSpecs),
    },
    notes: ["Power is from the 2024 car and gearing from Ford's 2026 sheet.", "What the driveshaft is made of was not confirmed, so it is left out."],
  },
];

function e2(text: string): Fact {
  return { text, source: EST, status: "estimated" };
}

export function getVehicle(id: string): VehicleData | null {
  return VEHICLES.find((v) => v.id === id) ?? null;
}

export const COMPARE_ROWS: readonly { key: keyof VehicleData["compare"]; label: string; why: string }[] = [
  { key: "chassis", label: "Chassis", why: "A separate frame takes towing and twisting loads. A one-piece body is lighter and stiffer for its weight." },
  { key: "engineDirection", label: "Engine direction", why: "Sideways leaves more cabin room. Lengthways lines up with a shaft to the back." },
  { key: "driven", label: "Driven wheels", why: "Pulling away pushes weight onto the back wheels, so where the drive goes decides how much grip it can use." },
  { key: "gearbox", label: "Gearbox", why: "An engine is strong only in part of its range, so gears keep it there. Electric motors need far less help." },
  { key: "front", label: "Front suspension", why: "Independent wheels steer and ride better. A solid axle is tough and keeps its tyres square to each other." },
  { key: "rear", label: "Rear suspension", why: "On a solid axle a bump on one side tilts the other wheel. Independent wheels move on their own." },
  { key: "brakes", label: "Brakes and energy recovery", why: "A motor can turn motion back into charge. Friction brakes can only turn it into heat." },
  { key: "weight", label: "Weight front / rear, %", why: "Weight over the driven wheels helps them grip when you set off." },
  { key: "path", label: "Path of the power", why: "Every extra shaft and gear adds weight and loses a little power, but lets the drive reach more wheels." },
  { key: "steering", label: "Steering", why: "A rack is light and direct. A box and long rods suit a solid axle, because the rods can follow it as it moves." },
];

/** Every Spec inside a value, with its path. The test walks this so no number slips in unmarked. */
export function collectSpecs(root: unknown, at = ""): { path: string; spec: Spec }[] {
  if (!root || typeof root !== "object") return [];
  const o = root as Record<string, unknown>;
  if (typeof o.value === "number" && "status" in o) return [{ path: at, spec: root as Spec }];
  return Object.entries(o).flatMap(([k, v]) => collectSpecs(v, at ? `${at}.${k}` : k));
}

export type { VehicleId };
