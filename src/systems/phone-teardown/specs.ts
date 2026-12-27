/**
 * 📱 DISSECTED PHONE 3D TEARDOWN: pure hardware specifications, physical millimeter dimensions,
 * thermal budgets, screw/connector metadata, and architecture comparison for Samsung Galaxy S24+
 * (primary) and Apple iPhone 17. Zero Three.js or DOM imports so Node tests run directly.
 */

export type PhoneId = "galaxy-s24-plus" | "iphone-17";
export type ViewMode = "hardware" | "thermal" | "power" | "heatpath";

export * from "./screwMap";
export * from "./thermalModel";

export interface HardwareLayer {
  id: string;
  order: number; // 0 = front glass, 8 = rear cover
  name: string;
  shortName: string;
  category: "display" | "chassis" | "thermal" | "silicon" | "optics" | "power" | "io" | "wireless" | "shell";
  /** Physical bounding size in millimeters: [width, height, thickness] */
  dimsMm: [number, number, number];
  /** Offset from phone center in millimeters: [x, y] */
  offsetMm: [number, number];
  /** Resting Z coordinate in mm inside assembled phone (front = +, back = -) */
  restZMm: number;
  /** Additional Z spacing multiplier when exploded (mm at 100% explode) */
  explodeOffsetMm: number;
  color: string;
  accentColor: string;
  /** Sustained peak heat load in watts (used by Thermal view) */
  thermalW: number;
  /** Peak surface temperature under sustained load (°C) */
  peakTempC: number;
  /** Power rail description (used by Power Rails view) */
  powerRail: string;
  powerHighlight: boolean;
  screws: string;
  connector: string;
  repairDifficulty: "Easy" | "Moderate" | "Hard";
  specs: string[];
  failureModes: string[];
  teardownTip: string;
}

export interface PhoneSpec {
  id: PhoneId;
  brand: string;
  model: string;
  modelCode: string;
  soc: string;
  dimensionsMm: [number, number, number]; // [W, H, D]
  massG: number;
  batteryMah: number;
  batteryWh: number;
  fastChargeW: number;
  wirelessChargeW: number;
  ingressRating: string;
  screwStandard: string;
  entrySide: string;
  repairabilityScore: number; // out of 10
  summary: string;
  layers: HardwareLayer[];
}

export const PHONES: Record<PhoneId, PhoneSpec> = {
  "galaxy-s24-plus": {
    id: "galaxy-s24-plus",
    brand: "Samsung",
    model: "Galaxy S24+",
    modelCode: "SM-S926U (US Snapdragon)",
    soc: "Qualcomm Snapdragon 8 Gen 3 for Galaxy (4 nm TSMC)",
    dimensionsMm: [75.9, 158.5, 7.7],
    massG: 196,
    batteryMah: 4900,
    batteryWh: 18.45,
    fastChargeW: 45,
    wirelessChargeW: 15,
    ingressRating: "IP68 (1.5 m / 30 min)",
    screwStandard: "Phillips #00 throughout (25 screws: 23× 3.5 mm, 2× 2.5 mm)",
    entrySide: "Rear Gorilla Glass Victus 2 (heated adhesive)",
    repairabilityScore: 8.2, // Neon estimate (not an official iFixit score)
    summary:
      "Classic rear-entry flagship built around a rigid Armor Aluminum 2 midframe, a 1.6x enlarged copper vapor chamber, modular USB-C sub-board, and a pull-pouch 4,900 mAh battery.",
    layers: [
      {
        id: "s24-display",
        order: 0,
        name: '6.7" Dynamic AMOLED 2X + Ultrasonic Fingerprint',
        shortName: "AMOLED Display",
        category: "display",
        dimsMm: [73.4, 156.0, 1.3],
        offsetMm: [0, 0],
        restZMm: 3.2,
        explodeOffsetMm: 46,
        color: "#111827",
        accentColor: "#38bdf8",
        thermalW: 2.1,
        peakTempC: 42,
        powerRail: "ELVDD +4.6 V / ELVSS -4.4 V (AMOLED PMIC)",
        powerHighlight: false,
        screws: "None (perimeter adhesive to midframe)",
        connector: "1x 44-pin Display FPC routed through midframe slot",
        repairDifficulty: "Moderate",
        specs: [
          "3120 × 1440 QHD+ LTPO OLED (1–120 Hz adaptive refresh)",
          "2,600 nits peak outdoor HDR brightness",
          "Qualcomm 3D Sonic Gen 2 ultrasonic fingerprint transducer bonded beneath panel",
          "Corning Gorilla Glass Victus 2 cover lens",
        ],
        failureModes: ["Green vertical line from drop-flexed COF driver", "Ultrasonic recalibration needed after glass-only swap"],
        teardownTip: "Samsung service packs ship the AMOLED pre-bonded to a fresh Armor Aluminum midframe, cutting screen swaps to ~20 minutes.",
      },
      {
        id: "s24-midframe",
        order: 1,
        name: "CNC Armor Aluminum 2 Midframe & Antenna Bands",
        shortName: "Aluminum Midframe",
        category: "chassis",
        dimsMm: [75.9, 158.5, 2.2],
        offsetMm: [0, 0],
        restZMm: 1.8,
        explodeOffsetMm: 34,
        color: "#64748b",
        accentColor: "#94a3b8",
        thermalW: 0.4,
        peakTempC: 44,
        powerRail: "Chassis GND reference + mmWave 5G antenna feed windows",
        powerHighlight: false,
        screws: "Threads for all 25 Phillips #00 screws (3.5 mm, plus two 2.5 mm)",
        connector: "Spring-finger RF ground clips + side power/volume button flex",
        repairDifficulty: "Easy",
        specs: [
          "Extruded & CNC-milled Armor Aluminum 2 perimeter rail",
          "Injection-molded PBT polymer antenna breaks (sub-6 + mmWave window)",
          "Milled pocket for vapor chamber & flush battery pull-pouch well",
        ],
        failureModes: ["Bent frame rail cracks rear seal and lifts back glass"],
        teardownTip: "Every internal screw in the S24+ uses the same Phillips #00 driver — zero proprietary pentalobes.",
      },
      {
        id: "s24-vapor",
        order: 2,
        name: "1.6× Enlarged Copper Vapor Chamber",
        shortName: "Vapor Chamber",
        category: "thermal",
        dimsMm: [46.0, 92.0, 0.55],
        offsetMm: [-4.0, 12.0],
        restZMm: 1.0,
        explodeOffsetMm: 22,
        color: "#c26d3a",
        accentColor: "#f97316",
        thermalW: 9.2,
        peakTempC: 68,
        powerRail: "Passive two-phase thermal spreader (0 V, chassis grounded)",
        powerHighlight: false,
        screws: "Bonded into milled midframe recess",
        connector: "Thermal interface paste + copper foil over SoC shield",
        repairDifficulty: "Hard",
        specs: [
          "1.6× larger surface area than Galaxy S23+ cooling plate",
          "Sintered copper mesh wick sealed with micro-dosed deionized water",
          "Evaporates directly above Snapdragon 8 Gen 3 die and condenses down toward battery bay",
        ],
        failureModes: ["Puncturing copper foil vents vacuum and drops sustained GPU clocks by ~35%"],
        teardownTip: "Never pry inside the copper cavity — always replace dried gray TIM paste on the SoC EMI shield before closing.",
      },
      {
        id: "s24-logic",
        order: 3,
        name: "Stacked Logic Board (Snapdragon 8 Gen 3 · 12 GB LPDDR5X)",
        shortName: "Main Logic Board",
        category: "silicon",
        dimsMm: [58.0, 48.0, 1.4],
        offsetMm: [-5.5, 41.0],
        restZMm: 0.1,
        explodeOffsetMm: 11,
        color: "#0f3d2e",
        accentColor: "#10b981",
        thermalW: 8.8,
        peakTempC: 79,
        powerRail: "VBAT 3.88 V -> Dual Qualcomm PM8550 PMICs -> 0.75 V Core / 1.1 V LPDDR5X",
        powerHighlight: true,
        screws: "2× Phillips #00 (3.5 mm) + 5 more through the earpiece speaker",
        connector: "10× board-to-board FPCs + 3× coax RF jumpers + top speaker pogo pads",
        repairDifficulty: "Moderate",
        specs: [
          "Snapdragon 8 Gen 3 for Galaxy (1× Cortex-X4 @ 3.39 GHz + Adreno 750 GPU)",
          "12 GB LPDDR5X PoP stacked directly atop SoC package",
          "256 / 512 GB UFS 4.0 NAND flash + Snapdragon X75 5G modem",
          "Dual-layer interposer PCB saves ~32% horizontal board area",
        ],
        failureModes: ["Solder-ball crack on interposer after severe edge impact", "Coax RF connector lifted if pried vertically"],
        teardownTip: "Disconnect the battery FPC FIRST before touching any camera or display ribbon so you never short backlight/sensor rails.",
      },
      {
        id: "s24-cameras",
        order: 4,
        name: "Triple Rear OIS Camera Array (50 / 10 / 12 MP) + 12 MP Selfie",
        shortName: "Triple OIS Cameras",
        category: "optics",
        dimsMm: [19.5, 50.0, 4.4],
        offsetMm: [21.5, 44.0],
        restZMm: -0.2,
        explodeOffsetMm: 0,
        color: "#1e293b",
        accentColor: "#60a5fa",
        thermalW: 2.8,
        peakTempC: 51,
        powerRail: "AVDD 2.8 V sensor analog + 3.0 V VCM OIS actuator coils",
        powerHighlight: false,
        screws: "Bracketed under upper loudspeaker cover",
        connector: "4× dedicated MIPI CSI-2 board-to-board FPC ribbons",
        repairDifficulty: "Easy",
        specs: [
          "50 MP Wide: Samsung ISOCELL GN3 1/1.56\", f/1.8, Dual-Pixel PDAF + OIS",
          "10 MP 3× Optical Telephoto: 1/3.94\", f/2.4, OIS voice-coil suspension",
          "12 MP 120° Ultrawide: 1/2.55\", f/2.2, Super Steady crop",
          "12 MP Front Dual-Pixel AF camera glued in top-center punch-hole",
        ],
        failureModes: ["OIS rattle (normal when unpowered; buzzing under video indicates VCM Hall-sensor drift)"],
        teardownTip: "All three rear modules lift cleanly once their FPCs are unclipped; never touch the uncoated IR glass elements with bare fingers.",
      },
      {
        id: "s24-battery",
        order: 5,
        name: "4,900 mAh Typ / 4,755 mAh Rated (18.45 Wh) Li-Ion Pull-Pouch Battery",
        shortName: "4900 mAh Battery",
        category: "power",
        dimsMm: [60.5, 76.0, 2.8],
        offsetMm: [-3.5, -18.0],
        restZMm: -0.9,
        explodeOffsetMm: -12,
        color: "#1f2937",
        accentColor: "#facc15",
        thermalW: 3.1,
        peakTempC: 43,
        powerRail: "3.88 V Nominal (4.47 V max) · 45 W 10 V/4.5 A PPS Fast Charge",
        powerHighlight: true,
        screws: "None (blue pull-pouch release film wrapper)",
        connector: "Wide high-current battery FPC with sense/NTC pins",
        repairDifficulty: "Easy",
        specs: [
          "Rated 4,755 mAh / Typical 4,900 mAh · 18.88 Wh single-cell pouch",
          "Factory-installed blue wrap-around pull pouch eliminates isopropyl soaking",
          "Dual onboard NTC thermistors throttle 45 W PPS charge above 41°C",
        ],
        failureModes: ["Swelling after 900+ hot charge cycles pushes back glass open"],
        teardownTip: "Unplug it first, then peel the blue tab and lift it straight up — zero metal pry tools near a lithium pouch cell!",
      },
      {
        id: "s24-subboard",
        order: 6,
        name: "Bottom Sub-Board: USB-C 3.2, SIM, Mic & X-Axis Haptics",
        shortName: "USB-C Sub-Board",
        category: "io",
        dimsMm: [62.0, 22.0, 2.8],
        offsetMm: [0, -64.0],
        restZMm: -0.6,
        explodeOffsetMm: -22,
        color: "#14532d",
        accentColor: "#34d399",
        thermalW: 1.6,
        peakTempC: 45,
        powerRail: "VBUS 5–11 V USB-PD 3.0 PPS input + moisture-detect ADC",
        powerHighlight: true,
        screws: "3× Phillips #00 (3.5 mm) + 7 through the loudspeaker + 2 short 2.5 mm antenna screws",
        connector: "Main interconnect FPC + 2× coax RF antennas + speaker spring pads",
        repairDifficulty: "Easy",
        specs: [
          "Modular USB-C 3.2 Gen 1 port (5 Gbps + DeX DisplayPort Alt Mode)",
          "Red silicone IP68 O-ring around port barrel & SIM tray eject seal",
          "Separate X-axis linear resonant actuator (LRA) beside USB-C port",
        ],
        failureModes: ["Pocket lint / moisture corrosion trips USB moisture alert; whole sub-board swaps in 10 minutes"],
        teardownTip: "Pop the SIM tray out BEFORE lifting the bottom sub-board or you will snap the internal ejector lever.",
      },
      {
        id: "s24-wireless",
        order: 7,
        name: "15 W Qi Wireless Charging, NFC & UWB Graphite Flex",
        shortName: "Qi / NFC Coil",
        category: "wireless",
        dimsMm: [60.0, 82.0, 0.4],
        offsetMm: [-2.0, -14.0],
        restZMm: -2.4,
        explodeOffsetMm: -34,
        color: "#27272a",
        accentColor: "#eab308",
        thermalW: 2.5,
        peakTempC: 46,
        powerRail: "15 W Qi inductive RX / 4.5 W reverse PowerShare TX -> Charger IC",
        powerHighlight: true,
        screws: "6× Phillips #00 (3.5 mm)",
        connector: "1× multi-pin power/NFC flex + thermistor trace",
        repairDifficulty: "Easy",
        specs: [
          "Multi-strand copper spiral RX/TX coil backed by ferrite flux shield",
          "Integrated NFC payment loop & Samsung Ultra-Wideband (UWB) antenna",
          "Full-surface black synthetic graphite sheet spreads battery heat",
        ],
        failureModes: ["Torn coil thermistor trace causes 'Phone temperature too low' charging lock"],
        teardownTip: "Lift gently from the bottom corner after unclipping its press connector; creases in the ferrite sheet cut Qi efficiency.",
      },
      {
        id: "s24-backglass",
        order: 8,
        name: "Gorilla Glass Victus 2 Satin Rear Panel & Camera Rings",
        shortName: "Rear Glass Cover",
        category: "shell",
        dimsMm: [74.6, 157.2, 0.9],
        offsetMm: [0, 0],
        restZMm: -3.4,
        explodeOffsetMm: -46,
        color: "#334155",
        accentColor: "#cbd5e1",
        thermalW: 0.0,
        peakTempC: 40,
        powerRail: "Non-conductive dielectric RF/Qi transparent rear cover",
        powerHighlight: false,
        screws: "None (die-cut IP68 perimeter foam tape)",
        connector: "Zero cables attached to rear glass!",
        repairDifficulty: "Easy",
        specs: [
          "Frosted Corning Gorilla Glass Victus 2 with individual anodized lens bezels",
          "Zero flex cables bonded to back cover — opens cleanly like a lid",
          "Requires replacement die-cut waterproof gasket to restore IP68 rating",
        ],
        failureModes: ["Shattered back glass compromises IP68 water seal"],
        teardownTip: "Warm perimeter to 75°C for 2 minutes, use suction cup + thin plastic pick (< 3 mm depth near right buttons).",
      },
    ],
  },
  "iphone-17": {
    id: "iphone-17",
    brand: "Apple",
    model: "iPhone 17",
    modelCode: "A3258 (US eSIM-Only)",
    soc: "Apple A19 (3 nm N3P) · 6-Core CPU / 5-Core GPU",
    dimensionsMm: [71.5, 149.6, 7.95],
    massG: 177,
    batteryMah: 3692,
    batteryWh: 14.3,
    fastChargeW: 40,
    wirelessChargeW: 25,
    ingressRating: "IP68 (6 m / 30 min)",
    screwStandard: "Pentalobe P2 + Tri-point Y000 + Phillips/Standoff mix",
    entrySide: "Dual-entry (independent removable back glass OR front display)",
    repairabilityScore: 7.9,
    summary:
      "Dual-entry architecture with independent removable back glass, MagSafe Qi2 neodymium ring, electrically-releasable battery adhesive, dual 48 MP vertical Fusion cameras, and a large Taptic Engine.",
    layers: [
      {
        id: "ip17-display",
        order: 0,
        name: '6.3" Super Retina XDR ProMotion 120 Hz + Ceramic Shield 2',
        shortName: "ProMotion OLED",
        category: "display",
        dimsMm: [69.2, 147.2, 1.35],
        offsetMm: [0, 0],
        restZMm: 3.3,
        explodeOffsetMm: 46,
        color: "#0b1120",
        accentColor: "#818cf8",
        thermalW: 1.9,
        peakTempC: 41,
        powerRail: "OLED PMIC + Ambient Light / Proximity Sensor Flex",
        powerHighlight: false,
        screws: "2× Pentalobe P2 bottom security screws + perimeter clip rail",
        connector: "Display + Touch FPC + upper ambient sensor flex",
        repairDifficulty: "Moderate",
        specs: [
          "6.3\" LTPO OLED (1–120 Hz ProMotion, Always-On Display, 3,000 nits peak)",
          "Ceramic Shield 2 glass-ceramic matrix with anti-reflective coating",
          "Dynamic Island houses TrueDepth IR flood illuminator & 18 MP Center Stage camera",
        ],
        failureModes: ["Torn top sensor flex disables True Tone & auto-brightness"],
        teardownTip: "Dual-entry chassis means you NEVER have to pull the expensive OLED just to swap a cracked back glass or battery.",
      },
      {
        id: "ip17-chassis",
        order: 1,
        name: "Recycled Aluminum Dual-Entry Structural Frame",
        shortName: "Aluminum Chassis",
        category: "chassis",
        dimsMm: [71.5, 149.6, 2.3],
        offsetMm: [0, 0],
        restZMm: 1.8,
        explodeOffsetMm: 34,
        color: "#475569",
        accentColor: "#cbd5e1",
        thermalW: 0.4,
        peakTempC: 42,
        powerRail: "Chassis GND + Action Button & Camera Control capacitive/force flex",
        powerHighlight: false,
        screws: "Mixed Pentalobe P2, Tri-point Y000, and standoff screws",
        connector: "Spring contacts + bonded Camera Control sapphire force sensor",
        repairDifficulty: "Moderate",
        specs: [
          "Central structural mid-plate opens from BOTH front and rear faces",
          "eSIM-only US chassis frees lower-left internal volume for battery & antenna",
          "Integrated sapphire-crystal Camera Control capacitive/pressure button",
        ],
        failureModes: ["Camera Control button flex is laser-welded to frame (requires full housing transfer)"],
        teardownTip: "Use a magnetic screw mat: a 7.7 mm bottom screw or a longer cowling screw in a 1 mm Y000 hole can pierce board traces.",
      },
      {
        id: "ip17-thermal",
        order: 2,
        name: "Graphene / Aluminum Thermal Substructure",
        shortName: "Thermal Substructure",
        category: "thermal",
        dimsMm: [44.0, 82.0, 0.5],
        offsetMm: [-2.0, 8.0],
        restZMm: 0.9,
        explodeOffsetMm: 22,
        color: "#3f3f46",
        accentColor: "#fb923c",
        thermalW: 7.4,
        peakTempC: 63,
        powerRail: "Passive aluminum + multi-layer graphene heat spreader",
        powerHighlight: false,
        screws: "Laser-welded thermal substructure plate",
        connector: "High-conductivity thermal elastomer pads over A19 logic sandwich",
        repairDifficulty: "Hard",
        specs: [
          "100% recycled aluminum thermal substructure channels A19 heat outward",
          "Multi-layer synthetic graphene sheets under logic board and battery bay",
          "Lighter than a full copper vapor chamber while keeping bursts cool",
        ],
        failureModes: ["Torn graphene film creates localized rear glass hot spots during 4K60 capture"],
        teardownTip: "Keep thermal elastomer pads clean of dust so the logic sandwich maintains tight contact.",
      },
      {
        id: "ip17-logic",
        order: 3,
        name: "Ultra-Compact Stacked Logic Board (Apple A19 · 3 nm)",
        shortName: "A19 Logic Board",
        category: "silicon",
        dimsMm: [28.0, 52.0, 1.8],
        offsetMm: [-17.5, 36.0],
        restZMm: 0.1,
        explodeOffsetMm: 11,
        color: "#0f172a",
        accentColor: "#38bdf8",
        thermalW: 7.2,
        peakTempC: 76,
        powerRail: "VBAT 3.89 V -> Apple Custom PMICs -> A19 Performance/Efficiency Rails",
        powerHighlight: true,
        screws: "4× standoff screws + cowling plates (Y000)",
        connector: "High-density vertical stacked FPCs under metal retention brackets",
        repairDifficulty: "Hard",
        specs: [
          "Apple A19 (TSMC N3P 3 nm) with hardware Neural Accelerators & ray tracing",
          "Double-sided folded sandwich PCB packed tightly along right edge",
          "Apple N1 wireless networking chip (Wi-Fi 7, Bluetooth 6, Thread) + 5G modem",
        ],
        failureModes: ["Micro-BGA interposer separation after torsional bend"],
        teardownTip: "Remove every metal cowling bracket carefully; Apple shields every press connector against drop shock.",
      },
      {
        id: "ip17-cameras",
        order: 4,
        name: "Dual 48 MP Fusion Vertical Camera Cluster + TrueDepth",
        shortName: "Dual 48 MP Fusion",
        category: "optics",
        dimsMm: [24.0, 38.0, 3.6],
        offsetMm: [18.5, 45.0],
        restZMm: -0.2,
        explodeOffsetMm: 0,
        color: "#1e1b4b",
        accentColor: "#a78bfa",
        thermalW: 2.6,
        peakTempC: 49,
        powerRail: "2.8 V Dual Sensor Rails + Sensor-Shift OIS Magnetic Suspension",
        powerHighlight: false,
        screws: "3× Y000 cowling + stainless alignment bracket",
        connector: "2× Rear MIPI FPCs + TrueDepth IR dot-projector module",
        repairDifficulty: "Moderate",
        specs: [
          "48 MP Main Fusion (f/1.6, Sensor-Shift OIS + optical-quality 2× 12 MP crop)",
          "48 MP Fusion Ultrawide (f/2.2, 120° FOV + 4× macro resolution)",
          "Vertical pill layout enables stereoscopic Spatial Video capture in landscape",
        ],
        failureModes: ["Dust inside macro element if back glass seal is breached"],
        teardownTip: "Apple Repair Assistant now calibrates genuine replacement camera assemblies directly on-device.",
      },
      {
        id: "ip17-battery",
        order: 5,
        name: "3,692 mAh (14.3 Wh) Electrically-Releasable Battery",
        shortName: "E-Release Battery",
        category: "power",
        dimsMm: [54.0, 62.0, 2.8],
        offsetMm: [2.0, -24.0],
        restZMm: -0.9,
        explodeOffsetMm: -12,
        color: "#18181b",
        accentColor: "#facc15",
        thermalW: 2.7,
        peakTempC: 41,
        powerRail: "3.89 V Nominal · 40 W USB-PD Fast Charge (50% in 20 min)",
        powerHighlight: true,
        screws: "None (ionic electrically-debonding adhesive)",
        connector: "Protected press FPC under Y000 cowling",
        repairDifficulty: "Easy",
        specs: [
          "Ionic electrically-releasable adhesive debonds cleanly under low-voltage DC without prying or solvent soaking",
          "No stretch-release tabs snapping halfway underneath the cell",
          "High-cycle lithium chemistry rated for 1,000 cycles to 80% capacity",
        ],
        failureModes: ["Using metal pry bar instead of approved electrical debond risks puncturing cell"],
        teardownTip: "Apple's steps: 9 V, red to the silver battery tab, black to the speaker's lower-right grounding screw, held for 90 seconds.",
      },
      {
        id: "ip17-taptic",
        order: 6,
        name: "Taptic Engine, Bottom Speaker & USB-C Assembly",
        shortName: "Taptic & USB-C",
        category: "io",
        dimsMm: [60.0, 21.0, 3.2],
        offsetMm: [0, -61.0],
        restZMm: -0.6,
        explodeOffsetMm: -22,
        color: "#27272a",
        accentColor: "#34d399",
        thermalW: 1.3,
        peakTempC: 42,
        powerRail: "VBUS 5–15 V USB-C PD + Haptic H-Bridge Driver",
        powerHighlight: true,
        screws: "6× Phillips/Y000 securing Taptic Engine, speaker, and port bracket",
        connector: "Dedicated Taptic FPC + lower USB-C charging port flex",
        repairDifficulty: "Moderate",
        specs: [
          "Large linear oscillating Taptic Engine delivers crisp sub-millisecond clicks",
          "Waterproof acoustic chamber speaker with barometric vent membrane",
          "USB-C charging/data port (USB 2.0 480 Mbps on base iPhone 17)",
        ],
        failureModes: ["USB-C flex snakes beneath logic board edge, taking more steps than S24+'s modular daughterboard"],
        teardownTip: "Remove the Taptic Engine first to gain straight-line access to the USB-C retention screws.",
      },
      {
        id: "ip17-magsafe",
        order: 7,
        name: "MagSafe Qi2 25 W Coil + Neodymium Magnet Array",
        shortName: "MagSafe Qi2 Ring",
        category: "wireless",
        dimsMm: [56.0, 56.0, 0.65],
        offsetMm: [0, -6.0],
        restZMm: -2.4,
        explodeOffsetMm: -34,
        color: "#334155",
        accentColor: "#eab308",
        thermalW: 3.0,
        peakTempC: 45,
        powerRail: "25 W Qi2 / MagSafe Inductive RX + NFC Alignment Magnet Array",
        powerHighlight: true,
        screws: "Bonded to inside of removable back glass",
        connector: "1× Rear-glass interconnect flex (MagSafe + rear mic + flash)",
        repairDifficulty: "Easy",
        specs: [
          "18-segment neodymium magnet ring + bottom alignment magnet",
          "Up to 25 W MagSafe / Qi2.2 wireless fast charging",
          "Bundled directly on the removable back glass assembly with True Tone flash",
        ],
        failureModes: ["Opening back glass too quickly past 90° rips the MagSafe/flash flex"],
        teardownTip: "With the back facing you, swing the glass open to the right and unplug its cable before separating it.",
      },
      {
        id: "ip17-backglass",
        order: 8,
        name: "Color-Infused Removable Back Glass",
        shortName: "Removable Back Glass",
        category: "shell",
        dimsMm: [70.2, 148.2, 0.95],
        offsetMm: [0, 0],
        restZMm: -3.5,
        explodeOffsetMm: -46,
        color: "#1e293b",
        accentColor: "#93c5fd",
        thermalW: 0.0,
        peakTempC: 39,
        powerRail: "Dielectric RF/MagSafe transparent rear cover (hosts MagSafe flex)",
        powerHighlight: false,
        screws: "2× bottom Pentalobe P2 screws + snap perimeter clips",
        connector: "Holds MagSafe coil & rear flash flex (unclip before full lift)",
        repairDifficulty: "Easy",
        specs: [
          "Color-infused dual-ion-exchange matte back glass",
          "Clips directly into chassis frame — much cheaper repair than old fused-frame iPhones",
          "IP68 perimeter seal rated to 6 meters for 30 minutes",
        ],
        failureModes: ["Forgetting to unscrew bottom P2 screws before heating bends rear retention clips"],
        teardownTip: "Remove the two bottom P2 screws first, warm lightly, and swing the glass open to the right (back facing you) to protect the MagSafe cable.",
      },
    ],
  },
};

export function layerExplodedZ(layer: HardwareLayer, explode01: number): number {
  const e = Math.max(0, Math.min(1, Number.isFinite(explode01) ? explode01 : 0));
  return layer.restZMm + layer.explodeOffsetMm * e;
}

/** Active heat-generating components sum (excludes passive spreaders, chassis, and glass). */
export function totalThermalWatts(phone: PhoneSpec): number {
  const passive = new Set(["thermal", "chassis", "shell"]);
  return Number(
    phone.layers
      .filter((l) => !passive.has(l.category))
      .reduce((sum, l) => sum + l.thermalW, 0)
      .toFixed(1),
  );
}

export function findLayer(phone: PhoneSpec, layerId: string): HardwareLayer | undefined {
  return phone.layers.find((l) => l.id === layerId);
}

export interface PhoneDiffRow {
  metric: string;
  s24Plus: string;
  iphone17: string;
  engineeringTakeaway: string;
}

export function comparePhones(): PhoneDiffRow[] {
  const s = PHONES["galaxy-s24-plus"];
  const a = PHONES["iphone-17"];
  return [
    {
      metric: "Chassis & Dimensions",
      s24Plus: `${s.dimensionsMm.join(" × ")} mm · ${s.massG} g`,
      iphone17: `${a.dimensionsMm.join(" × ")} mm · ${a.massG} g`,
      engineeringTakeaway: "S24+ is 8.9 mm taller & 4.4 mm wider to fit a 6.7\" QHD+ display, 3× tele module, and 4,900 mAh battery while staying 0.25 mm thinner.",
    },
    {
      metric: "Thermal Architecture",
      s24Plus: "1.6× two-phase copper vapor chamber",
      iphone17: "Recycled aluminum substructure + graphene sheets",
      engineeringTakeaway: "S24+'s liquid-vapor phase-change chamber spreads sustained gaming loads across a larger area; iPhone 17 saves mass using high-efficiency 3 nm N3P silicon.",
    },
    {
      metric: "Fasteners & Service Entry",
      s24Plus: "Unified Phillips #00 · Rear glass lid (0 cables)",
      iphone17: "P2 + Y000 + standoffs · Dual-entry (front or rear)",
      engineeringTakeaway: "S24+ wins on single-screwdriver simplicity and zero-cable back glass; iPhone 17 wins on independent front OR rear entry.",
    },
    {
      metric: "Battery & Release Method",
      s24Plus: `${s.batteryMah} mAh (${s.batteryWh} Wh) · Pull-pouch film`,
      iphone17: `${a.batteryMah} mAh (${a.batteryWh} Wh) · 9 V electrical debond`,
      engineeringTakeaway: "Both flagships eliminated brutal glued cells: Samsung uses a mechanical pull pouch while Apple uses ionic 9 V electrical debonding.",
    },
    {
      metric: "Charging & USB-C Modularity",
      s24Plus: "45 W PPS · 15 W Qi · Modular USB-C 3.2 daughterboard",
      iphone17: "40 W PD · 25 W MagSafe Qi2 · Integrated port flex",
      engineeringTakeaway: "S24+'s standalone USB-C sub-board swaps in minutes and supports 5 Gbps + DeX video out; iPhone 17 delivers stronger 25 W magnetic Qi2 alignment.",
    },
    {
      metric: "Rear Optics Stack",
      s24Plus: "Triple OIS (50 MP + 10 MP 3× optical + 12 MP UW)",
      iphone17: "Dual 48 MP Fusion vertical (48 MP Main + 48 MP UW)",
      engineeringTakeaway: "S24+ includes a true 3× optical telephoto module; iPhone 17 pairs a higher-res 48 MP ultrawide with vertical stereoscopic Spatial Video alignment.",
    },
  ];
}
