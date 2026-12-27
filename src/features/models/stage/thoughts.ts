/**
 * 🧩 STAGESPLIT: The words over each creature's head (what it thinks).
 * Moved out of `viewer.ts` unchanged: each function runs as a ModelStage method (`this` is the stage), and
 * ModelStage keeps a one-line stand-in that calls it, so callers and test hooks see the same stage as before.
 */
import * as THREE from "three";
import { tagSpot } from "@/features/creatures/guest";
import { doingWords, plainName, sayPlain } from "@/features/creatures/plainName";
import type { ModelStage } from "../viewer";
import { isItem } from "@/features/creatures/behave";

/** What each tag's box was last given, so a steady frame writes nothing to the page. */
const written = new WeakMap<HTMLElement, { display: string; px: number; x: number; y: number }>();
/** Used again every frame: the spot on screen, and the one over the villager. */
const onScreen = new THREE.Vector3(), overVillager = new THREE.Vector3();
/** `to` is more than `by` from `from` (always so the first time, when `from` is NaN). */
const moved = (from: number, to: number, by: number) => !(Math.abs(to - from) <= by);

export function drawThoughts(this: ModelStage) {
  const w = this.world;
  if (!w || !this.gen) return;
  const r = this.canvasBox();
  /* 🖼 SHOWCASE (J, 2 Dec ~22:50: "make it look like a actual in game minecraft name tag right over its head"): each
     tag sits just above the top of the creature's body, over its head, and is drawn like the game's: a see-through
     dark box, white text with its shadow, always facing you, smaller the further it is (its own size in blocks). */
  const all: { id: string; at: THREE.Vector3; text: string }[] = [];
  const clock = performance.now();
  const spot = (id: string, f: (out: THREE.Vector3) => THREE.Vector3 | null, fb: THREE.Vector3, up: number) => {
    let kept = this.tagSpots.get(id);
    if (kept && clock - kept.t < 60) return kept.at;
    if (!kept) this.tagSpots.set(id, kept = { at: new THREE.Vector3(), t: clock });
    const { at } = kept, top = f(at);
    if (top) at.copy(top).y += 0.25; else at.copy(fb).y += up;
    kept.t = clock;
    return at;
  };
  /* 🌫 SANDREAL3: an item (a lantern) thinks nothing: no words over it. */
  if (!this.mainIsItem() && !(this.life && !this.life.auto && isItem(`${w.look.name} ${this.name}`, this.src ?? ""))) all.push({ id: "main", at: spot("main", (out) => (this.root ? tagSpot(this.root, w.look, w.props, out) : null), w.base, Math.max(1.5, this.mainR * this.sized * 1.8)), text: mainThinks.call(this) });
  for (const g of this.guests) if (!g.item) all.push({ id: g.id, at: spot(g.id, (out) => g.tagAt(out), g.base, Math.max(1.5, g.radius * 1.8)), text: g.thinks() });
  /* 🎬 ANIMPLAY (J, 3 Dec, on "winding up at creatures-croc-croc-r1-t1-glb"): thoughts say words, never file names. */
  const names = thoughtNames.call(this);
  for (const m of all) m.text = tagWords(sayPlain(m.text, names, m.id), names[m.id] ?? "");
  /* 🔨 ANVIL: the villager's name over his head (not a thought: it stays his name). */
  if (w.person.userData.name && w.person.visible) all.push({ id: "villager", at: overVillager.copy(w.person.position).setY(w.person.position.y + 2.25), text: String(w.person.userData.name) });
  const wide = this.camera.fov, fov = THREE.MathUtils.degToRad(Number.isFinite(wide) ? THREE.MathUtils.clamp(wide, 1, 179) : 50);
  const seen = new Set<string>();
  for (const m of all) {
    seen.add(m.id);
    let d = this.labels.get(m.id);
    if (!d) {
      d = document.createElement("div");
      d.dataset.thought = m.id;
      d.dataset.nametag = "";
      d.style.cssText = "position:absolute;pointer-events:none;transform:translate(-50%,-100%);padding:0.1em 0.3em 0;border-radius:0;background:rgba(0,0,0,.25);color:#fff;font-family:Monocraft,Minecraftia,'Courier New',monospace;font-weight:700;line-height:1.15;text-shadow:0.1em 0.1em 0 #3f3f3f;white-space:nowrap;z-index:3";
      this.host.appendChild(d);
      this.labels.set(m.id, d);
    }
    const dist = this.camera.position.distanceTo(m.at);
    const p = onScreen.copy(m.at).project(this.camera);
    /* the game's tag is a fixed size in the world (~0.3 block of text): it shrinks with distance, kept readable */
    const px = Math.max(8, Math.min(22, (0.3 / (2 * Math.max(0.1, dist) * Math.tan(fov / 2))) * r.height * 2.2));
    const x = r.left + ((p.x + 1) / 2) * r.width, y = r.top + ((1 - p.y) / 2) * r.height;
    /* 💬 SANDWORDS (🧫 SIMTEST: thoughts showed through the side panel): a tag whose spot a panel covers is not drawn
       (looked up a few times a second, not every frame). */
    const real = Number.isFinite(px) && Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(p.z);
    const behind = !real || p.z > 1 || p.z < -1 || covered.call(this, m.id, x, y, clock);
    let last = written.get(d);
    if (!last) written.set(d, last = { display: "", px: NaN, x: NaN, y: NaN });
    const display = behind ? "none" : "block";
    if (last.display !== display) d.style.display = last.display = display;
    if (real) {
      if (moved(last.px, px, 0.1)) { last.px = px; d.style.fontSize = `${px.toFixed(1)}px`; }
      if (moved(last.x, x, 0.25)) { last.x = x; d.style.left = `${x}px`; }
      if (moved(last.y, y, 0.25)) { last.y = y; d.style.top = `${y}px`; }
    }
    if (d.textContent !== m.text) d.textContent = m.text;
  }
  for (const [id, d] of this.labels) if (!seen.has(id)) { d.remove(); this.labels.delete(id); }
  /* By their own ids, not the labels': turning thoughts off empties the labels but not these. */
  for (const id of this.tagSpots.keys()) if (!seen.has(id)) this.tagSpots.delete(id);
  const hidden = covers.get(this);
  if (hidden) for (const id of hidden.keys()) if (!seen.has(id)) hidden.delete(id);
}

/** The words on a tag. It stands alone over a body, so a dead one says who it was ("mammoth: dead"); a pane has the name over it already. */
export function tagWords(text: string, name: string): string {
  if (text !== "dead") return text;
  const who = plainName(name).replace(/^the /, "");
  return who === "it" ? text : `${who}: dead`;
}

/** 💬 SANDWORDS: the first creature's thought, never "waking up" over one asleep for minutes: what it does, in words. */
export function mainThinks(this: ModelStage): string {
  if (this.status.dead) return "dead";
  return this.mainWhy || (this.life ? doingWords(this.life.state, this.life.baseName) : "resting");
}

/** Every id in the sandbox to the name it goes by (the first creature by its file, like a guest). */
function thoughtNames(this: ModelStage): Record<string, string> {
  const names: Record<string, string> = { main: this.mainName() };
  for (const g of this.guests) names[g.id] = g.name;
  return names;
}

/** 💬 SANDWORDS: what one creature thinks, in words: the same line its pane shows and the tag over it. */
export function thoughtOf(this: ModelStage, id: string): string {
  const raw = id === "main" ? mainThinks.call(this) : this.guest(id)?.thinks() ?? "";
  return sayPlain(raw, thoughtNames.call(this), id);
}

const covers = new WeakMap<ModelStage, Map<string, { t: number; hid: boolean }>>();
/** True when something other than the sandbox (a panel, the bar) is on top at this spot. */
function covered(this: ModelStage, id: string, x: number, y: number, clock: number): boolean {
  let m = covers.get(this);
  if (!m) { m = new Map(); covers.set(this, m); }
  const k = m.get(id);
  if (k && clock - k.t < 250) return k.hid;
  const top = typeof document !== "undefined" ? document.elementFromPoint(x, y) : null;
  const hid = !!top && !this.host.contains(top) && !top.contains(this.host);
  m.set(id, { t: clock, hid });
  return hid;
}
