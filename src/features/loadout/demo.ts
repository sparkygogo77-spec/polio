/**
 * 🎒 LOADOUT: made-up workshop data for the demo page. Every name and shape here is original.
 * A shape is a list of boxes: [x, y, z, width, height, depth, colour].
 */
import type { Catalogue, Item } from "./menu";

export type Box = [number, number, number, number, number, number, string];
export type DemoItem = Item & { boxes: Box[] };

const STEEL = "#9aa7b4", DARK = "#3b424d", WOOD = "#a9784b", BRASS = "#d1a548", RED = "#c25446", BLUE = "#4d7fc4", GREEN = "#5d9d6a", GLOW = "#ffd67a", CHALK = "#e9e6dc";

type Fit = NonNullable<Item["attachments"]>[number];
const fit = (id: string, name: string, stats: Record<string, number>): Fit => ({ id, name, stats });
const FITS: Fit[] = [
  fit("grip", "Wrapped grip", { Speed: 1 }),
  fit("weight", "Counterweight", { Power: 2, Speed: -1 }),
  fit("long", "Long handle", { Reach: 2, Speed: -1 }),
  fit("lamp", "Clip lamp", { Reach: 1 }),
  fit("cord", "Wrist cord", { Speed: 1, Power: -1 }),
];

const item = (kind: string, id: string, name: string, power: number, speed: number, reach: number, boxes: Box[], attachments?: Fit[]): DemoItem =>
  ({ id, name, kind, stats: { Power: power, Speed: speed, Reach: reach }, boxes, attachments });

const ITEMS: DemoItem[] = [
  item("primary", "rivet-hammer", "Rivet hammer", 8, 3, 4, [[0, -0.2, 0, 0.16, 1.5, 0.16, WOOD], [0, 0.65, 0, 0.9, 0.42, 0.42, STEEL], [0.5, 0.65, 0, 0.12, 0.3, 0.3, DARK]], FITS),
  item("primary", "pry-lance", "Pry lance", 5, 5, 9, [[0, 0, 0, 0.12, 2, 0.12, DARK], [0, 1.08, 0, 0.24, 0.24, 0.1, STEEL], [0.14, 1.24, 0, 0.12, 0.2, 0.1, STEEL], [0, -0.7, 0, 0.18, 0.4, 0.18, RED]], FITS),
  item("primary", "coil-cutter", "Coil cutter", 6, 7, 3, [[0, -0.5, 0, 0.22, 0.6, 0.22, DARK], [0, -0.12, 0, 0.62, 0.14, 0.24, BRASS], [0, 0.5, 0, 0.28, 1.1, 0.08, STEEL], [0.2, 0.35, 0, 0.12, 0.12, 0.1, BLUE], [0.2, 0.7, 0, 0.12, 0.12, 0.1, BLUE]], FITS),
  item("secondary", "hand-lantern", "Hand lantern", 2, 6, 7, [[0, -0.45, 0, 0.7, 0.14, 0.7, DARK], [0, 0, 0, 0.46, 0.76, 0.46, GLOW], [0.3, 0, 0.3, 0.1, 0.76, 0.1, BRASS], [-0.3, 0, 0.3, 0.1, 0.76, 0.1, BRASS], [0.3, 0, -0.3, 0.1, 0.76, 0.1, BRASS], [-0.3, 0, -0.3, 0.1, 0.76, 0.1, BRASS], [0, 0.45, 0, 0.7, 0.14, 0.7, DARK], [0, 0.68, 0, 0.34, 0.08, 0.08, BRASS]], [FITS[3]!, FITS[4]!, FITS[0]!]),
  item("secondary", "tin-shield", "Tin shield", 3, 4, 2, [[0, 0.1, 0, 1.1, 0.9, 0.12, STEEL], [0, -0.45, 0, 0.7, 0.22, 0.12, STEEL], [0, -0.64, 0, 0.3, 0.16, 0.12, STEEL], [0, 0.05, 0.1, 0.32, 0.32, 0.12, BRASS], [0, 0.6, 0, 1.18, 0.12, 0.16, DARK]], [FITS[0]!, FITS[1]!, FITS[3]!, FITS[4]!]),
  item("secondary", "spark-wrench", "Spark wrench", 4, 8, 3, [[0, -0.2, 0, 0.2, 1.1, 0.14, RED], [0, 0.42, 0, 0.56, 0.22, 0.16, STEEL], [0.2, 0.64, 0, 0.16, 0.26, 0.16, STEEL], [-0.2, 0.64, 0, 0.16, 0.26, 0.16, STEEL]], [FITS[0]!, FITS[2]!, FITS[4]!]),
  item("gear", "flare-can", "Flare can", 6, 5, 6, [[0, 0, 0, 0.48, 0.8, 0.48, RED], [0, 0.48, 0, 0.22, 0.18, 0.22, STEEL], [0, 0, 0.25, 0.3, 0.24, 0.03, CHALK]]),
  item("gear", "rope-reel", "Rope reel", 1, 4, 9, [[-0.36, 0, 0, 0.14, 0.82, 0.82, WOOD], [0.36, 0, 0, 0.14, 0.82, 0.82, WOOD], [0, 0, 0, 0.6, 0.56, 0.56, BRASS]]),
  item("gear", "chalk-box", "Chalk box", 1, 8, 2, [[0, -0.1, 0, 0.9, 0.36, 0.6, BLUE], [-0.22, 0.2, 0, 0.14, 0.3, 0.14, CHALK], [0.05, 0.24, 0.06, 0.14, 0.38, 0.14, GLOW], [0.28, 0.16, -0.08, 0.14, 0.24, 0.14, RED]]),
  item("gear", "patch-kit", "Patch kit", 2, 6, 2, [[0, 0, 0, 0.9, 0.6, 0.34, GREEN], [0, 0, 0.19, 0.36, 0.1, 0.03, CHALK], [0, 0, 0.19, 0.1, 0.36, 0.03, CHALK], [0, 0.38, 0, 0.34, 0.1, 0.12, DARK]]),
  ...([
    ["quick-hands", "Quick hands", 2, 9, 2, BRASS],
    ["soft-soles", "Soft soles", 2, 7, 4, GREEN],
    ["deep-pockets", "Deep pockets", 4, 3, 6, WOOD],
    ["night-eyes", "Night eyes", 2, 4, 9, BLUE],
    ["steady-grip", "Steady grip", 8, 3, 3, STEEL],
    ["long-wind", "Long wind", 5, 7, 5, RED],
  ] as const).map(([id, name, p, s, r, colour], n) =>
    // A token: a plate with as many studs as its place in the list.
    item("perk", id, name, p, s, r, [
      [0, 0, 0, 0.8, 0.8, 0.16, colour],
      [0, 0, 0, 0.56, 0.98, 0.1, DARK],
      ...Array.from({ length: n + 1 }, (_, i): Box => [((i % 3) - 1) * 0.2, 0.12 - Math.floor(i / 3) * 0.24, 0.12, 0.12, 0.12, 0.08, CHALK]),
    ]),
  ),
];

export const DEMO: Omit<Catalogue, "items"> & { items: DemoItem[] } = {
  sockets: [
    { id: "primary", label: "Primary", kind: "primary" },
    { id: "secondary", label: "Secondary", kind: "secondary" },
    { id: "gear1", label: "Gear 1", kind: "gear" },
    { id: "gear2", label: "Gear 2", kind: "gear" },
    { id: "perk1", label: "Perk 1", kind: "perk" },
    { id: "perk2", label: "Perk 2", kind: "perk" },
    { id: "perk3", label: "Perk 3", kind: "perk" },
  ],
  items: ITEMS,
};
