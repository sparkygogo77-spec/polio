/**
 * 🌊 SIMVIEW3 (J, 2 Dec 03:25, spiders in the sandbox: "what happened to my spider recolor?"): every spider in the
 * sandbox wears J's 1 Dec recolour of spider_look_r3_1 (handovers/open/j-ask-1dec-mobs.md "J's spider recolour"),
 * whatever take it is. The takes share the spider's material names ("spider dark", "spider red" …); the leg-variant
 * takes add their own ("spider orb_weaver:band" …), which take J's leg colours (black spines, red knee) too.
 * Import-free: it works on anything with a material name and a colour.
 */

export const J_SPIDER: Record<string, string> = {
  "spider dark": "#545a5f", "spider body.001": "#7b848a", "spider eyeiris": "#030303", "spider fang.001": "#9b2228", "spider red": "#610505",
  "spider hair.001": "#65332f", "spider knee": "#b21f1f", "spider red2": "#ff3d33", "spider pale": "#000000", "spider eyegloss": "#bb1111",
};
/** Materials J's recolour did not name, as his look reads them: tan tips and the variant legs' bands go black and red. */
const LIKE: [RegExp, string][] = [
  [/^spider tip/i, "#000000"], [/^spider body$/i, "#7b848a"], [/^spider flesh/i, "#610505"],
  [/^spider [a-z_]+:band/i, "#b21f1f"], [/^spider [a-z_]+:(base|dark)/i, "#545a5f"], [/^spider [a-z_]+:(joint|spine)/i, "#000000"], [/^spider [a-z_]+:hair/i, "#65332f"],
];

/** J's colour for a material name, or null (not a spider part he coloured). */
export function jSpiderColour(material: string): string | null {
  const n = material.trim();
  if (J_SPIDER[n]) return J_SPIDER[n]!;
  for (const [re, hex] of LIKE) if (re.test(n)) return hex;
  return null;
}

type Mat = { name: string; color?: { set: (hex: string) => unknown }; needsUpdate?: boolean };
type Node = { material?: Mat | Mat[]; userData?: Record<string, unknown>; children?: Node[]; traverse: (f: (o: Node) => void) => void };
/** 🕷 SPIDERACT (from 🪶 SLIMMODELS): a file that carries its own colours (scene extras `jColours`, e.g. J's 2 Dec albino
 *  `spider_orb.glb` and its `spider_orb_red.glb`) keeps them; GLTFLoader puts scene extras on the scene's userData. */
export const ownColours = (root: Node): boolean => !!root.userData?.jColours || !!root.children?.some((c) => !!c.userData?.jColours);
/** Puts J's spider colours on a model (a spider's materials only); hands back how many materials changed. */
export function wearJSpider(root: Node): number {
  if (ownColours(root)) return 0;
  const seen = new Set<Mat>();
  let n = 0;
  root.traverse((o) => {
    for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) {
      if (seen.has(m) || !m.color) continue;
      seen.add(m);
      const hex = jSpiderColour(m.name);
      if (hex) { m.color.set(hex); m.needsUpdate = true; n++; }
    }
  });
  return n;
}
