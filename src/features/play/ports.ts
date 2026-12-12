/**
 * 🧺 BUILDERBITS (from 🏮 PORTFIT, 7 Dec 2026): each lantern's anchor, its `port`, where the ring docks. The Builder's
 * charge path (fplab/clips/lantern-charge.json) was tuned on the Dark Lantern; a lantern whose port sits elsewhere moves
 * the ring fist by the difference, so the ring meets that lantern's own port. A new lantern needs only its row here, or
 * a node named `port` in its .glb (every PORTFIT glb has one). Import-free, so Node tests run it.
 *
 * Rows: LanternLive/portfit/lantern_ports.json (= LanternFirstPerson.Look.port), Blockbench px, x right, y up from the
 * bottom, front = -z; `top` the handle top (the model's height in px).
 */
export type V3 = [number, number, number];
export type PortRow = { look: string; port: V3; top: number };

export const PORTS: Record<string, PortRow> = {
  power_lantern: { look: "KEYCHAIN", port: [0, 8, -5.55], top: 20 },
  dark_lantern: { look: "DARK", port: [0, 11, -5], top: 28.5 },
  classic_lantern: { look: "CLASSIC", port: [0, 9.5, -7.05], top: 22 },
  red_lantern: { look: "RED", port: [0, 11, -7.05], top: 27.3 },
  /* PORTFIT: the game's -13.5 is the stone cover's front; the lit port is at -11.5 once the cover is gone. */
  red_battery: { look: "RED_BATTERY", port: [0, 24, -11.5], top: 51.5 },
  /* PORTFIT: the game's -7.0 is inside the domed emblem; -8.5 sits the ring on the dome. */
  blue_lantern: { look: "BLUE", port: [0, 11.4, -8.5], top: 26.5 },
  yellow_lantern: { look: "YELLOW", port: [0, 8, -4.65], top: 24.5 },
  violet_lantern: { look: "VIOLET", port: [0, 11.9, -5.15], top: 20 },
  orange_lantern: { look: "ORANGE", port: [0, 8.5, -5.4], top: 16.2 },
  stone_lantern: { look: "STONE", port: [0, 7, -4.52], top: 22 },
  torus_lantern: { look: "TORUS", port: [0, 10, -4.75], top: 24 },
  nebula_lantern: { look: "NEBULA", port: [0, 11.5, -5.05], top: 21 },
  compact_lantern: { look: "COMPACT", port: [0, 7, -4.25], top: 18 },
};

/** The table row of a model id or .glb url: `dark_lantern_g3`, `/models/portfit_keychain.glb` … (longest name wins). */
export function portRow(idOrUrl: string): PortRow | null {
  const id = idOrUrl.split("/").pop()!.replace(/\.glb$/i, "").toLowerCase();
  if (/^portfit_/.test(id)) {
    const look = Object.values(PORTS).filter((r) => id.includes(r.look.toLowerCase())).sort((a, b) => b.look.length - a.look.length)[0];
    if (look) return look;
  }
  const hit = Object.keys(PORTS).filter((k) => id.startsWith(k)).sort((a, b) => b.length - a.length)[0];
  return hit ? PORTS[hit]! : null;
}

/**
 * 🔨 ANVILFORGE (J, 12 Dec 2026: "lantern is backwards its real in game orientation last time i checked"): how far to turn
 * a lantern's file so its port looks at you (+z), as the game does ("Lens toward the camera", LanternFirstPerson.java: the
 * 180° before the lantern is drawn). The files are drawn front = -z; the ones here were made the other way round. A
 * file with its own `port` node says it itself (`portZ`).
 */
const FACES_YOU = /^dark_lantern_l1$/i;
export function faceTurn(idOrUrl: string, portZ?: number | null): number {
  if (portZ !== undefined && portZ !== null && Math.abs(portZ) > 1e-4) return portZ < 0 ? Math.PI : 0;
  const id = decodeURIComponent(idOrUrl.split(/[?&]path=/).pop()!.split("&")[0]!).split("/").pop()!.replace(/\.glb$/i, "");
  return FACES_YOU.test(id) ? 0 : Math.PI;
}

/** A row's port in the hand's item space: metres, the model scaled to `height` tall, bottom at 0, centred. */
export function portLocal(row: PortRow, height: number): V3 {
  const k = height / row.top;
  return [row.port[0] * k, row.port[1] * k, row.port[2] * k];
}

/**
 * How far this lantern's port sits from the Dark Lantern's, in item space (metres): what the ring fist moves by.
 * `glbPort`, the model's own `port` node in item space, wins over the table. Unknown lanterns: no move.
 */
export function portShift(idOrUrl: string, height: number, glbPort?: V3 | null): V3 {
  const row = portRow(idOrUrl);
  const at = glbPort ?? (row ? portLocal(row, height) : null);
  if (!at) return [0, 0, 0];
  const dark = portLocal(PORTS.dark_lantern!, height);
  return [at[0] - dark[0], at[1] - dark[1], at[2] - dark[2]];
}
