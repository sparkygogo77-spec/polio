"use client";
/**
 * SPELLS AND TRAINERS: craft Frost and Fire spells, learn from three trees, and talk to the villager who teaches each one.
 * Everything is saved in this browser (spellTrainerLayout.ts holds the rules). The slot and trainer-window layouts that go to
 * UI Studio are the last tab.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Flame, LayoutGrid, Plus, Snowflake, Trash2, UserRound, WandSparkles, X } from "lucide-react";
import { Button, Input, Segmented, Slider, Tabs, TabsContent, TabsList, TabsTrigger, Textarea, VirtualList } from "@/core/ui";
import type { UiLayoutDoc } from "./types";
import {
  addSpellSlot, cycleSlotState, removeSpellSlot, reorderSpellSlot, spellSchoolToUiDoc, trainerVisitToUiDoc, updateSpellSlot, updateTrainerHeader, type SpellSlotLayout,
  DUMMY_HP, MAX_SPELLS, SHAPES, SKILLS, STUDENT_KEY, TREES, TREE_IDS, blankSpell, castSpell, learn, lessonCost, lineOf, maxMana, newStudent, rank, readStudent, removeSpell,
  saveSpell, spellNumbers, talk, talkChoices, whyNot, xpNeeded, type CraftedSpell, type SpellShape, type Student, type TreeId,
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

type Change = (next: (s: Student) => Student) => void;
type Props = { onClose: () => void; onOpenInStudio?: (doc: UiLayoutDoc) => void };

function load(): Student { try { return readStudent(localStorage.getItem(STUDENT_KEY)); } catch { return newStudent(); } }

function Bar({ name, now, max, tone }: { name: string; now: number; max: number; tone: string }) {
  return (
    <div role="meter" aria-label={name} aria-valuenow={now} aria-valuemin={0} aria-valuemax={max} className="min-w-20 flex-1 text-small text-fg-muted">
      <div className="flex justify-between gap-2"><span>{name}</span><span className="tabular-nums">{now} / {max}</span></div>
      <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-elevated"><div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.min(100, (now / max) * 100)}%` }} /></div>
    </div>
  );
}

export function SpellTrainerPanel({ onClose, onOpenInStudio }: Props) {
  const [student, setStudent] = useState(load);
  const [teacher, setTeacher] = useState<TreeId>("wizard");
  const kept = useRef(student);
  const change: Change = next => {
    const s = next(kept.current);
    if (s === kept.current) return;
    kept.current = s;
    setStudent(s);
    try { localStorage.setItem(STUDENT_KEY, JSON.stringify(s)); } catch { /* private window: kept for this visit */ }
  };
  /* another tab of the Builder may have practised too */
  useEffect(() => {
    const on = (e: StorageEvent) => { if (e.key === STUDENT_KEY) { kept.current = readStudent(e.newValue); setStudent(kept.current); } };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, []);
  const s = student;
  return (
    <section aria-label="Spells, skills and trainers" data-spell-trainer="" onKeyDown={e => e.stopPropagation()} onKeyUp={e => e.stopPropagation()} onWheel={e => e.stopPropagation()}
      className="pointer-events-auto fixed right-4 top-14 z-[60] flex max-h-[calc(100dvh-5rem)] w-[34rem] max-w-[94vw] flex-col gap-3 overflow-auto overscroll-contain rounded-xl border border-border bg-panel p-3 text-large text-fg shadow-xl">
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Spells, skills &amp; trainers</h2>
        <Button size="icon" variant="ghost" aria-label="Close trainer" onClick={onClose}><X /></Button>
      </header>
      <div data-student="" className="flex flex-wrap items-end gap-3">
        <Bar name={`Level ${s.level}`} now={s.xp} max={xpNeeded(s.level)} tone="bg-accent" />
        <Bar name="Mana" now={s.mana} max={maxMana(s)} tone="bg-sky-400" />
        <span className="text-plain tabular-nums" data-student-points={s.points}><b>{s.points}</b> points</span>
        <span className="text-plain tabular-nums" data-student-coins={s.coins}><b>{s.coins}</b> coins</span>
      </div>
      <Tabs defaultValue="trainer">
        <TabsList className="w-full">
          {[["trainer", "Trainers"], ["craft", "Craft spells"], ["skills", "Skill trees"], ["layouts", "Layouts"]].map(([id, name]) =>
            <TabsTrigger key={id} value={id!} className="flex-1">{name}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="trainer"><Trainer s={s} change={change} tree={teacher} pick={setTeacher} /></TabsContent>
        <TabsContent value="craft"><Craft s={s} change={change} /></TabsContent>
        <TabsContent value="skills"><Trees s={s} change={change} tree={teacher} pick={setTeacher} /></TabsContent>
        <TabsContent value="layouts"><Layouts s={s} change={change} onOpenInStudio={onOpenInStudio} /></TabsContent>
      </Tabs>
    </section>
  );
}

const PickTree = ({ tree, pick }: { tree: TreeId; pick: (t: TreeId) => void }) => (
  <div role="group" aria-label="Teacher" className="flex gap-1">
    {TREE_IDS.map(t => <Button key={t} size="sm" className="flex-1" data-teacher={t} aria-pressed={tree === t} variant={tree === t ? "subtle" : "ghost"} onClick={() => pick(t)}>
      <span aria-hidden>{TREES[t].face}</span>{TREES[t].name}</Button>)}
  </div>
);

function Trainer({ s, change, tree, pick }: { s: Student; change: Change; tree: TreeId; pick: (t: TreeId) => void }) {
  const t = TREES[tree], trust = s.bonds[tree].trust;
  return (
    <div className="space-y-3">
      <PickTree tree={tree} pick={pick} />
      <div role="group" aria-label={`Talking to ${t.teacher}`} data-npc={tree} className="space-y-2 rounded-lg border border-border bg-elevated p-3">
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-lg border border-border bg-panel text-2xl">{t.face}</span>
          <div className="min-w-0 flex-1"><b>{t.teacher}</b><div className="text-plain text-fg-muted">{t.job}</div></div>
          <span className="text-plain text-fg-muted" title="Trust makes lessons cheaper">Trust {trust} of 5</span>
        </div>
        <p aria-live="polite" data-npc-line="" className="min-h-10 leading-relaxed">“{lineOf(s, tree)}”</p>
        <div className="flex flex-col gap-1">
          {talkChoices(s, tree).map(c => (
            <Button key={c.id} size="sm" className="h-auto min-h-7 justify-between whitespace-normal py-1 text-left" data-say={c.id} disabled={!!c.off} onClick={() => change(x => talk(x, tree, c.id))}>
              <span>{c.text}</span>{c.off && <span className="text-small text-fg-muted">{c.off}</span>}</Button>
          ))}
        </div>
      </div>
      <Dummy s={s} />
    </div>
  );
}

const Dummy = ({ s }: { s: Student }) => (
  <div data-dummy="" className="flex items-end gap-3">
    <Bar name="Training dummy" now={s.dummy.hp} max={DUMMY_HP} tone="bg-down" />
    <span className="min-w-28 text-plain text-fg-muted">{[s.dummy.chill && `Slowed ${s.dummy.chill}%`, s.dummy.burn && `Burning ${s.dummy.burn}/s`].filter(Boolean).join(" · ") || "No effects"}</span>
  </div>
);

function Craft({ s, change }: { s: Student; change: Change }) {
  const [draft, setDraft] = useState<CraftedSpell>(() => s.spells[0] ?? blankSpell(s, "frost"));
  const [said, setSaid] = useState("");
  const n = spellNumbers(s, draft), saved = s.spells.find(x => x.id === draft.id), full = !saved && s.spells.length >= MAX_SPELLS, high = n.level > s.level;
  const edit = (p: Partial<CraftedSpell>) => setDraft(d => ({ ...d, ...p }));
  const cast = (id: string) => change(x => { const r = castSpell(x, id); setSaid(r.said); return r.s; });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1">
        {s.spells.map(x => <Button key={x.id} size="sm" data-spell={x.id} aria-pressed={x.id === draft.id} variant={x.id === draft.id ? "subtle" : "outline"} onClick={() => setDraft(x)}>
          {x.school === "frost" ? <Snowflake /> : <Flame />}{x.name}</Button>)}
        <Button size="sm" variant="ghost" data-new-spell="frost" disabled={s.spells.length >= MAX_SPELLS} onClick={() => setDraft(blankSpell(s, "frost"))}><Plus />Frost</Button>
        <Button size="sm" variant="ghost" data-new-spell="fire" disabled={s.spells.length >= MAX_SPELLS} onClick={() => setDraft(blankSpell(s, "fire"))}><Plus />Fire</Button>
      </div>
      <div className="space-y-2 rounded-lg border border-border p-3">
        <Input aria-label="Spell name" maxLength={40} placeholder="Name your spell" value={draft.name} onChange={e => edit({ name: e.target.value })} />
        <Segmented aria-label="School" value={draft.school} onChange={v => edit({ school: v as CraftedSpell["school"] })} options={[{ value: "frost", label: "Frost" }, { value: "fire", label: "Fire" }]} />
        <div role="group" aria-label="Shape" className="flex gap-1">
          {(Object.keys(SHAPES) as SpellShape[]).map(k => <Button key={k} size="sm" className="flex-1" title={SHAPES[k].what} data-shape={k} aria-pressed={draft.shape === k} variant={draft.shape === k ? "subtle" : "ghost"} onClick={() => edit({ shape: k })}>{SHAPES[k].name}</Button>)}
        </div>
        {([["power", "Power"], ["reach", "Reach"], ["hold", "How long it lasts"]] as const).map(([k, name]) => (
          <div key={k}><div className="flex justify-between text-plain text-fg-muted"><span>{name}</span><span className="tabular-nums">{draft[k]} of 5</span></div>
            <Slider aria-label={name} min={1} max={5} step={1} value={[draft[k]]} onValueChange={([v]) => edit({ [k]: v })} /></div>
        ))}
        <p data-spell-numbers="" className="text-plain leading-relaxed">
          Hits for <b>{n.hit}</b>, costs <b>{n.cost}</b> mana, reaches <b>{n.metres} m</b>. {draft.school === "frost" ? <>Slows by <b>{n.effect}%</b></> : <>Burns for <b>{n.effect}</b> a second</>} for <b>{n.lasts} s</b>.
          {high && <span className="text-down"> Needs level {n.level}.</span>}{full && <span className="text-down"> You can keep {MAX_SPELLS} spells.</span>}
        </p>
        <div className="flex gap-1">
          <Button size="sm" variant="primary" data-save-spell="" disabled={high || full} onClick={() => { change(x => saveSpell(x, draft)); setDraft(d => ({ ...d, name: d.name.trim() || `${d.school === "frost" ? "Frost" : "Fire"} ${SHAPES[d.shape].name}` })); }}>{saved ? "Save changes" : "Keep this spell"}</Button>
          <Button size="sm" data-cast-spell="" disabled={!saved || s.mana < spellNumbers(s, saved).cost} onClick={() => cast(draft.id)}><WandSparkles />Cast at the dummy</Button>
          {saved && <Button size="icon" variant="ghost" className="ml-auto hover:text-down" aria-label={`Remove ${saved.name}`} onClick={() => { change(x => removeSpell(x, saved.id)); setDraft(blankSpell(s, draft.school)); }}><Trash2 /></Button>}
        </div>
        <p role="status" className="min-h-4 text-plain text-fg-muted">{said}{saved && s.mana < spellNumbers(s, saved).cost ? " Out of mana: ask Mirelle for a rest." : ""}</p>
      </div>
      <Dummy s={s} />
    </div>
  );
}

function Trees({ s, change, tree, pick }: { s: Student; change: Change; tree: TreeId; pick: (t: TreeId) => void }) {
  return (
    <div className="space-y-3">
      <PickTree tree={tree} pick={pick} />
      {([1, 2, 3] as const).map(tier => (
        <section key={tier} aria-label={`Tier ${tier}`} className="grid grid-cols-2 gap-2">
          {SKILLS.filter(n => n.tree === tree && n.tier === tier).map(n => {
            const have = rank(s, n.id), why = whyNot(s, n.id);
            return (
              <div key={n.id} data-skill={n.id} data-rank={have} className={`flex flex-col gap-1 rounded-lg border p-2 ${have ? "border-accent" : "border-border"} ${why && !have ? "opacity-75" : ""}`}>
                <div className="flex justify-between gap-2"><b>{n.name}</b><span className="tabular-nums text-plain text-fg-muted">{have} of {n.max}</span></div>
                <p className="flex-1 text-plain text-fg-muted">{n.what}</p>
                <Button size="xs" className="h-auto min-h-6 whitespace-normal" disabled={!!why} onClick={() => change(x => learn(x, n.id))}>{why || `Learn · ${lessonCost(s, n.id)} coins`}</Button>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}

/** The slot rows and the trainer window as layouts for UI Studio. */
function Layouts({ s, change, onOpenInStudio }: { s: Student; change: Change; onOpenInStudio?: Props["onOpenInStudio"] }) {
  const [tab, setTab] = useState<typeof tabs[number][0]>("frost");
  const { frost, fire, visit } = s.slots;
  const setVisit = (next: Student["slots"]["visit"]) => change(x => ({ ...x, slots: { ...x.slots, visit: next } }));
  const list = useRef<HTMLDivElement>(null);
  const slots = tab === "trainer" ? visit.slots : tab === "fire" ? fire : frost;

  function save(next: SpellSlotLayout[]) {
    if (tab === "trainer") setVisit({ ...visit, slots: next });
    else change(x => ({ ...x, slots: { ...x.slots, [tab]: next } }));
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
    <div className="space-y-3">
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
    </div>
  );
}
