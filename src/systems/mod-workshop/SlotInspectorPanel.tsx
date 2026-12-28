"use client";

import React, { useMemo, useState } from "react";
import type {
  BuildPreset,
  BuildSelections,
  ModOption,
  ModSlot,
  ModSlotId,
  ModdableItemPack,
  TuningKnobSpec,
} from "./types";

/**
 * Left-hand panel of the Modification Workshop: pick a vehicle, pick a ready-made build,
 * find a part by typing what you want in plain words, click a card to swap it, then
 * fine-tune by hand. No Three.js, no Builder imports: everything arrives through props.
 */
export interface SlotInspectorPanelProps {
  /** Every vehicle the workshop can open (drives the switcher). */
  packs: readonly ModdableItemPack[];
  /** The vehicle on the lift right now. */
  pack: ModdableItemPack;
  selections: BuildSelections;
  activeSlotId: ModSlotId | null;
  compareStock: boolean;
  onSelectPack: (packId: string) => void;
  onSelectSlot: (slotId: ModSlotId) => void;
  onSelectOption: (slotId: ModSlotId, optionId: string) => void;
  onTune: (knobId: string, value: number) => void;
  onApplyPreset: (preset: BuildPreset) => void;
  /** Put one slot back to its stock part and its knobs back to their starting values. */
  onResetSlot: (slotId: ModSlotId) => void;
  onToggleCompareStock: (next: boolean) => void;
  className?: string;
}

const PRESET_LIMIT = 4;

function stopWheel(e: React.WheelEvent) {
  e.stopPropagation();
}

function signedLb(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  if (rounded === 0) return "same weight";
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded)} lb`;
}

function deltaTone(value: number): string {
  if (Math.abs(value) < 0.05) return "text-slate-400";
  return value > 0 ? "text-amber-300" : "text-emerald-300";
}

function fittedOptionId(slot: ModSlot, selections: BuildSelections): string {
  return selections.slots[slot.id] ?? slot.defaultOptionId;
}

function findOption(slot: ModSlot, optionId: string): ModOption | undefined {
  return slot.options.find((o) => o.id === optionId);
}

function knobValue(knob: TuningKnobSpec, selections: BuildSelections): number {
  const v = selections.tuning[knob.id];
  return typeof v === "number" && Number.isFinite(v) ? v : knob.defaultValue;
}

function formatKnob(knob: TuningKnobSpec, value: number): string {
  const decimals = knob.step >= 1 ? 0 : knob.step >= 0.1 ? 1 : 2;
  return `${value.toFixed(decimals)}${knob.unit ? ` ${knob.unit}` : ""}`;
}

function slotIsChanged(slot: ModSlot, selections: BuildSelections): boolean {
  if (fittedOptionId(slot, selections) !== slot.defaultOptionId) return true;
  return (slot.knobs ?? []).some((k) => Math.abs(knobValue(k, selections) - k.defaultValue) > k.step / 2);
}

function presetIsActive(preset: BuildPreset, pack: ModdableItemPack, selections: BuildSelections): boolean {
  return pack.slots.every((slot) => {
    const want = preset.selections[slot.id] ?? slot.defaultOptionId;
    return fittedOptionId(slot, selections) === want;
  });
}

function matches(query: string, ...fields: (string | undefined)[]): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = fields.filter(Boolean).join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
}

function PartCard(props: {
  slot: ModSlot;
  option: ModOption;
  fitted: ModOption | undefined;
  stock: ModOption | undefined;
  compareStock: boolean;
  accent: string;
  onPick: () => void;
}) {
  const { slot, option, fitted, stock, compareStock, accent, onPick } = props;
  const isFitted = fitted?.id === option.id;
  const isStock = option.id === slot.defaultOptionId;
  const base = compareStock ? stock : fitted;
  const baseName = compareStock ? "stock" : "what's fitted";
  const massDelta = option.massDeltaLb - (base?.massDeltaLb ?? 0);
  const hasUnsprung = option.unsprungDeltaLb !== undefined || base?.unsprungDeltaLb !== undefined;
  const unsprungDelta = (option.unsprungDeltaLb ?? 0) - (base?.unsprungDeltaLb ?? 0);
  const isBaseline = base?.id === option.id;

  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={isFitted}
      title={isFitted ? "Fitted now" : `Click to fit ${option.name}`}
      className={`group w-full rounded-xl border p-3 text-left transition duration-100 active:translate-y-px active:scale-[0.99] ${
        isFitted
          ? "border-transparent bg-slate-800/90"
          : "border-slate-700/70 bg-slate-900/70 hover:border-slate-500 hover:bg-slate-800/70"
      }`}
      style={isFitted ? { boxShadow: `0 0 0 2px ${accent}` } : undefined}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-white">{option.name}</div>
          {option.costEstimateUsd !== undefined && (
            <div className="text-[11px] text-slate-500">
              about ${Math.round(option.costEstimateUsd).toLocaleString("en-US")}
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {isStock && (
            <span className="rounded-full border border-slate-600 px-2 py-0.5 text-[10px] font-medium text-slate-300">
              Stock
            </span>
          )}
          {isFitted ? (
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-slate-950"
              style={{ backgroundColor: accent }}
            >
              Fitted
            </span>
          ) : (
            <span className="rounded-full bg-slate-700/70 px-2 py-0.5 text-[10px] font-medium text-slate-200 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
              Click to fit
            </span>
          )}
        </div>
      </div>

      <dl className="mt-2 space-y-1.5 text-xs leading-snug">
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-emerald-300/90">What you feel</dt>
          <dd className="text-slate-200">{option.plainSummary}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-amber-300/90">The catch</dt>
          <dd className="text-slate-300">{option.tradeoff}</dd>
        </div>
      </dl>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-slate-700/60 pt-2 text-[11px]">
        {isBaseline ? (
          <span className="text-slate-500">
            {compareStock ? "This is the stock part" : "This is what's fitted"}
          </span>
        ) : (
          <>
            <span className={deltaTone(massDelta)}>
              Weight: {signedLb(massDelta)}
              <span className="text-slate-500"> vs {baseName}</span>
            </span>
            {hasUnsprung && (
              <span
                className={deltaTone(unsprungDelta)}
                title="Weight that bounces with the wheel instead of riding on the springs. Less of it means the tyre follows bumps better."
              >
                At the wheels: {signedLb(unsprungDelta)}
              </span>
            )}
          </>
        )}
      </div>
    </button>
  );
}

function KnobRow(props: {
  knob: TuningKnobSpec;
  value: number;
  accent: string;
  onTune: (knobId: string, value: number) => void;
}) {
  const { knob, value, accent, onTune } = props;
  const moved = Math.abs(value - knob.defaultValue) > knob.step / 2;
  return (
    <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={`mw-knob-${knob.id}`} className="text-xs font-semibold text-white">
          {knob.label}
        </label>
        <div className="flex items-center gap-2">
          <span className="text-xs tabular-nums text-slate-200">{formatKnob(knob, value)}</span>
          {moved && (
            <button
              type="button"
              onClick={() => onTune(knob.id, knob.defaultValue)}
              className="rounded-md border border-slate-600 px-1.5 py-0.5 text-[10px] text-slate-300 transition hover:border-slate-400 hover:text-white active:translate-y-px"
              title={`Back to ${formatKnob(knob, knob.defaultValue)}`}
            >
              Undo
            </button>
          )}
        </div>
      </div>
      <input
        id={`mw-knob-${knob.id}`}
        type="range"
        min={knob.min}
        max={knob.max}
        step={knob.step}
        value={value}
        onChange={(e) => onTune(knob.id, Number(e.target.value))}
        className="mt-2 h-2 w-full cursor-pointer"
        style={{ accentColor: accent }}
      />
      <div className="flex justify-between text-[10px] text-slate-400">
        <span>{knob.lowLabel}</span>
        <span>{knob.highLabel}</span>
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-slate-400">{knob.plainTip}</p>
    </div>
  );
}

export function SlotInspectorPanel(props: SlotInspectorPanelProps) {
  const {
    packs,
    pack,
    selections,
    activeSlotId,
    compareStock,
    onSelectPack,
    onSelectSlot,
    onSelectOption,
    onTune,
    onApplyPreset,
    onResetSlot,
    onToggleCompareStock,
    className,
  } = props;

  const [query, setQuery] = useState("");
  const trimmed = query.trim();

  const activeSlot: ModSlot | undefined =
    pack.slots.find((s) => s.id === activeSlotId) ?? pack.slots[0];

  /** Search looks through every slot at once, so you never need to know which tab a part lives under. */
  const searchHits = useMemo(() => {
    if (!trimmed) return [];
    const hits: { slot: ModSlot; options: ModOption[] }[] = [];
    for (const slot of pack.slots) {
      const slotHit = matches(trimmed, slot.label, slot.group, slot.plainWhatItDoes);
      const options = slot.options.filter(
        (o) => slotHit || matches(trimmed, o.name, o.shortName, o.plainSummary, o.tradeoff),
      );
      if (options.length > 0) hits.push({ slot, options });
    }
    return hits;
  }, [trimmed, pack.slots]);

  const presets = pack.presets.slice(0, PRESET_LIMIT);
  const changedCount = pack.slots.filter((s) => slotIsChanged(s, selections)).length;

  const renderCards = (slot: ModSlot, options: readonly ModOption[]) => {
    const fitted = findOption(slot, fittedOptionId(slot, selections));
    const stock = findOption(slot, slot.defaultOptionId);
    return options.map((option) => (
      <PartCard
        key={option.id}
        slot={slot}
        option={option}
        fitted={fitted}
        stock={stock}
        compareStock={compareStock}
        accent={pack.accent}
        onPick={() => {
          onSelectSlot(slot.id);
          onSelectOption(slot.id, option.id);
        }}
      />
    ));
  };

  return (
    <aside
      className={`flex h-full min-h-0 w-full flex-col bg-[#0b101d] text-slate-200 ${className ?? ""}`}
      aria-label="Parts and tuning"
    >
      {/* Vehicle switcher */}
      <div className="shrink-0 border-b border-slate-800 p-3">
        <div
          className="flex gap-1.5 overflow-x-auto pb-1"
          onWheel={stopWheel}
          role="tablist"
          aria-label="Choose what to work on"
        >
          {packs.map((p) => {
            const on = p.id === pack.id;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => onSelectPack(p.id)}
                className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-left transition active:translate-y-px ${
                  on
                    ? "border-transparent bg-slate-800 text-white"
                    : "border-slate-700/70 bg-slate-900/60 text-slate-300 hover:border-slate-500 hover:text-white"
                }`}
                style={on ? { boxShadow: `inset 0 -2px 0 ${p.accent}` } : undefined}
              >
                <div className="text-xs font-semibold leading-tight">{p.name}</div>
                <div className="text-[10px] leading-tight text-slate-400">{p.yearLabel}</div>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] leading-snug text-slate-400">{pack.plainPitch}</p>
      </div>

      {/* Ready-made builds */}
      {presets.length > 0 && (
        <div className="shrink-0 border-b border-slate-800 p-3">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Start from a ready-made build
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {presets.map((preset) => {
              const on = presetIsActive(preset, pack, selections);
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onApplyPreset(preset)}
                  className={`rounded-lg border px-2.5 py-2 text-left transition active:translate-y-px active:scale-[0.99] ${
                    on
                      ? "border-transparent bg-slate-800 text-white"
                      : "border-slate-700/70 bg-slate-900/60 hover:border-slate-500 hover:bg-slate-800/70"
                  }`}
                  style={on ? { boxShadow: `0 0 0 2px ${pack.accent}` } : undefined}
                >
                  <div className="text-xs font-semibold text-white">{preset.name}</div>
                  <div className="mt-0.5 text-[10px] leading-snug text-slate-400">{preset.tagline}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Search + compare */}
      <div className="shrink-0 space-y-2 border-b border-slate-800 p-3">
        <div className="relative">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Say what you want: stops harder, more grip, louder…"
            aria-label="Find a part in plain words"
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 pr-14 text-xs text-white placeholder:text-slate-500 focus:border-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-[10px] text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              Clear
            </button>
          )}
        </div>
        <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-700/70 bg-slate-900/60 px-3 py-1.5">
          <span className="text-xs text-slate-200">
            Compare against stock
            <span className="block text-[10px] text-slate-400">
              {compareStock
                ? "Weights and charts are measured from the factory setup."
                : "Weights are measured from the part fitted right now."}
            </span>
          </span>
          <input
            type="checkbox"
            role="switch"
            aria-checked={compareStock}
            checked={compareStock}
            onChange={(e) => onToggleCompareStock(e.target.checked)}
            className="h-4 w-4 shrink-0 cursor-pointer"
            style={{ accentColor: pack.accent }}
          />
        </label>
      </div>

      {/* Slot tabs (hidden while searching: search already covers every slot) */}
      {!trimmed && (
        <div
          className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-800 px-3 py-2"
          onWheel={stopWheel}
          role="tablist"
          aria-label="Part of the vehicle"
        >
          {pack.slots.map((slot) => {
            const on = slot.id === activeSlot?.id;
            const changed = slotIsChanged(slot, selections);
            return (
              <button
                key={slot.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => onSelectSlot(slot.id)}
                title={slot.plainWhatItDoes}
                className={`relative shrink-0 rounded-full border px-3 py-1 text-xs transition active:translate-y-px ${
                  on
                    ? "border-transparent font-semibold text-slate-950"
                    : "border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white"
                }`}
                style={on ? { backgroundColor: pack.accent } : undefined}
              >
                {slot.label}
                {changed && (
                  <span
                    className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle"
                    style={{ backgroundColor: on ? "#0f172a" : pack.accent }}
                    aria-label="changed from stock"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Scrollable body */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3" onWheel={stopWheel}>
        {trimmed ? (
          searchHits.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-4 text-center text-xs text-slate-400">
              Nothing matches “{trimmed}”. Try a plainer word, like “grip”, “heat” or “quiet”.
            </div>
          ) : (
            <div className="space-y-4">
              {searchHits.map(({ slot, options }) => (
                <section key={slot.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSlot(slot.id);
                      setQuery("");
                    }}
                    className="mb-1.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-300 hover:text-white"
                    title="Open this part of the vehicle"
                  >
                    {slot.label} <span className="font-normal normal-case text-slate-500">· open</span>
                  </button>
                  <div className="space-y-2">{renderCards(slot, options)}</div>
                </section>
              ))}
            </div>
          )
        ) : activeSlot ? (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wide text-slate-500">{activeSlot.group}</div>
                <div className="text-sm font-semibold text-white">{activeSlot.label}</div>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{activeSlot.plainWhatItDoes}</p>
              </div>
              <button
                type="button"
                onClick={() => onResetSlot(activeSlot.id)}
                disabled={!slotIsChanged(activeSlot, selections)}
                className="shrink-0 rounded-lg border border-slate-600 px-2.5 py-1 text-[11px] text-slate-200 transition hover:border-slate-400 hover:text-white active:translate-y-px disabled:cursor-default disabled:border-slate-800 disabled:text-slate-600"
                title={`Put ${activeSlot.label} back to stock`}
              >
                Reset
              </button>
            </div>

            <div className="space-y-2">{renderCards(activeSlot, activeSlot.options)}</div>

            {activeSlot.knobs && activeSlot.knobs.length > 0 && (
              <section className="space-y-2 pt-1">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Fine-tune by hand
                </div>
                {activeSlot.knobs.map((knob) => (
                  <KnobRow
                    key={knob.id}
                    knob={knob}
                    value={knobValue(knob, selections)}
                    accent={pack.accent}
                    onTune={onTune}
                  />
                ))}
              </section>
            )}
          </div>
        ) : (
          <div className="text-xs text-slate-400">There is nothing to swap here yet.</div>
        )}
      </div>

      <div className="shrink-0 border-t border-slate-800 px-3 py-2 text-[11px] text-slate-400">
        {changedCount === 0
          ? "Everything is stock."
          : `${changedCount} of ${pack.slots.length} areas changed from stock.`}
      </div>
    </aside>
  );
}
