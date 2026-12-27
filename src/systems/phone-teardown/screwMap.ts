/**
 * Screw map, teardown order and battery-release data for the phone teardown. Pure data and maths:
 * no Three.js or DOM, so Node tests run it directly.
 *
 * Where the numbers come from:
 *  - Galaxy S24+: iFixit guides 175392 (battery) and 175347 (screen and battery assembly).
 *  - iPhone 17: iFixit guide 196398 and Apple's own battery / back glass pages (123044, 123038).
 * Anything those guides do not give is marked `verified: false`, and an unpublished length is `null`,
 * never a made-up number: a guessed length on a screw map is how boards get drilled.
 * Hole positions are schematic: right part and right area, not a drilling template.
 */
import type { PhoneId } from "./specs";

export type ScrewDriver = "Phillips #00" | "Pentalobe P2" | "Tri-point Y000" | "Mixed / standoff";

export interface ScrewGroup {
  id: string;
  label: string;
  driver: ScrewDriver;
  /** Thread + head length in mm; null when no guide publishes it. */
  lengthMm: number | null;
  /** True when count, driver and length come from a published repair guide. */
  verified: boolean;
  /** Layer the screws hold down (an id from specs.ts). */
  layerId: string;
  /** Way the screw comes out: through the back, or out of the bottom edge. */
  axis: "rear" | "bottom";
  color: string;
  /** What sits under the hole, used in the wrong-screw warning. */
  underHole: string;
  /** Hole centres in mm from phone centre, seen from the front (x right, y up). */
  holesMm: [number, number][];
}

export interface TeardownStep {
  id: string;
  title: string;
  detail: string;
  screwGroupId?: string;
  /** Layers that leave the phone once this step is done. */
  removesLayerIds: string[];
  releasesBattery?: boolean;
  caution?: string;
}

export interface BatteryRelease {
  method: "pull-tab" | "electrical";
  layerId: string;
  title: string;
  phases: [string, string, string];
  warning: string;
}

export interface ScrewMap {
  groups: ScrewGroup[];
  steps: TeardownStep[];
  battery: BatteryRelease;
  source: string;
}

export const SCREW_MAPS: Record<PhoneId, ScrewMap> = {
  "galaxy-s24-plus": {
    source: "iFixit guides 175392 and 175347",
    groups: [
      {
        id: "s24-coil", label: "Wireless charging coil", driver: "Phillips #00", lengthMm: 3.5, verified: true,
        layerId: "s24-wireless", axis: "rear", color: "#eab308", underHole: "the main board and its flex cables",
        holesMm: [[-29, 24], [-15, 24], [0, 24], [14, 24], [25, 24], [25, 10]],
      },
      {
        id: "s24-speaker", label: "Loudspeaker", driver: "Phillips #00", lengthMm: 3.5, verified: true,
        layerId: "s24-subboard", axis: "rear", color: "#34d399", underHole: "the USB-C daughterboard",
        holesMm: [[-28, -55], [-14, -55], [0, -55], [14, -55], [28, -55], [-28, -67], [28, -67]],
      },
      {
        id: "s24-earpiece", label: "Earpiece speaker", driver: "Phillips #00", lengthMm: 3.5, verified: true,
        layerId: "s24-logic", axis: "rear", color: "#60a5fa", underHole: "the top of the main board",
        holesMm: [[-31, 62], [-18, 62], [-5, 62], [8, 62], [8, 52]],
      },
      {
        id: "s24-board", label: "Motherboard", driver: "Phillips #00", lengthMm: 3.5, verified: true,
        layerId: "s24-logic", axis: "rear", color: "#f472b6", underHole: "the vapor chamber and the back of the display",
        holesMm: [[-31, 21], [8, 21]],
      },
      {
        id: "s24-daughter", label: "USB-C daughterboard", driver: "Phillips #00", lengthMm: 3.5, verified: true,
        layerId: "s24-subboard", axis: "rear", color: "#a78bfa", underHole: "the frame and the back of the display",
        holesMm: [[-10, -61], [10, -61], [18, -70]],
      },
      {
        id: "s24-antenna", label: "Bottom antenna", driver: "Phillips #00", lengthMm: 2.5, verified: true,
        layerId: "s24-subboard", axis: "rear", color: "#f87171", underHole: "the antenna contacts and the back of the display",
        holesMm: [[-22, -73], [24, -73]],
      },
    ],
    steps: [
      {
        id: "s24-open", title: "Warm and lift the back glass",
        detail: "Warm each edge for about two minutes, then slice the adhesive with a thin pick. No cables are attached to the glass.",
        removesLayerIds: ["s24-backglass"],
      },
      {
        id: "s24-step-coil", title: "Charging coil: 6 screws",
        detail: "Six 3.5 mm Phillips screws, then unplug and lift the coil.",
        screwGroupId: "s24-coil", removesLayerIds: ["s24-wireless"],
      },
      {
        id: "s24-step-speaker", title: "Loudspeaker: 7 screws",
        detail: "Seven 3.5 mm Phillips screws along the bottom.",
        screwGroupId: "s24-speaker", removesLayerIds: [],
      },
      {
        id: "s24-unplug", title: "Unplug the battery",
        detail: "Lift the battery connector straight up with a plastic spudger.",
        removesLayerIds: [],
        caution: "Do this before touching any other connector, so nothing shorts while live.",
      },
      {
        id: "s24-battery-out", title: "Pull the battery out by its blue tab",
        detail: "Peel the blue tab back, then lift it straight up until the cell lets go.",
        removesLayerIds: [], releasesBattery: true,
        caution: "Stuck? One or two drops of 90%+ isopropyl alcohol. Never lever the cell with metal.",
      },
      {
        id: "s24-step-earpiece", title: "Earpiece speaker: 5 screws",
        detail: "Five 3.5 mm Phillips screws at the top.",
        screwGroupId: "s24-earpiece", removesLayerIds: [],
      },
      {
        id: "s24-step-board", title: "Motherboard: 2 screws",
        detail: "Unplug every cable first, then two 3.5 mm Phillips screws.",
        screwGroupId: "s24-board", removesLayerIds: ["s24-logic"],
      },
      {
        id: "s24-step-daughter", title: "USB-C daughterboard: 3 screws",
        detail: "SIM tray out first, then three 3.5 mm Phillips screws.",
        screwGroupId: "s24-daughter", removesLayerIds: [],
      },
      {
        id: "s24-step-antenna", title: "Bottom antenna: 2 short screws",
        detail: "Two 2.5 mm Phillips screws. These are the only short ones in the phone.",
        screwGroupId: "s24-antenna", removesLayerIds: ["s24-subboard"],
        caution: "Keep these two apart. A 3.5 mm screw also threads into these holes and goes 1 mm too deep.",
      },
    ],
    battery: {
      method: "pull-tab", layerId: "s24-battery", title: "Blue pull tab",
      phases: ["Peel the blue tab up", "Adhesive lets go", "Cell lifts out"],
      warning: "Unplug the battery first. Pull slowly and straight up, and never bend or pierce the cell.",
    },
  },
  "iphone-17": {
    source: "iFixit guide 196398 and Apple support pages 123044 and 123038",
    groups: [
      {
        id: "ip17-p2", label: "Bottom edge", driver: "Pentalobe P2", lengthMm: 7.7, verified: true,
        layerId: "ip17-chassis", axis: "bottom", color: "#93c5fd", underHole: "the USB-C port and bottom speaker",
        holesMm: [[-7.5, -74.8], [7.5, -74.8]],
      },
      {
        id: "ip17-connector", label: "Middle connector cover", driver: "Tri-point Y000", lengthMm: 1, verified: true,
        layerId: "ip17-logic", axis: "rear", color: "#facc15", underHole: "the logic board traces and the battery connector",
        holesMm: [[-27, 14], [-9, 14]],
      },
      {
        id: "ip17-display-cowl", label: "Display connector cowling", driver: "Tri-point Y000", lengthMm: null, verified: false,
        layerId: "ip17-logic", axis: "rear", color: "#818cf8", underHole: "the display connector and logic board traces",
        holesMm: [[-27, 26], [-9, 26]],
      },
      {
        id: "ip17-lower", label: "Taptic Engine, speaker and port", driver: "Mixed / standoff", lengthMm: null, verified: false,
        layerId: "ip17-taptic", axis: "rear", color: "#34d399", underHole: "the USB-C flex cable",
        holesMm: [[-27, -53], [0, -53], [27, -53], [-27, -68], [12, -68], [27, -68]],
      },
      {
        id: "ip17-board", label: "Logic board", driver: "Mixed / standoff", lengthMm: null, verified: false,
        layerId: "ip17-logic", axis: "rear", color: "#f472b6", underHole: "the lower half of the board sandwich",
        holesMm: [[-28, 59], [-7, 59], [-28, 38], [-7, 38]],
      },
    ],
    steps: [
      {
        id: "ip17-step-p2", title: "Bottom edge: 2 pentalobe screws",
        detail: "One 7.7 mm P2 screw on each side of the USB-C port. They come out of the bottom edge.",
        screwGroupId: "ip17-p2", removesLayerIds: [],
      },
      {
        id: "ip17-open", title: "Open the back glass, do not pull it off",
        detail: "Cut the adhesive no deeper than 3 mm. With the back facing you, swing the glass open to the right.",
        removesLayerIds: ["ip17-backglass"],
        caution: "A cable still joins the glass to the phone, next to the volume down button.",
      },
      {
        id: "ip17-step-connector", title: "Middle connector cover: 2 tri-point screws",
        detail: "Two 1 mm Y000 screws. Unplug the battery first, then the back glass cable.",
        screwGroupId: "ip17-connector", removesLayerIds: ["ip17-magsafe"],
        caution: "These are the shortest screws here. Nothing longer may go back in these holes.",
      },
      {
        id: "ip17-battery-out", title: "Release the battery with 9 volts",
        detail: "Red lead to the silver battery tab, black lead to the speaker's lower-right grounding screw. Hold for 90 seconds.",
        removesLayerIds: [], releasesBattery: true,
        caution: "If a clip slips off, start the 90 seconds again.",
      },
      {
        id: "ip17-step-display", title: "Display connector cowling",
        detail: "Only needed for a screen swap. The screw count shown is an estimate.",
        screwGroupId: "ip17-display-cowl", removesLayerIds: [],
      },
      {
        id: "ip17-step-lower", title: "Taptic Engine, speaker and USB-C",
        detail: "Mixed screw types. The screw count shown is an estimate.",
        screwGroupId: "ip17-lower", removesLayerIds: ["ip17-taptic"],
        caution: "Lengths are not published. Measure each screw and give it its own spot.",
      },
      {
        id: "ip17-step-board", title: "Logic board",
        detail: "Standoffs need their own bit. The screw count shown is an estimate.",
        screwGroupId: "ip17-board", removesLayerIds: ["ip17-logic"],
        caution: "Lengths are not published. Measure each screw and give it its own spot.",
      },
    ],
    battery: {
      method: "electrical", layerId: "ip17-battery", title: "9 V electrical release",
      phases: ["Clip on: red to tab, black to ground", "Hold 9 V for 90 seconds", "Cell lifts out"],
      warning: "The iPhone 17 has no pull tab. Unplug the battery first and never pry the cell.",
    },
  },
};

export function findScrewGroup(phoneId: PhoneId, groupId: string | undefined): ScrewGroup | undefined {
  return SCREW_MAPS[phoneId].groups.find((g) => g.id === groupId);
}

export function screwLengthLabel(group: ScrewGroup): string {
  return group.lengthMm === null ? "length not published" : `${group.lengthMm} mm`;
}

export function totalScrews(phoneId: PhoneId, onlyVerified = false): number {
  return SCREW_MAPS[phoneId].groups
    .filter((g) => !onlyVerified || g.verified)
    .reduce((n, g) => n + g.holesMm.length, 0);
}

export type ScrewFitStatus = "ok" | "too-long" | "too-short" | "wrong-type" | "unknown";
export interface ScrewFit {
  status: ScrewFitStatus;
  /** Screw length minus hole length; null when either is unpublished. */
  overMm: number | null;
  message: string;
}

/** What happens if a screw from one group goes back into another group's hole. */
export function checkScrewFit(screw: ScrewGroup, hole: ScrewGroup): ScrewFit {
  if (screw.id === hole.id) return { status: "ok", overMm: 0, message: `Right screw, right hole (${screwLengthLabel(hole)}).` };
  if (screw.lengthMm === null || hole.lengthMm === null) {
    return {
      status: "unknown",
      overMm: null,
      message: "One of these lengths is not published. Do not swap them: measure each screw and return it to its own hole.",
    };
  }
  const overMm = Number((screw.lengthMm - hole.lengthMm).toFixed(2));
  // Length first: a long screw is the one that breaks things, whatever its head looks like.
  if (overMm > 0.05) {
    return {
      status: "too-long",
      overMm,
      message: `Board damage risk: ${overMm} mm too long. It would bottom out and press into ${hole.underHole}. Stop if a screw resists.`,
    };
  }
  if (screw.driver !== hole.driver) {
    return { status: "wrong-type", overMm, message: `Wrong screw type: this hole takes ${hole.driver}, not ${screw.driver}.` };
  }
  if (overMm < -0.05) {
    return { status: "too-short", overMm, message: `${Math.abs(overMm)} mm too short. It barely grips and can strip the thread or work loose.` };
  }
  return { status: "ok", overMm, message: `Same type and length (${hole.lengthMm} mm), so these two are interchangeable.` };
}

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

/** One screw's animation: unscrew and lift first, then travel to its place on the mat. */
export function screwPose(progress: number): { lift: number; travel: number; spinRad: number } {
  const p = clamp01(progress);
  return { lift: smooth(p / 0.45), travel: smooth((p - 0.45) / 0.55), spinRad: smooth(p / 0.45) * Math.PI * 6 };
}

/** Battery release animation: the tab or clips, then the adhesive bond (1 = stuck), then the lift. */
export function batteryReleasePose(progress: number): { tab: number; bond: number; lift: number; phase: 0 | 1 | 2 } {
  const p = clamp01(progress);
  return {
    tab: smooth(p / 0.3),
    bond: 1 - smooth((p - 0.3) / 0.4),
    lift: smooth((p - 0.7) / 0.3),
    phase: p < 0.3 ? 0 : p < 0.7 ? 1 : 2,
  };
}
