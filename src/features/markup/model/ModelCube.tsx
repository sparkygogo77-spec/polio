/**
 * ✏️ MARKBOX (J, 28 Nov 2026, to the blue coordinator: "it needs the icon where the number is instead to represent the
 * dfact its a blender model so make it a cube with 3 different shades of red at a different angle than the one that
 * opens the figures in"): a mark on a model wears this cube where a board mark has its number. Three reds, light on
 * top, dark underneath. The figures' cube (`SolidCube`) stands on a corner, seen from above; this one is turned:
 *
 *   · `front`: a face square to you, the top and right side going back (the pick);
 *   · `below`: seen from underneath, the bottom face showing;
 *   · `tilt`: turned about 25°, one side wide, the other narrow.
 */
import * as React from "react";

export const CUBE_REDS = { light: "#ff7a7a", mid: "#e3202e", dark: "#7d0a14" } as const;
export type CubeTurn = "front" | "below" | "tilt";
export const CUBE_TURN: CubeTurn = "front";

const FACES: Record<CubeTurn, { light: string; mid: string; dark: string }> = {
  /* A square face to the front (mid), the top going back (light), the right side going back (dark). */
  front: { mid: "2,7 13,7 13,18 2,18", light: "2,7 7,2 18,2 13,7", dark: "13,7 18,2 18,13 13,18" },
  /* From underneath: two sides (light left, mid right) above, the bottom (dark) below them. */
  below: { light: "1.5,14.5 10,10 10,1 1.5,5.5", mid: "18.5,14.5 10,10 10,1 18.5,5.5", dark: "10,19 18.5,14.5 10,10 1.5,14.5" },
  /* Turned about 25°: the left face wide (mid), the right face narrow (dark), the top (light). */
  tilt: { light: "2,6 12,3.5 18,5.5 8,8.5", mid: "2,6 8,8.5 8,18.5 2,15.5", dark: "8,8.5 18,5.5 18,15 8,18.5" },
};

export function ModelCube({ size = 16, turn = CUBE_TURN, title }: { size?: number; turn?: CubeTurn; title?: string }) {
  const f = FACES[turn];
  return (
    <svg data-model-cube={turn} width={size} height={size} viewBox="0 0 20 20" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}
      style={{ display: "block", flex: "none", filter: "drop-shadow(0 1px 1px rgba(0,0,0,.7))" }}>
      <g stroke="#1a0306" strokeWidth={0.8} strokeLinejoin="round">
        <polygon data-face="light" points={f.light} fill={CUBE_REDS.light} />
        <polygon data-face="mid" points={f.mid} fill={CUBE_REDS.mid} />
        <polygon data-face="dark" points={f.dark} fill={CUBE_REDS.dark} />
      </g>
    </svg>
  );
}
