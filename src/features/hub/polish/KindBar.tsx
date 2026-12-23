"use client";
/**
 * 🏠 HUBPOLISH item 2: one icon per kind of thing in the project (lantern, ring, construct, forge, relic, gun, creature, place, experiment),
 * a row of them above the model cards with their counts, and the same icon on each card. A press on either shows only
 * that kind; once a kind is chosen its colours come up (red lantern, green lantern …) to narrow it again. Simple icons
 * from the set we have; 🔣 ICONSETS draws the finals.
 */
import * as React from "react";
import { Anvil, Box, Bug, Building2, CircleDot, Crosshair, FlaskConical, Gem, Lamp, Shapes, X } from "lucide-react";
import { create } from "zustand";
import { COLOURS, KINDS, kindCounts, kindOf, type ThingKind } from "./kinds";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
export const KIND_ICON: Record<ThingKind, typeof Lamp> = { lantern: Lamp, ring: CircleDot, construct: Shapes, forge: Anvil, relic: Gem, gun: Crosshair, creature: Bug, place: Building2, pack: FlaskConical, other: Box };

export const useKindPick = create<{ kind: ThingKind | null; colour: string | null }>(() => ({ kind: null, colour: null }));
export const pickKind = (kind: ThingKind | null, colour: string | null = null) =>
  useKindPick.setState((s) => (s.kind === kind && s.colour === colour ? { kind: null, colour: null } : { kind, colour }));

type Thing = Parameters<typeof kindOf>[0];

export function KindBar({ list, tint }: { list: readonly Thing[]; tint: string }) {
  const pick = useKindPick();
  const counts = React.useMemo(() => kindCounts(list), [list]);
  const chosen = counts.find((c) => c.id === pick.kind);
  const chip = (on: boolean): React.CSSProperties => ({ display: "flex", alignItems: "center", gap: 5, height: 26, padding: "0 10px", borderRadius: 13, cursor: "pointer", border: `1px solid ${on ? tint : EDGE}`, background: on ? `${tint}22` : "transparent", color: on ? INK : DIM, font: `700 12px ${SANS}` });
  if (counts.length < 2) return null;
  return (
    <div data-hub-kinds="" data-kind={pick.kind ?? ""} data-colour={pick.colour ?? ""} style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
      {counts.map((c) => {
        const k = KINDS.find((x) => x.id === c.id)!;
        const Icon = KIND_ICON[c.id];
        return (
          <button key={c.id} type="button" data-hub-kind={c.id} aria-pressed={pick.kind === c.id} title={`Show only the ${k.many.toLowerCase()} (${c.n})`} onClick={() => pickKind(c.id)} className="tactile" style={chip(pick.kind === c.id)}>
            <Icon size={13} />{k.many}<span style={{ color: DIM, fontWeight: 600 }}>{c.n}</span>
          </button>
        );
      })}
      {chosen && chosen.colours.length ? (
        <span data-hub-kind-colours="" style={{ display: "flex", alignItems: "center", gap: 4, paddingLeft: 6, borderLeft: `1px solid ${EDGE}` }}>
          {chosen.colours.map((c) => {
            const col = COLOURS.find((x) => x.id === c.id)!;
            return (
              <button key={c.id} type="button" data-hub-kind-colour={c.id} aria-pressed={pick.colour === c.id} title={`Only ${col.label.toLowerCase()} (${c.n})`} onClick={() => pickKind(chosen.id, pick.colour === c.id ? null : c.id)} className="tactile" style={chip(pick.colour === c.id)}>
                <span style={{ width: 9, height: 9, borderRadius: 5, background: col.hex }} />{col.label}<span style={{ color: DIM, fontWeight: 600 }}>{c.n}</span>
              </button>
            );
          })}
        </span>
      ) : null}
      {pick.kind ? (
        <button type="button" data-hub-kind-clear="" title="Show every kind again" onClick={() => pickKind(null)} className="tactile" style={{ ...chip(false), padding: "0 8px" }}><X size={12} />All</button>
      ) : null}
    </div>
  );
}

/** The kind's icon on a card (its colour as a dot); a press shows only that kind (🗂 MODELFILES: `onPick` opens its folder). */
export function KindBadge({ thing, onPick }: { thing: Thing; onPick?: (kind: ThingKind) => void }) {
  const k = kindOf(thing);
  const Icon = KIND_ICON[k.kind];
  const col = k.colour ? COLOURS.find((c) => c.id === k.colour) : null;
  const label = `${col ? `${col.label} ` : ""}${KINDS.find((x) => x.id === k.kind)!.label.toLowerCase()}`;
  return (
    <button type="button" data-hub-kind-badge={k.kind} data-colour={k.colour ?? ""} title={`${label}: press to show only the ${KINDS.find((x) => x.id === k.kind)!.many.toLowerCase()}${onPick ? " (their folder)" : ""}`} aria-label={`Show only the ${KINDS.find((x) => x.id === k.kind)!.many.toLowerCase()}`}
      onClick={(e) => { e.stopPropagation(); if (onPick) onPick(k.kind); else pickKind(k.kind); }} className="tactile"
      style={{ position: "relative", display: "grid", placeItems: "center", width: 26, height: 24, flex: "none", borderRadius: 7, cursor: "pointer", border: `1px solid ${col ? `${col.hex}88` : EDGE}`, background: "rgba(8,6,20,0.55)", color: col?.hex ?? INK }}>
      <Icon size={13} />
    </button>
  );
}
