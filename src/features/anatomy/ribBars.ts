/** The bars of cartilage in front: ribs 1 to 7 to the breastbone, and ribs 8, 9 and 10 each to the rib above. */
import * as THREE from "three";
import { tuckUnderSkin } from "./bodyOutline.ts";
import { edge, join, rod, type P3 } from "./boneSheets.ts";
import { getStructureById } from "./catalog.ts";

/** On the left: where each bar bends, and where it goes a little way into the edge of the breastbone. Ribs 1 to 7. */
const TO_BREASTBONE: readonly (readonly [P3, P3])[] = [
  [[0.0255, 1.398, 0.079], [0.0185, 1.3995, 0.0845]],
  [[0.0235, 1.3665, 0.0925], [0.015, 1.368, 0.097]],
  [[0.0225, 1.3385, 0.0965], [0.0145, 1.34, 0.098]],
  [[0.0235, 1.3105, 0.0985], [0.0145, 1.3145, 0.0965]],
  [[0.025, 1.283, 0.0995], [0.0145, 1.291, 0.095]],
  [[0.0275, 1.2565, 0.099], [0.0145, 1.274, 0.094]],
  [[0.0285, 1.234, 0.0975], [0.0115, 1.2605, 0.0925]],
];
/** Where the bars of ribs 8, 9 and 10 bend on their way up. */
const TO_RIB_ABOVE: readonly P3[] = [[0.0585, 1.202, 0.0875], [0.0795, 1.176, 0.0728], [0.0945, 1.1495, 0.0558]];

/** The front end of a left rib. */
function ribEnd(rib: number): P3 {
  const end = getStructureById(`bone-rib-${rib}-left`)?.points.at(-1);
  if (!end) throw new Error(`rib ${rib} has no front end`);
  return [end[0], end[1], end[2]];
}

const bar = (...line: P3[]): THREE.BufferGeometry => rod(edge(...line), 10, 8, () => [0.0026, 0.0046]);

/** The bars with this id in body coordinates, or null if it is not one of them. */
export function buildRibBars(id: string): THREE.BufferGeometry | null {
  const side = id.endsWith("-right") ? -1 : 1;
  const name = id.replace(/-(left|right)$/, "");
  const bars = name === "bone-costal-cartilage-true"
    ? TO_BREASTBONE.map(([bend, end], i) => bar(ribEnd(i + 1), bend, end))
    : name === "bone-costal-margin-false"
      ? TO_RIB_ABOVE.map((bend, i) => {
        const [x, y, z] = ribEnd(i + 7);
        return bar(ribEnd(i + 8), bend, [x - 0.0008, y + 0.0012, z]);
      })
      : null;
  return bars && tuckUnderSkin(join(bars, side), undefined, 0.002);
}
