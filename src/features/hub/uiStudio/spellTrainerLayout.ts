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
