import type { UiLayoutDoc, UiWidget } from "./types";

type School = "frost" | "fire";

export interface SpellSlotLayout {
  id: string;
  school: School;
  order: number;
  label: string;
  icon: string;
  hotkey: string;
  tierTag: string;
  costPlaceholder: string;
  reqPlaceholder: string;
  state: "locked" | "learnable" | "learned";
  notesPlaceholder: string;
}

export interface TrainerVisitLayout {
  id: string;
  trainerName: string;
  locationLabel: string;
  portraitTag: string;
  dialoguePlaceholder: string;
  schoolFocus: School | "mixed";
  slots: SpellSlotLayout[];
}

const titles = { frost: "Frost", fire: "Fire" };

function makeSlot(school: School, number: number, order: number): SpellSlotLayout {
  return {
    id: `${school}-${number}`, school, order,
    label: `${titles[school]} Slot ${number}`,
    icon: "[Icon]", hotkey: "[Key]", tierTag: "[Tier]",
    costPlaceholder: "[Cost]", reqPlaceholder: "[Req]",
    state: "locked", notesPlaceholder: "[Notes]",
  };
}

export const createDefaultFrostLayout = () => [1, 2, 3].map(n => makeSlot("frost", n, n - 1));
export const createDefaultFireLayout = () => [1, 2, 3].map(n => makeSlot("fire", n, n - 1));

export function createDefaultTrainerVisitLayout(): TrainerVisitLayout {
  return {
    id: "trainer-visit", trainerName: "[Trainer Name]", locationLabel: "[Location]",
    portraitTag: "[Portrait Frame]", dialoguePlaceholder: "[Visit Prompt Placeholder]",
    schoolFocus: "mixed", slots: [makeSlot("frost", 1, 0), makeSlot("fire", 1, 1)],
  };
}

type Slots = SpellSlotLayout[];
type Layout = Slots | TrainerVisitLayout;
type Edited<L> = L extends Slots ? Slots : TrainerVisitLayout;

function edit<L extends Layout>(layout: L, change: (slots: Slots) => Slots): Edited<L> {
  const slots = change(Array.isArray(layout) ? layout : layout.slots);
  return (Array.isArray(layout) ? slots : { ...layout, slots }) as Edited<L>;
}

function renumber(slots: Slots) {
  return slots.map((slot, order) => slot.order === order ? slot : { ...slot, order });
}

export function addSpellSlot<L extends Layout>(layout: L, school: School) {
  return edit(layout, slots => {
    const used = new Set(slots.map(s => s.id));
    let n = 1;
    while (used.has(`${school}-${n}`)) n++;
    return [...slots, makeSlot(school, n, slots.length)];
  });
}

export function removeSpellSlot<L extends Layout>(layout: L, slotId: string) {
  return edit(layout, slots => renumber(slots.filter(s => s.id !== slotId)));
}

export function updateSpellSlot<L extends Layout>(layout: L, slotId: string,
  patch: Partial<Omit<SpellSlotLayout, "id" | "order">>) {
  return edit(layout, slots => slots.map(s => s.id === slotId ? { ...s, ...patch } : s));
}

export function reorderSpellSlot<L extends Layout>(layout: L, fromIndex: number, toIndex: number) {
  return edit(layout, slots => {
    const slot = slots[fromIndex];
    if (!slot || !slots[toIndex] || fromIndex === toIndex) return slots;
    const next = slots.slice();
    next.splice(fromIndex, 1);
    next.splice(toIndex, 0, slot);
    return renumber(next);
  });
}

const nextState = { locked: "learnable", learnable: "learned", learned: "locked" } as const;

export function cycleSlotState<L extends Layout>(layout: L, slotId: string) {
  return edit(layout, slots => slots.map(s => s.id === slotId ? { ...s, state: nextState[s.state] } : s));
}

export function updateTrainerHeader(layout: TrainerVisitLayout,
  patch: Partial<Omit<TrainerVisitLayout, "slots" | "id">>): TrainerVisitLayout {
  return { ...layout, ...patch };
}

const palettes = {
  frost: { bg: "#10273b", fg: "#e0f6ff", border: "#396783", accent: "#83daff" },
  fire: { bg: "#341d1a", fg: "#fff0d7", border: "#904732", accent: "#ff9959" },
  trainer: { bg: "#232933", fg: "#f4e6cb", border: "#907f64", accent: "#d9bc87" },
};

function buildDoc(theme: keyof typeof palettes, slots: Slots, visit?: TrainerVisitLayout): UiLayoutDoc {
  const name = theme === "trainer" ? "Trainer Visit Layout" : titles[theme] + " Slots";
  const top = visit ? 200 : 80;
  const width = 960;
  const height = top + Math.max(1, slots.length) * 108 + (visit ? 136 : 24);
  const widgets: UiWidget[] = [];
  const palette = palettes[theme];

  // Work in canvas units so adding rows never shrinks the editable fields.
  function put(id: string, kind: UiWidget["kind"], label: string,
    x: number, y: number, w: number, h: number, colors = palette,
    extra: Partial<Pick<UiWidget, "icon" | "hotkey" | "meta" | "groupId">> = {}) {
    widgets.push({
      id, kind, label, z: widgets.length, rect: [x / width, y / height, w / width, h / height],
      style: { ...colors, radius: 6, fontSize: 16 }, ...extra,
    });
  }

  put("frame", "panel", "", 8, 8, width - 16, height - 16);
  if (visit) {
    put("portrait", "portrait", visit.portraitTag, 32, 28, 160, 108);
    put("trainer-name", "label", visit.trainerName, 216, 28, 480, 48);
    put("location", "label", visit.locationLabel, 216, 84, 480, 44);
    put("focus", "label", visit.schoolFocus, 720, 28, 208, 48);
    put("dialogue", "input", visit.dialoguePlaceholder, 32, height - 120, 896, 88);
  }
  put("heading", "label", visit ? "Available to Learn" : name, 32, top - 56, 896, 40);
  slots.forEach((slot, i) => {
    const y = top + i * 108;
    const colors = palettes[slot.school];
    const groupId = slot.id;
    put(groupId, "slot", slot.label, 32, y, 360, 44, colors, {
      groupId, icon: slot.icon, hotkey: slot.hotkey,
      meta: { school: slot.school, state: slot.state, order: i },
    });
    function chip(key: string, label: string, x: number, dy: number, w: number) {
      put(groupId + "-" + key, "label", label, x, y + dy, w, 44, colors, { groupId });
    }
    chip("tier", slot.tierTag, 400, 0, 144);
    chip("cost", slot.costPlaceholder, 552, 0, 160);
    chip("req", slot.reqPlaceholder, 720, 0, 208);
    chip("notes", slot.notesPlaceholder, 32, 48, 680);
    chip("state", slot.state, 720, 48, 208);
  });
  return {
    schema: "lantern-ui-layout-v1", source: "builder", name,
    id: visit?.id ?? theme + "-slots", canvas: { width, height, gridSize: 4 }, widgets,
  };
}

export function spellSchoolToUiDoc(school: School, slots: SpellSlotLayout[]): UiLayoutDoc {
  return buildDoc(school, slots);
}

export function trainerVisitToUiDoc(layout: TrainerVisitLayout): UiLayoutDoc {
  return buildDoc("trainer", layout.slots, layout);
}

/* ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 * THE TRAINERS (J: "i want wizard tree skills you can level up sorcery spells, I want sword techniques and animations
 * and skill trees, i want tech and gunsmith trees and levels all in villagers that teaach this stuff to you").
 *
 * One saved student: level, points, coins, ranks in three trees, crafted Frost and Fire spells, and what each of the
 * three villagers thinks of them. Every change is a function from one student to the next, so the panel only draws.
 * ───────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export type TreeId = "wizard" | "sword" | "gunsmith";
export type SpellShape = "bolt" | "cone" | "burst" | "wall";
export interface CraftedSpell { id: string; school: School; name: string; shape: SpellShape; power: number; reach: number; hold: number }
export interface SkillNode { id: string; tree: TreeId; tier: 1 | 2 | 3; name: string; what: string; needs: string[]; max: number; level: number }
export interface Student {
  v: 1; level: number; xp: number; points: number; coins: number; mana: number;
  ranks: Record<string, number>; spells: CraftedSpell[];
  /** What each villager thinks of you (0 to 5) and the last thing they said. */
  bonds: Record<TreeId, { trust: number; said: string }>;
  dummy: { hp: number; chill: number; burn: number };
  slots: { frost: SpellSlotLayout[]; fire: SpellSlotLayout[]; visit: TrainerVisitLayout };
}

const node = (tree: TreeId, tier: 1 | 2 | 3, id: string, name: string, what: string, needs: string[] = [], max = 3): SkillNode =>
  ({ id, tree, tier, name, what, needs, max, level: tier === 1 ? 1 : tier === 2 ? 3 : 6 });
export const SKILLS: readonly SkillNode[] = [
  node("wizard", 1, "cold_focus", "Cold Focus", "Frost spells hit 10% harder a rank"),
  node("wizard", 1, "kindling", "Kindling", "Fire spells hit 10% harder a rank"),
  node("wizard", 2, "deep_well", "Deep Well", "20 more mana a rank", ["cold_focus"]),
  node("wizard", 2, "thrift", "Thrift", "Spells cost 8% less a rank", ["kindling"]),
  node("wizard", 3, "thermal_shock", "Thermal Shock", "Fire on a chilled target (or frost on a burning one) hits 25% harder a rank", ["deep_well", "thrift"]),
  node("wizard", 3, "lantern_focus", "Lantern Focus", "A power ring steadies the cast: long-lasting effects last 20% longer a rank", ["deep_well"]),
  node("sword", 1, "footwork", "Footwork", "Sword drills hit 10% harder a rank"),
  node("sword", 1, "guard_stance", "Guard Stance", "Drills teach 10% more a rank"),
  node("sword", 2, "riposte", "Riposte", "Adds a counter strike to the drill: 6 damage a rank", ["guard_stance"]),
  node("sword", 2, "cross_cut", "Cross Cut", "Adds a second cut: 8 damage a rank", ["footwork"]),
  node("sword", 3, "whirlwind", "Whirlwind", "Finishes the drill with a full turn: 14 damage a rank", ["cross_cut"]),
  node("sword", 3, "frost_edge", "Frost Edge", "The blade chills what it hits, 10% a rank", ["riposte", "cross_cut"]),
  node("gunsmith", 1, "steady_hands", "Steady Hands", "Range shots land 6% more often a rank"),
  node("gunsmith", 1, "barrel_work", "Barrel Work", "Each shot hits 10% harder a rank"),
  node("gunsmith", 2, "quick_feed", "Quick Feed", "One more shot in the range test a rank", ["steady_hands"]),
  node("gunsmith", 2, "tuned_recoil", "Tuned Recoil", "Range shots land 5% more often a rank", ["barrel_work"]),
  node("gunsmith", 3, "ember_rounds", "Ember Rounds", "Shots set the target burning, 2 damage a second a rank", ["quick_feed"]),
  node("gunsmith", 3, "master_bench", "Master Bench", "Lessons from every villager cost 10% fewer coins a rank", ["quick_feed", "tuned_recoil"]),
];
export const SKILL_BY_ID: Readonly<Record<string, SkillNode>> = Object.fromEntries(SKILLS.map(n => [n.id, n]));
export const TREES: Record<TreeId, { name: string; teacher: string; job: string; face: string; hello: string; drill: string }> = {
  wizard: { name: "Wizard", teacher: "Mirelle", job: "Frost and fire tutor", face: "🧙", drill: "Practise your spells", hello: "Careful with the left candle, it answers back. Come to learn?" },
  sword: { name: "Sword", teacher: "Bram", job: "Sword master", face: "⚔️", drill: "Run a sword drill", hello: "Feet first, then hands, then the blade. Show me what you have." },
  gunsmith: { name: "Gunsmith", teacher: "Odette", job: "Gunsmith", face: "🔧", drill: "Shoot the range", hello: "If it rattles, I can fix it. If you rattle, practise." },
};
export const TREE_IDS = Object.keys(TREES) as TreeId[];
export const SHAPES: Record<SpellShape, { name: string; hit: number; cost: number; what: string }> = {
  bolt: { name: "Bolt", hit: 1.25, cost: 1, what: "One target, hits hardest" },
  cone: { name: "Cone", hit: 0.9, cost: 1.1, what: "Everything in front of you" },
  burst: { name: "Burst", hit: 1, cost: 1.35, what: "A ring around you" },
  wall: { name: "Wall", hit: 0.6, cost: 1.2, what: "Stands where you put it" },
};
export const DUMMY_HP = 200;
export const MAX_SPELLS = 12;
export const MAX_LEVEL = 20;
const between = (v: unknown, lo: number, hi: number, or: number) => typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : or;
const words = (v: unknown, max: number, or: string) => typeof v === "string" ? v.slice(0, max) : or;
export const rank = (s: Student, id: string) => s.ranks[id] ?? 0;
export const xpNeeded = (level: number) => 60 + level * 40;
export const maxMana = (s: Student) => 100 + s.level * 5 + rank(s, "deep_well") * 20;

export function newStudent(): Student {
  const s: Student = {
    v: 1, level: 1, xp: 0, points: 2, coins: 60, mana: 0, ranks: {},
    spells: [
      { id: "s1", school: "frost", name: "Ice Lance", shape: "bolt", power: 2, reach: 2, hold: 2 },
      { id: "s2", school: "fire", name: "Ember Fan", shape: "cone", power: 2, reach: 1, hold: 2 },
    ],
    bonds: { wizard: { trust: 0, said: "" }, sword: { trust: 0, said: "" }, gunsmith: { trust: 0, said: "" } },
    dummy: { hp: DUMMY_HP, chill: 0, burn: 0 },
    slots: { frost: createDefaultFrostLayout(), fire: createDefaultFireLayout(), visit: createDefaultTrainerVisitLayout() },
  };
  return { ...s, mana: maxMana(s) };
}

/** What a spell does for this student, worked out from its three dials and their skills. */
export function spellNumbers(s: Student, spell: CraftedSpell) {
  const shape = SHAPES[spell.shape], frost = spell.school === "frost";
  const hit = Math.round((8 + spell.power * 7) * shape.hit * (1 + rank(s, frost ? "cold_focus" : "kindling") * 0.1));
  const cost = Math.max(4, Math.round((6 + spell.power * 5 + spell.reach * 2 + spell.hold * 2) * shape.cost * (1 - rank(s, "thrift") * 0.08)));
  const lasts = Math.round((1 + spell.hold * 1.2) * (1 + rank(s, "lantern_focus") * 0.2) * 10) / 10;
  return {
    hit, cost, lasts, metres: spell.shape === "bolt" ? 8 + spell.reach * 6 : 2 + spell.reach * 1.5,
    /** Frost slows by this many percent; fire burns for this much damage a second. */
    effect: frost ? 10 + spell.power * 6 + spell.hold * 4 : 1 + spell.power + Math.floor(spell.hold / 2),
    /** Total dials allowed grow with level, so a new student cannot make a master's spell. */
    level: Math.max(1, spell.power + spell.reach + spell.hold - 6),
  };
}
export function saveSpell(s: Student, spell: CraftedSpell): Student {
  const at = s.spells.findIndex(x => x.id === spell.id);
  if (spellNumbers(s, spell).level > s.level || (at < 0 && s.spells.length >= MAX_SPELLS)) return s;
  const clean = { ...spell, name: spell.name.trim().slice(0, 40) || `${titles[spell.school]} ${SHAPES[spell.shape].name}` };
  return { ...s, spells: at < 0 ? [...s.spells, clean] : s.spells.map((x, i) => i === at ? clean : x) };
}
export const removeSpell = (s: Student, id: string): Student => ({ ...s, spells: s.spells.filter(x => x.id !== id) });
export function blankSpell(s: Student, school: School): CraftedSpell {
  let n = 1; while (s.spells.some(x => x.id === `s${n}`)) n++;
  return { id: `s${n}`, school, name: "", shape: "bolt", power: 2, reach: 2, hold: 2 };
}

/** Why a skill cannot be learned yet, in words; empty when it can. */
export function whyNot(s: Student, id: string): string {
  const n = SKILL_BY_ID[id];
  if (!n) return "Unknown skill";
  if (rank(s, id) >= n.max) return "Fully learned";
  const missing = n.needs.filter(x => !rank(s, x));
  if (missing.length) return `Learn ${missing.map(x => SKILL_BY_ID[x]!.name).join(" and ")} first`;
  if (s.level < n.level) return `Needs level ${n.level}`;
  if (s.points < 1) return "No skill points: practise to level up";
  if (s.coins < lessonCost(s, id)) return `Needs ${lessonCost(s, id)} coins`;
  return "";
}
export function lessonCost(s: Student, id: string): number {
  const n = SKILL_BY_ID[id]!;
  return Math.round(n.tier * 15 * (rank(s, id) + 1) * (1 - rank(s, "master_bench") * 0.1) * (1 - s.bonds[n.tree].trust * 0.04));
}
export function learn(s: Student, id: string): Student {
  if (whyNot(s, id)) return s;
  const t = SKILL_BY_ID[id]!.tree, trust = Math.min(5, s.bonds[t].trust + 1), next = rank(s, id) + 1;
  return {
    ...s, points: s.points - 1, coins: s.coins - lessonCost(s, id), ranks: { ...s.ranks, [id]: next },
    bonds: { ...s.bonds, [t]: { trust, said: `${SKILL_BY_ID[id]!.name}, rank ${next}. ${next >= SKILL_BY_ID[id]!.max ? "Nothing more I can show you there." : "Good. Do it again until it is dull."}` } },
  };
}
/** Hands one tree's points back; the coins stay with the villager. */
export function unlearn(s: Student, tree: TreeId): Student {
  const back = SKILLS.filter(n => n.tree === tree).reduce((a, n) => a + rank(s, n.id), 0);
  const next = { ...s, points: s.points + back, ranks: Object.fromEntries(Object.entries(s.ranks).filter(([id]) => SKILL_BY_ID[id]?.tree !== tree)) };
  return { ...next, mana: Math.min(next.mana, maxMana(next)) };
}

function earn(s: Student, damage: number, more = 1): Student {
  let { level, points } = s, xp = s.xp + Math.max(1, Math.round(damage * 0.8 * more));
  while (level < MAX_LEVEL && xp >= xpNeeded(level)) { xp -= xpNeeded(level); level++; points++; }
  if (level >= MAX_LEVEL) xp = 0;
  return { ...s, level, xp, points, coins: Math.min(99999, s.coins + Math.max(1, Math.round(damage / 6))) };
}
/** The dummy takes the hit, then its burn ticks for a second; it stands back up when it falls. */
function strike(s: Student, damage: number, chill = 0, burn = 0): { s: Student; fell: boolean; dealt: number } {
  const dealt = damage + s.dummy.burn, hp = s.dummy.hp - dealt, fell = hp <= 0;
  const dummy = fell ? { hp: DUMMY_HP, chill: 0, burn: 0 } : { hp, chill: Math.min(90, Math.max(chill, Math.round(s.dummy.chill * 0.6))), burn: Math.max(burn, Math.floor(s.dummy.burn * 0.6)) };
  return { s: { ...s, dummy }, fell, dealt };
}
export function castSpell(s: Student, id: string): { s: Student; said: string } {
  const spell = s.spells.find(x => x.id === id);
  if (!spell) return { s, said: "Craft a spell first." };
  const n = spellNumbers(s, spell);
  if (s.mana < n.cost) return { s, said: `${spell.name} needs ${n.cost} mana and you have ${s.mana}. Rest a moment.` };
  const frost = spell.school === "frost", shock = (frost ? s.dummy.burn : s.dummy.chill) > 0 ? rank(s, "thermal_shock") * 0.25 : 0;
  const r = strike({ ...s, mana: s.mana - n.cost }, Math.round(n.hit * (1 + shock)), frost ? n.effect : 0, frost ? 0 : n.effect);
  return { s: earn(r.s, r.dealt), said: `${spell.name} hits for ${r.dealt}${shock ? " (thermal shock)" : ""}. ${r.fell ? "The dummy goes down." : frost ? `It is slowed ${n.effect}% for ${n.lasts} s.` : `It burns for ${n.effect} a second for ${n.lasts} s.`}` };
}
export function runDrill(s: Student, tree: TreeId, roll: () => number = Math.random): { s: Student; said: string } {
  if (tree === "wizard") {
    const best = s.spells.filter(x => spellNumbers(s, x).cost <= s.mana).sort((a, b) => spellNumbers(s, b).hit - spellNumbers(s, a).hit)[0];
    if (best) return castSpell(s, best.id);
    return s.spells.length ? { s: { ...s, mana: maxMana(s) }, said: "You are spent. Sit, breathe. There: your mana is back." } : { s, said: "You have no spells. Craft one, then come back." };
  }
  if (tree === "sword") {
    const parts = [Math.round(14 * (1 + rank(s, "footwork") * 0.1)), rank(s, "cross_cut") * 8, rank(s, "riposte") * 6, rank(s, "whirlwind") * 14];
    const r = strike(s, parts.reduce((a, b) => a + b, 0), rank(s, "frost_edge") * 10);
    const names = ["a cut", "a cross cut", "a riposte", "a whirlwind"].filter((_, i) => parts[i]);
    return { s: earn(r.s, r.dealt, 1 + rank(s, "guard_stance") * 0.1), said: `You run it: ${names.join(", ")}. ${r.dealt} damage.${r.fell ? " The dummy goes down." : ""}` };
  }
  const shots = 5 + rank(s, "quick_feed"), aim = Math.min(0.97, 0.5 + rank(s, "steady_hands") * 0.06 + rank(s, "tuned_recoil") * 0.05);
  const hits = Array.from({ length: shots }, () => roll() < aim).filter(Boolean).length;
  const r = strike(s, Math.round(hits * 6 * (1 + rank(s, "barrel_work") * 0.1)), 0, hits ? rank(s, "ember_rounds") * 2 : 0);
  return { s: earn(r.s, r.dealt), said: `${hits} of ${shots} on target for ${r.dealt}.${r.fell ? " The dummy goes down." : hits === shots ? " Clean." : ""}` };
}

/* ── talking to a villager ── */
export type TalkChoice = { id: string; text: string; off?: string };
/** What you can say to this villager now. */
export function talkChoices(s: Student, tree: TreeId): TalkChoice[] {
  const next = SKILLS.filter(n => n.tree === tree && rank(s, n.id) < n.max && n.needs.every(x => rank(s, x)))
    .sort((a, b) => Number(!!whyNot(s, a.id)) - Number(!!whyNot(s, b.id)) || a.tier - b.tier).slice(0, 3);
  return [
    ...next.map(n => ({ id: `learn:${n.id}`, text: `Teach me ${n.name}${rank(s, n.id) ? ` (rank ${rank(s, n.id) + 1})` : ""} · ${lessonCost(s, n.id)} coins`, off: whyNot(s, n.id) || undefined })),
    { id: "drill", text: TREES[tree].drill },
    { id: "advice", text: "What should I work on?" },
    ...(tree === "wizard" ? [{ id: "rest", text: "Let me rest", off: s.mana >= maxMana(s) ? "Your mana is full" : undefined }] : []),
    ...(SKILLS.some(n => n.tree === tree && rank(s, n.id)) ? [{ id: "unlearn", text: `Forget my ${TREES[tree].name.toLowerCase()} skills (points back)` }] : []),
  ];
}
export function lineOf(s: Student, tree: TreeId): string {
  return s.bonds[tree].said || TREES[tree].hello;
}
function adviceFrom(s: Student, tree: TreeId): string {
  const open = SKILLS.find(n => n.tree === tree && !whyNot(s, n.id));
  if (open) return `${open.name}. ${open.what}. You are ready for it now.`;
  const near = SKILLS.find(n => n.tree === tree && rank(s, n.id) < n.max && n.needs.every(x => rank(s, x)));
  return near ? `${near.name} is next. ${whyNot(s, near.id)}.` : "You know everything I know. Go and teach someone.";
}
/** Say something; the villager answers and the student changes. */
export function talk(s: Student, tree: TreeId, choice: string, roll?: () => number): Student {
  const answer = (x: Student, said: string): Student => ({ ...x, bonds: { ...x.bonds, [tree]: { ...x.bonds[tree], said } } });
  if (choice.startsWith("learn:")) {
    const id = choice.slice(6), why = SKILL_BY_ID[id]?.tree === tree ? whyNot(s, id) : "I do not teach that";
    return why ? answer(s, `Not yet. ${why}.`) : learn(s, id);
  }
  if (choice === "drill") { const r = runDrill(s, tree, roll); return answer(r.s, r.s.level > s.level ? `${r.said} And you have reached level ${r.s.level}: one more point to spend.` : r.said); }
  if (choice === "advice") return answer(s, adviceFrom(s, tree));
  if (choice === "rest" && tree === "wizard") return answer({ ...s, mana: maxMana(s) }, "Sit. Breathe. There, your mana is back.");
  if (choice === "unlearn") return answer(unlearn(s, tree), "Gone. The points are yours again; I keep the coins.");
  return s;
}

/* ── kept between visits ── */
export const STUDENT_KEY = "polio:spell-trainer.v1";
function cleanSlots(raw: unknown, or: SpellSlotLayout[]): SpellSlotLayout[] {
  if (!Array.isArray(raw)) return or;
  const seen = new Set<string>();
  return raw.slice(0, 500).filter((x): x is Partial<SpellSlotLayout> => {
    const ok = !!x && typeof x === "object" && typeof x.id === "string" && !seen.has(x.id) && (x.school === "frost" || x.school === "fire");
    if (ok) seen.add(x.id);
    return ok;
  }).map((x, order) => {
    const base = makeSlot(x.school!, order + 1, order), text = (k: "label" | "icon" | "hotkey" | "tierTag" | "costPlaceholder" | "reqPlaceholder" | "notesPlaceholder") => words(x[k], 400, base[k]);
    return { ...base, id: x.id!, label: text("label"), icon: text("icon"), hotkey: text("hotkey"), tierTag: text("tierTag"), costPlaceholder: text("costPlaceholder"), reqPlaceholder: text("reqPlaceholder"), notesPlaceholder: text("notesPlaceholder"), state: x.state && x.state in nextState ? x.state : "locked" };
  });
}
/** Whatever was saved, made into a student that cannot break the panel: bad parts fall back, ranks and points are re-checked. */
export function readStudent(text: string | null): Student {
  const s = newStudent();
  let raw: Partial<Student>;
  try { raw = JSON.parse(text ?? "null") as Partial<Student>; } catch { return s; }
  if (!raw || typeof raw !== "object" || raw.v !== 1) return s;
  s.level = between(raw.level, 1, MAX_LEVEL, 1);
  s.xp = between(raw.xp, 0, xpNeeded(s.level) - 1, 0);
  s.coins = between(raw.coins, 0, 99999, s.coins);
  /* tiers in order, so a skill whose needs are missing is dropped and its points come back */
  const total = s.level + 1;
  let spent = 0;
  for (const n of SKILLS) {
    const r = Math.min(between((raw.ranks as Record<string, unknown> | undefined)?.[n.id], 0, n.max, 0), total - spent);
    if (r > 0 && n.level <= s.level && n.needs.every(x => s.ranks[x])) { s.ranks[n.id] = r; spent += r; }
  }
  s.points = total - spent;
  if (Array.isArray(raw.spells)) {
    const seen = new Set<string>();
    s.spells = raw.spells.slice(0, MAX_SPELLS).flatMap((x): CraftedSpell[] => {
      if (!x || typeof x.id !== "string" || seen.has(x.id) || (x.school !== "frost" && x.school !== "fire") || !Object.hasOwn(SHAPES, String(x.shape))) return [];
      seen.add(x.id);
      return [{ id: x.id, school: x.school, name: words(x.name, 40, "Spell"), shape: x.shape, power: between(x.power, 1, 5, 2), reach: between(x.reach, 1, 5, 2), hold: between(x.hold, 1, 5, 2) }];
    });
  }
  for (const t of TREE_IDS) { const b = raw.bonds?.[t]; s.bonds[t] = { trust: between(b?.trust, 0, 5, 0), said: words(b?.said, 400, "") }; }
  s.mana = between(raw.mana, 0, maxMana(s), maxMana(s));
  s.dummy = { hp: between(raw.dummy?.hp, 1, DUMMY_HP, DUMMY_HP), chill: between(raw.dummy?.chill, 0, 90, 0), burn: between(raw.dummy?.burn, 0, 60, 0) };
  const v = raw.slots?.visit;
  s.slots = {
    frost: cleanSlots(raw.slots?.frost, s.slots.frost), fire: cleanSlots(raw.slots?.fire, s.slots.fire),
    visit: v && typeof v === "object" ? {
      id: s.slots.visit.id, trainerName: words(v.trainerName, 400, s.slots.visit.trainerName), locationLabel: words(v.locationLabel, 400, s.slots.visit.locationLabel),
      portraitTag: words(v.portraitTag, 400, s.slots.visit.portraitTag), dialoguePlaceholder: words(v.dialoguePlaceholder, 2000, s.slots.visit.dialoguePlaceholder),
      schoolFocus: v.schoolFocus === "frost" || v.schoolFocus === "fire" ? v.schoolFocus : "mixed", slots: cleanSlots(v.slots, s.slots.visit.slots),
    } : s.slots.visit,
  };
  return s;
}
