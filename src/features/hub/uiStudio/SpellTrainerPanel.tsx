"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Flame, LayoutGrid, Plus, Snowflake, Trash2, UserRound, X } from "lucide-react";
import { Button, Input, Textarea, VirtualList } from "@/core/ui";
import type { UiLayoutDoc } from "./types";
import {
  addSpellSlot, createDefaultFireLayout, createDefaultFrostLayout, createDefaultTrainerVisitLayout,
  cycleSlotState, removeSpellSlot, reorderSpellSlot, spellSchoolToUiDoc, trainerVisitToUiDoc,
  updateSpellSlot, updateTrainerHeader, type SpellSlotLayout,
} from "./spellTrainerLayout";

const tabs = [
  ["frost", "Frost Slots", Snowflake],
  ["fire", "Fire Slots", Flame],
  ["trainer", "Trainer Visit Layout", UserRound],
] as const;

const fields = [
  ["icon", "Icon"], ["hotkey", "Hotkey"], ["tierTag", "Tier"],
  ["costPlaceholder", "Cost"], ["reqPlaceholder", "Requirement"], ["notesPlaceholder", "Notes"],
] as const;

type Props = { onClose: () => void; onOpenInStudio?: (doc: UiLayoutDoc) => void };

export function SpellTrainerPanel({ onClose, onOpenInStudio }: Props) {
  const [tab, setTab] = useState<typeof tabs[number][0]>("frost");
  const [frost, setFrost] = useState(createDefaultFrostLayout);
  const [fire, setFire] = useState(createDefaultFireLayout);
  const [visit, setVisit] = useState(createDefaultTrainerVisitLayout);
  const list = useRef<HTMLDivElement>(null);
  const slots = tab === "trainer" ? visit.slots : tab === "fire" ? fire : frost;

  function save(next: SpellSlotLayout[]) {
    if (tab === "trainer") setVisit({ ...visit, slots: next });
    else if (tab === "fire") setFire(next);
    else setFrost(next);
  }

  function add(school: SpellSlotLayout["school"]) {
    save(addSpellSlot(slots, school));
    requestAnimationFrame(() => {
      if (list.current) list.current.scrollTop = list.current.scrollHeight;
    });
  }

  function row(slot: SpellSlotLayout, i: number) {
    const SchoolIcon = slot.school === "frost" ? Snowflake : Flame;
    const name = slot.label || slot.school + " slot " + (i + 1);
    return (
      <div className="pb-2">
        <fieldset className="min-w-0 space-y-2 rounded-lg border border-border p-2 focus-within:border-accent">
          <legend className="sr-only">{name}</legend>
          <div className="flex flex-wrap items-center gap-1">
            <SchoolIcon size={16} aria-label={slot.school} className="mx-1 text-accent" />
            <Input className="min-w-24 flex-1 font-semibold" aria-label="Spell name" placeholder="[Edit Spell Name]"
              value={slot.label} onChange={e => save(updateSpellSlot(slots, slot.id, { label: e.target.value }))} />
            <Button size="sm" className="capitalize" title="Cycle preview state"
              variant={slot.state === "locked" ? "outline" : slot.state === "learnable" ? "subtle" : "up"}
              onClick={() => save(cycleSlotState(slots, slot.id))}>{slot.state}</Button>
            <Button size="icon" variant="ghost" aria-label={`Move ${name} up`} disabled={!i}
              onClick={() => save(reorderSpellSlot(slots, i, i - 1))}><ArrowUp /></Button>
            <Button size="icon" variant="ghost" aria-label={`Move ${name} down`} disabled={i === slots.length - 1}
              onClick={() => save(reorderSpellSlot(slots, i, i + 1))}><ArrowDown /></Button>
            <Button size="icon" variant="ghost" className="hover:text-down" aria-label={`Remove ${name}`}
              onClick={() => save(removeSpellSlot(slots, slot.id))}><Trash2 /></Button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {fields.map(([key, label]) => (
              <label key={key} className="min-w-0 text-plain text-fg-muted">{label}
                <Input className="mt-0.5 text-fg" placeholder={label} value={slot[key]}
                  onChange={e => save(updateSpellSlot(slots, slot.id, { [key]: e.target.value }))} />
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    );
  }

  return (
    <section aria-label="Spell and trainer layouts"
      className="pointer-events-auto fixed right-4 top-14 z-[60] max-h-[calc(100dvh-5rem)] w-[34rem] max-w-[94vw] space-y-3 overflow-auto overscroll-contain rounded-xl border border-border bg-panel p-3 text-large text-fg shadow-xl">
      <header className="flex items-center justify-between">
        <h2 className="font-semibold">Spell &amp; trainer layouts</h2>
        <Button size="icon" variant="ghost" aria-label="Close layouts" onClick={onClose}><X /></Button>
      </header>
      <div className="flex flex-wrap gap-1">
        {tabs.map(([id, label, Icon]) => (
          <Button key={id} size="sm" className="grow" aria-pressed={tab === id}
            variant={tab === id ? "subtle" : "ghost"} onClick={() => setTab(id)}><Icon />{label}</Button>
        ))}
      </div>
      {tab === "trainer" && (
        <div className="grid grid-cols-3 gap-2">
          <Input className="row-span-2 h-full border-dashed" aria-label="Portrait frame" value={visit.portraitTag}
            onChange={e => setVisit(updateTrainerHeader(visit, { portraitTag: e.target.value }))} />
          <Input className="col-span-2 font-semibold" aria-label="Trainer name" value={visit.trainerName}
            onChange={e => setVisit(updateTrainerHeader(visit, { trainerName: e.target.value }))} />
          <Input className="col-span-2" aria-label="Location" value={visit.locationLabel}
            onChange={e => setVisit(updateTrainerHeader(visit, { locationLabel: e.target.value }))} />
          <div className="col-span-3 flex flex-wrap items-center gap-1">
            School focus
            {(["mixed", "frost", "fire"] as const).map(schoolFocus => (
              <Button key={schoolFocus} size="xs" className="capitalize" aria-pressed={visit.schoolFocus === schoolFocus}
                variant={visit.schoolFocus === schoolFocus ? "subtle" : "ghost"}
                onClick={() => setVisit(updateTrainerHeader(visit, { schoolFocus }))}>{schoolFocus}</Button>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1">
        <h3 className="mr-auto font-medium">{tab === "trainer" ? "Available to Learn" : "Preview"} · {slots.length}</h3>
        {tab === "trainer" ? (
          <>
            <Button size="sm" onClick={() => add("frost")}><Plus />Frost Slot</Button>
            <Button size="sm" onClick={() => add("fire")}><Plus />Fire Slot</Button>
          </>
        ) : <Button size="sm" onClick={() => add(tab)}><Plus />Add Slot</Button>}
      </div>
      <VirtualList key={tab} items={slots} getKey={s => s.id} renderItem={row} estimateSize={160}
        scrollRef={list} className="h-[clamp(11rem,36vh,30rem)] pr-1"
        empty={<span className="text-fg-muted">Add a slot to begin.</span>} />
      {tab === "trainer" && (
        <label className="block text-fg-muted">Visit dialogue
          <Textarea className="mt-1 min-h-14 text-fg" rows={2} value={visit.dialoguePlaceholder}
            onChange={e => setVisit(updateTrainerHeader(visit, { dialoguePlaceholder: e.target.value }))} />
        </label>
      )}
      <footer className="sticky bottom-0 bg-panel">
        <Button className="w-full" variant="primary" disabled={!onOpenInStudio}
          onClick={() => onOpenInStudio?.(tab === "trainer" ? trainerVisitToUiDoc(visit) : spellSchoolToUiDoc(tab, slots))}>
          <LayoutGrid />Open in UI Studio
        </Button>
      </footer>
    </section>
  );
}
