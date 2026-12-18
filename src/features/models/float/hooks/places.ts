/** 🧩 STAGESPLIT: window.__floatModels hooks for the place and the engine: loaded places, world size, shaders, floor, background, sun, pixels, GPU memory, warm-up, stills. Moved out of FloatModels.tsx unchanged. */
import { type StageBg, setStageBg, useFloatModels } from "../store";
import type { HookCtx } from "../FloatModels";
import { labOf } from "../../light/lab";
import { setDay } from "../../engine/day";
import { setLab } from "../../light/store";
import { galleryOf, gallerySpots, setShow, useShow } from "../../light/gallery";

export function placesHooks(c: HookCtx) {
  const { live } = c;
  return {
    /* 💎 LIGHTLAB (tests/lightlab.mjs) */
    light: (id: string) => { const st = live.get(id)?.stage; return st ? labOf(st)?.state() ?? null : null; },
    lightSpots: (id: string) => { const st = live.get(id)?.stage; return st ? galleryOf(st)?.spots() ?? [] : []; },
    gallerySpots: (id: string) => { const st = live.get(id)?.stage; return st ? gallerySpots(st) : []; },
    lightHour: (hour: number) => setDay({ hour }),
    lightSet: (p: { lab?: Parameters<typeof setLab>[0]; show?: Parameters<typeof setShow>[0]; look?: string; take?: number }) => { if (p.lab) setLab(p.lab); if (p.show) setShow(p.show); const st = p.look ? live.get(p.look)?.stage : null; if (st) galleryOf(st)?.look(p.take); return useShow.getState(); },
    shaders: (id: string) => live.get(id)?.stage.shadersNow() ?? null,
    gen: (id: string) => live.get(id)?.stage.genState() ?? null,
    /** The canvas's alpha at a fraction of its box (0 = clear). */
    alphaAt: (id: string, fx: number, fy: number) => {
      const c = live.get(id)?.stage.renderer.domElement;
      if (!c) return null;
      live.get(id)!.stage.draw();
      const o = document.createElement("canvas");
      o.width = c.width; o.height = c.height;
      const g = o.getContext("2d")!;
      g.drawImage(c, 0, 0);
      return g.getImageData(Math.min(c.width - 1, Math.floor(fx * c.width)), Math.min(c.height - 1, Math.floor(fy * c.height)), 1, 1).data[3];
    },
    /* ⚙ ENGINE (tests/engine.mjs): what a view did (frames, shadow maps, in frame), the sun, and a pixel of the model. */
    engine: (id: string) => live.get(id)?.stage.engineStats() ?? null,
    /* ⚡ GROUNDWORK: a view moving on purpose does not hold still while nobody is there */
    moveOnPurpose: (id: string, on: boolean) => live.get(id)?.stage.moveOnPurpose(on),
    lookAtSun: (id: string) => live.get(id)?.stage.lookAtSun(),
    pixelAt: (id: string, p: [number, number, number]) => live.get(id)?.stage.pixelAt(p) ?? null,
    /** 🐢 STUTTER: what the model's renderer holds on the GPU now (tests/stutter.mjs). */
    memory: (id: string) => { const r = live.get(id)?.stage.renderer; return r ? { geometries: r.info.memory.geometries, textures: r.info.memory.textures, programs: r.info.programs?.length ?? 0 } : null; },
    /* 🔮 FABLEVIEW: programs compiled ahead of the frame (how many times, and whether one is under way), and frames drawn. */
    warmState: (id: string) => live.get(id)?.stage.warmState() ?? null,
    /* 🌳 BIOMES: the loaded place (its blocks, ground and mobs at a spot), or null in the generated world. */
    place: (id: string, x = 0, z = 0) => live.get(id)?.stage?.placeState(x, z) ?? null,
    /* 🕸 SPIDERBIOME (tests/spiderbiome-page.mjs): dress the spiders for a place ({ id, biome }; null = the generated world), with an optional table; or read the pick. */
    spiderBiome: (id: string, place?: { id?: string; biome?: string } | null, table?: Record<string, unknown>) => {
      const st = live.get(id)?.stage;
      if (!st) return null;
      if (place !== undefined) st.dressSpiders(place, table as never);
      const p = st.spiderPick;
      return p ? { slot: p.slot, from: p.from, look: p.look.id, name: p.look.name } : null;
    },
    worldSize: (id: string, r?: number) => { const st = live.get(id)?.stage; if (st && typeof r === "number") st.setWorldSize(r); return st?.worldSize() ?? null; },
    bg: (b?: StageBg) => { if (b) setStageBg(b); return useFloatModels.getState().bg; },
    /* 🕷 SPIDERACT (tests/spideract-page.mjs): what is behind and over the world now: the scene's own background colour (null = clear, so J's picked background shows) and its fog. */
    air: (id: string) => { const sc = live.get(id)?.stage.scene as unknown as { background: { getHexString?: () => string } | null; fog: object | null } | undefined; return sc ? { background: sc.background?.getHexString ? `#${sc.background.getHexString()}` : null, fog: !!sc.fog } : null; },
    floor: (id: string) => live.get(id)?.stage.floorState() ?? null,
    /** The canvas as it is now (a PNG data URL), drawn fresh. */
    still: (id: string) => { const st = live.get(id)?.stage; if (!st) return null; st.draw(); return st.renderer.domElement.toDataURL("image/png"); },
  };
}
