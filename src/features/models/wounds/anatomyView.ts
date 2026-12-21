import { DataTexture, NearestFilter, SRGBColorSpace } from "three";

export interface AnatomyView {
  skinOpacity: number;
  showSkull: boolean;
  showBrain: boolean;
  showBones: boolean;
  showBlood: boolean;
}

export const anatomyPresets = {
  Normal: { skinOpacity: 1, showSkull: false, showBrain: false, showBones: false, showBlood: true },
  "Skull & Brain X-Ray": { skinOpacity: .12, showSkull: true, showBrain: true, showBones: false, showBlood: false },
  "Full Bones + Blood": { skinOpacity: 0, showSkull: true, showBrain: false, showBones: true, showBlood: true },
  "Headshot Anatomy": { skinOpacity: .2, showSkull: true, showBrain: true, showBones: false, showBlood: true },
} as const satisfies Record<string, AnatomyView>;

// Explicit projection keeps unknown layers out even for untyped callers.
export function anatomyView(input: Partial<AnatomyView> = {}): AnatomyView {
  const opacity = input.skinOpacity ?? 1;
  return {
    skinOpacity: Number.isNaN(opacity) ? 1 : Math.max(0, Math.min(1, opacity)),
    showSkull: input.showSkull === true,
    showBrain: input.showBrain === true,
    showBones: input.showBones === true,
    showBlood: input.showBlood ?? true,
  };
}

export interface AnatomyChunk {
  layer: "skin" | "skull" | "brain" | "bones" | "blood";
  kind: "solid" | "cavity" | "splatter" | "fragment";
  x: number;
  y: number;
  width: number;
  height: number;
}

// Front projection in a 40 x 64 grid. Chunks are in paint order.
export function anatomyFrame(input: AnatomyView, headshot: boolean) {
  const view = anatomyView(input);
  const chunks: AnatomyChunk[] = [];
  function box(layer: AnatomyChunk["layer"], x: number, y: number, width: number, height: number,
    kind: AnatomyChunk["kind"] = "solid") {
    chunks.push({ layer, kind, x, y, width, height });
  }
  if (view.showBones) {
    box("bones", 19, 18, 2, 23);
    box("bones", 11, 23, 18, 2);
    box("bones", 14, 39, 12, 3);
    for (const x of [10, 28]) {
      box("bones", x, 24, 2, 19);
      box("bones", x - 1, 42, 4, 3);
      const leg = x === 10 ? 15 : 23;
      box("bones", leg, 41, 2, 20);
      box("bones", leg - 1, 50, 4, 2);
      box("bones", leg - 1, 60, 4, 2);
    }
    for (let i = 0; i < 4; i++) {
      const inset = Math.floor(i / 2);
      box("bones", 13 + inset, 26 + i * 3, 14 - inset * 2, 1);
      for (const x of [13 + inset, 26 - inset]) box("bones", x, 27 + i * 3, 1, 1);
    }
  }
  if (view.showSkull) {
    box("skull", 13, 5, 14, 8);
    box("skull", 15, 4, 10, 1);
    for (const x of [13, 19, 25]) box("skull", x, 13, 2, 3);
    box("skull", 14, 16, 12, 2);
    box("skull", 16, 18, 8, 2);
    for (let x = 16; x < 24; x += 2) box("skull", x, 20, 1, 1);
  }
  if (view.showBrain) {
    for (const x of [14, 20]) {
      box("brain", x + 1, 5, 4, 2);
      box("brain", x, 7, 5, 4);
      box("brain", x + 1, 11, 4, 1);
    }
  }
  if (view.skinOpacity > 0) {
    box("skin", 12, 3, 16, 15);
    box("skin", 15, 18, 10, 4);
    box("skin", 12, 22, 16, 21);
    for (const x of [8, 28]) box("skin", x, 23, 4, 23);
    for (const x of [13, 21]) box("skin", x, 43, 6, 20);
  }
  const exposed = headshot && view.skinOpacity < 1;
  if (headshot && view.showBlood) {
    box("blood", 23, 7, 5, 4, "cavity");
    box("blood", 26, 10, 1, 6, "splatter");
    for (let i = 0; i < 9; i++) box("blood", 28 + i, 2 + (i * 7) % 11, 1 + i % 2, 1, "splatter");
  }
  if (exposed && view.showSkull) box("skull", 29, 6, 2, 2, "fragment");
  if (exposed && view.showBrain) {
    box("brain", 24, 8, 2, 2, "fragment");
    box("brain", 32, 3, 3, 2, "fragment");
  }
  return { view, chunks, skullExposed: exposed && view.showSkull, brainExposed: exposed && view.showBrain };
}

const ivory = [0x998670, 0xdac9ac, 0xffefd2];
const palette = {
  skin: [0x795344, 0xa57860, 0xc59777],
  skull: ivory, bones: ivory,
  brain: [0x902f49, 0xe16d80, 0xffabb0],
  blood: [0x480c19, 0x941628, 0xe73138],
};

export function anatomyPixels(chunk: AnatomyChunk) {
  const { width, height, layer, kind } = chunk;
  return Array.from({ length: width * height }, (_, i) => {
    const x = i % width, y = Math.floor(i / width);
    const grain = ((x + chunk.x) * 17 + (y + chunk.y) * 31 + x * y) % 13;
    const fold = layer === "brain" && (x + Math.floor(y / 2)) % 4 === 1;
    const hollow = kind === "cavity" && x > 0 && y > 0 && x < width - 1 && y < height - 1;
    return palette[layer][fold || hollow || grain < 2 ? 0 : grain > 9 ? 2 : 1]!;
  });
}

/** Owned by the caller. Apply skin opacity on the material and dispose on removal. */
export function anatomyTexture(chunk: AnatomyChunk) {
  const data = new Uint8Array(chunk.width * chunk.height * 4);
  anatomyPixels(chunk).forEach((rgb, i) => data.set([rgb >> 16, rgb >> 8 & 255, rgb & 255, 255], i * 4));
  const texture = new DataTexture(data, chunk.width, chunk.height);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}
