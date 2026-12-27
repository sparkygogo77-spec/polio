/**
 * 🔫 GUNHAND: what the panel beside your hands shows, kept apart so a test can run it in node: the controls you can try, which
 * moves belong to which part of a gun, its views, and the ready looks. J, 13 Dec 2026: "the animations seperate from the physical
 * attachments or the views and associated attachment animations and designs WITHIN the attachment categories".
 */
export type HandKind = "gun" | "lantern" | "glove" | "ring" | "thing" | "block" | "hand" | "power";
export type Try = { id: string; label: string; key: string; icon: string; /** whose settings open */ part: string; only?: HandKind[] };
const ANY: HandKind[] = ["gun", "lantern", "glove", "ring", "thing", "block", "hand", "power"];
export const TRIES: Try[] = [
  { id: "fire", label: "Fire", key: "Left", icon: "fire", part: "gun", only: ["gun"] },
  { id: "aim", label: "Aim", key: "Right", icon: "aim", part: "sight", only: ["gun"] },
  { id: "reload", label: "Reload", key: "R", icon: "reload", part: "mag", only: ["gun"] },
  { id: "reload_empty", label: "Reload empty", key: "R", icon: "reload_empty", part: "mag", only: ["gun"] },
  { id: "dry", label: "Pull it empty", key: "Left", icon: "dry", part: "gun", only: ["gun"] },
  { id: "inspect", label: "Look it over", key: "T", icon: "inspect", part: "gun", only: ["gun"] },
  { id: "parts", label: "Float it, rate its parts", key: "U", icon: "inspect", part: "gun", only: ["gun"] },
  { id: "use", label: "Use it", key: "Left", icon: "fire", part: "gun", only: ["glove", "ring", "thing", "hand", "block"] },
  { id: "raise", label: "Raise it", key: "Right", icon: "aim", part: "gun", only: ["glove", "ring", "thing"] },
  /* 🎭 DOOMBEAM: how to use the Doom powers, on the panel */
  { id: "beam", label: "Fire the beam (hold)", key: "Left", icon: "power", part: "feel", only: ["power"] },
  { id: "ravine", label: "Into the ground: a ravine", key: "Look down", icon: "ravine", part: "feel", only: ["power"] },
  { id: "feel", label: "Next feel", key: "V", icon: "feel", part: "feel", only: ["power"] },
  { id: "next", label: "Next power", key: "R", icon: "next", part: "feel", only: ["power"] },
  { id: "walk", label: "Walk", key: "W", icon: "walk", part: "gun", only: ANY },
  { id: "sprint", label: "Sprint", key: "Ctrl", icon: "run", part: "gun", only: ANY },
  { id: "third", label: "From outside", key: "F5", icon: "third", part: "gun", only: ANY },
  { id: "freeze", label: "Freeze", key: "2", icon: "freeze", part: "gun", only: ANY },
];
export const triesFor = (k: HandKind) => TRIES.filter((t) => t.only!.includes(k));

/** Each of a gun's own moves: its icon, its plain name and the part it belongs to. */
export function moveOf(clip: string): { icon: string; label: string; part: string } {
  const n = clip.replace(/^g_/, "").toLowerCase();
  const own: Record<string, { icon: string; label: string; part: string }> = {
    idle: { icon: "idle", label: "Rest", part: "gun" }, fire: { icon: "fire", label: "Fire", part: "gun" }, fire_last: { icon: "fire_last", label: "Last shot", part: "gun" }, burst: { icon: "burst", label: "Burst", part: "gun" },
    empty: { icon: "empty", label: "Stands empty", part: "mag" }, dry: { icon: "dry", label: "Empty click", part: "gun" }, reload: { icon: "reload", label: "Reload", part: "mag" }, reload_empty: { icon: "reload_empty", label: "Reload empty", part: "mag" }, inspect: { icon: "inspect", label: "Look it over", part: "gun" },
    sprint: { icon: "run", label: "Sprint", part: "gun" }, pump: { icon: "reload", label: "Pump it", part: "guard" }, rack: { icon: "reload", label: "Rack it", part: "gun" },
  };
  if (own[n]) return own[n]!;
  const label = n.replace(/[_-]+/g, " "), part = /mag|load/.test(n) ? "mag" : /sight|scope|aim/.test(n) ? "sight" : /light|torch|lamp/.test(n) ? "rail" : /laser/.test(n) ? "guard" : /silenc|muzzle/.test(n) ? "muzzle" : "gun";
  return { icon: /shot|shoot|fire/.test(n) ? "fire" : /load/.test(n) ? "reload" : part === "sight" ? "aim" : part === "rail" ? "light" : /walk/.test(n) ? "walk" : /idle|rest/.test(n) ? "idle" : "play", label: label[0]!.toUpperCase() + label.slice(1), part };
}
/** Where to look from, turns in degrees, nearer as `zoom` grows. */
export type View = { id: string; label: string; yaw: number; pitch: number; zoom: number };
export function viewsFor(part: string): View[] {
  const v = (id: string, label: string, yaw: number, pitch: number, zoom: number): View => ({ id, label, yaw, pitch, zoom });
  if (part === "mag") return [v("side", "Side", 0, 0, 1.5), v("under", "Under", 0, -60, 1.7)];
  if (part === "sight") return [v("behind", "Behind", 90, 8, 1.8), v("top", "Top", 0, 70, 1.6)];
  if (part === "muzzle" || part === "rail" || part === "guard" || part === "side") return [v("side", "Side", 0, 0, 1.5), v("front", "Front", -70, 5, 1.7)];
  return [v("left", "Left", 0, 0, 1), v("right", "Right", 180, 0, 1), v("top", "Top", 0, 70, 1), v("front", "Front", -70, 10, 1.1), v("behind", "Behind", 90, 10, 1.1)];
}
/** Ready looks: numbers for the same sliders. `tint` 0xrrggbb, `much` how much of it. */
export const DESIGNS: { id: string; label: string; show: string; values: Record<string, number> }[] = [
  { id: "own", label: "Its own", show: "linear-gradient(135deg,#8d9096,#d7dade)", values: {} },
  { id: "polished", label: "Polished", show: "linear-gradient(135deg,#f5f7fa,#8e98a5 50%,#fff)", values: { shine: 2, metal: 1.4, shade: 1.25 } },
  { id: "satin", label: "Satin", show: "linear-gradient(135deg,#a9adb3,#8e9297)", values: { shine: 0.5, metal: 1, shade: 1.1 } },
  { id: "black", label: "Black", show: "linear-gradient(135deg,#15171a,#3b3f45)", values: { shine: 0.8, tint: 0x2a2d32, much: 1, shade: 0.75 } },
  { id: "gold", label: "Gold", show: "linear-gradient(135deg,#8a5a12,#ffd86b 55%,#a87420)", values: { shine: 1.8, metal: 1.4, tint: 0xffc83d, much: 1, shade: 1.2 } },
  { id: "doom", label: "Green", show: "linear-gradient(135deg,#0d3b22,#37c878)", values: { tint: 0x37c878, much: 0.8, shine: 1.2 } },
];
/** A chosen colour always shows: at no strength it starts at 80%. */
export const colourSet = (hex: string, much: number | undefined) => ({ tint: parseInt(hex.slice(1), 16), much: much && much > 0.05 ? much : 0.8 });

/** The clear sheets a gun is dragged on. Only the sheet itself: a panel standing on one still counts. */
const CLEAR_SHEET = "[data-inhand-parts],[data-hand-over]";
type Spot = Pick<Element, "tagName" | "closest" | "matches">;
/** How far up the hotbar stands to clear what covers the view's bottom edge. `at`: what lies at a height, topmost first; `through`: what is looked through, with all in it. */
export function hotbarLift(view: { bottom: number; height: number }, host: unknown, at: (y: number) => readonly Spot[], through: string, own: (e: Spot) => boolean = () => false) {
  /* The highest covered spot in the view's lower third (the hotbar itself is looked through). */
  let covered = view.bottom;
  /* 🖍 MARKNOTES: bars that wrap (the C-Panel open) reach past the lower third, and the hotbar lay on the note box.
     So on up to the middle, as long as each next bar starts within 24 px of the last; a note's own box is looked through. */
  for (let y = view.bottom - 2; y > view.bottom - view.height * 0.6; y -= 4) {
    if (y < view.bottom - view.height / 3 && covered - y > 24) break;
    const el = at(y).find((e) => !own(e) && !e.closest(through) && !e.matches(CLEAR_SHEET));
    if (el && el !== host && el.tagName !== "CANVAS") covered = y;
  }
  return Math.round(view.bottom - covered) + 6;
}
