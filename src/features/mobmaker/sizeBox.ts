/**
 * 🏠 HOMEHUB3 (J, 10 Dec 06:27: "give me an option to create a 3d hollow selection box to size new models so the
 * animations are made for that size on the first go"): the sizing box on its road to Blender. The Builder's box
 * (hub/stage/MovesScreen) rides along with a new mob's Start; the Helper writes it beside the brief as
 * `size-box.json` and `size_box.py`, and the brief tells the modelling chat to run that script in Blender first:
 * it stands the same hollow box in the scene and says whether the model fits it.
 *
 * Import-free, so the Builder, the Helper and Node tests all read the same rules.
 */
export interface SizeBox { /** Blocks (1 block = 1 m): across its front. */ w: number; /** Floor to top. */ h: number; /** Nose to tail. */ d: number; /** The model it was judged beside. */ like?: string }

const side = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0.25, Math.min(64, Math.round(v * 4) / 4)) : null);
/** The box as sent, or null when it is not one (sides in quarter blocks, 0.25 to 64). */
export function checkSize(x: unknown): SizeBox | null {
  const b = (x ?? {}) as Record<string, unknown>;
  const w = side(b.w), h = side(b.h), d = side(b.d);
  if (w === null || h === null || d === null) return null;
  const like = typeof b.like === "string" ? b.like.replace(/[\r\n`"\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40) : "";
  return { w, h, d, ...(like ? { like } : {}) };
}
const n = (v: number) => String(Math.round(v * 100) / 100);
/** "2 wide × 2 tall × 4 long blocks". */
export const sizeWords = (s: SizeBox) => `${n(s.w)} wide × ${n(s.h)} tall × ${n(s.d)} long blocks`;

/** The brief's lines about the size. `dir` = the mob's folder under handovers/ ("open/glowmoth"). */
export function sizeLines(s: SizeBox, dir: string): string[] {
  return [
    "## Size (J's sizing box)",
    `- J sized this mob in the Builder before anything was made: **${sizeWords(s)}**${s.like ? `, judged beside ${s.like}` : ""}. 1 block = 1 m.`,
    `- In Blender that is X ${n(s.w)} m (width) × Y ${n(s.d)} m (length, nose toward −Y) × Z ${n(s.h)} m (height), feet on Z = 0, centred on the origin.`,
    `- Before you model, run \`handovers/${dir}/size_box.py\` in your Blender scene (through the bridge, or \`blender -b <file> --python\` it): it stands the hollow box \`SIZE_BOX\` there. Build the model and make every animation at that size from the first take; never scale a finished rig to fit.`,
    `- Before each hand-over run it again: it prints \`SIZE_BOX fit\` with the model's own width, height and length against the box. Hand over only when it says \`fits: True\` (the rest pose fills the box within a tenth and nothing pokes out); keep \`SIZE_BOX\` out of the export. The numbers are also in \`handovers/${dir}/size-box.json\`.`,
  ];
}

/** `size-box.json`: the same numbers for any tool. */
export function sizeBoxJson(s: SizeBox, mob: string, at = new Date()): string {
  return JSON.stringify({ mob, blocks: { wide: s.w, tall: s.h, long: s.d }, blender: { x: s.w, y: s.d, z: s.h, front: "-Y", floor: 0, unit: "m" }, ...(s.like ? { like: s.like } : {}), from: "the Builder's sizing box", at: at.toISOString() }, null, 2) + "\n";
}

/**
 * `size_box.py`, run inside Blender (2.9 to 5.x): makes the hollow box (an empty drawn as a cube: edges only, never
 * rendered, not selectable) and prints how the scene's meshes sit against it.
 */
export function sizeBoxScript(s: SizeBox, mob: string): string {
  return `# SIZE_BOX for ${mob.replace(/[^A-Za-z0-9 _-]/g, "")}: J's sizing box from the Builder (${sizeWords(s).replace(/×/g, "x")}).
# Run in Blender:  blender -b your.blend --python size_box.py   (or exec it through the bridge).
# It stands a hollow box named SIZE_BOX on the floor and prints "SIZE_BOX fit {...}". Keep SIZE_BOX out of the export.
import bpy
from mathutils import Vector

WIDE, TALL, LONG = ${n(s.w)}, ${n(s.h)}, ${n(s.d)}  # metres = blocks; X, Z, Y in Blender (nose toward -Y)
NAME = "SIZE_BOX"


def size_box():
    old = bpy.data.objects.get(NAME)
    if old is not None:
        bpy.data.objects.remove(old, do_unlink=True)
    box = bpy.data.objects.new(NAME, None)
    box.empty_display_type = "CUBE"
    box.empty_display_size = 0.5
    box.scale = (WIDE, LONG, TALL)
    box.location = (0.0, 0.0, TALL / 2.0)
    box.hide_render = True
    box.hide_select = True
    box["size_blocks"] = [WIDE, TALL, LONG]
    bpy.context.scene.collection.objects.link(box)
    return box


def model_bounds():
    lo, hi = None, None
    for ob in bpy.context.scene.objects:
        if ob.type != "MESH" or ob.name == NAME:
            continue
        for corner in ob.bound_box:
            p = ob.matrix_world @ Vector(corner)
            lo = p.copy() if lo is None else Vector((min(lo.x, p.x), min(lo.y, p.y), min(lo.z, p.z)))
            hi = p.copy() if hi is None else Vector((max(hi.x, p.x), max(hi.y, p.y), max(hi.z, p.z)))
    return lo, hi


def fit_report(slack=0.1):
    lo, hi = model_bounds()
    if lo is None:
        return {"model": None, "box": [WIDE, TALL, LONG], "fits": False, "why": "no mesh in the scene yet"}
    wide, long_, tall = hi.x - lo.x, hi.y - lo.y, hi.z - lo.z
    # The scale that would make the model just fill the box (1.0 = it already does).
    factor = min(WIDE / max(wide, 1e-6), LONG / max(long_, 1e-6), TALL / max(tall, 1e-6))
    inside = lo.x >= -WIDE / 2 * (1 + slack) and hi.x <= WIDE / 2 * (1 + slack) and lo.y >= -LONG / 2 * (1 + slack) and hi.y <= LONG / 2 * (1 + slack) and lo.z >= -TALL * slack and hi.z <= TALL * (1 + slack)
    fills = abs(factor - 1.0) <= slack
    why = "" if inside and fills else ("it pokes out of the box" if not inside else "it is %.2f times too %s for the box" % (max(factor, 1 / factor), "small" if factor > 1 else "big"))
    return {"model": [round(wide, 3), round(tall, 3), round(long_, 3)], "box": [WIDE, TALL, LONG], "scale_to_fill": round(factor, 3), "floor": round(lo.z, 3), "fits": bool(inside and fills), "why": why}


if __name__ == "__main__":
    size_box()
    print("SIZE_BOX fit", fit_report())
`;
}
