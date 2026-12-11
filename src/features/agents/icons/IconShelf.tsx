"use client";
/**
 * ♊ NEONFIX (J, 10 Dec 2026 03:41: "make icons apart of a art library … change it out for other icons of that choice or
 * generate a new round of icons through neon … when i select one i should get other variations and the variation i
 * choose should become the representative one in my library of icons/emojis from now on").
 *
 * The Library's Icons tab (beside Models, in the space right of the C-Panel):
 *
 *   left    every icon in the library, each as it is drawn now (its representative); ♊ NEONFIX2: in three groups
 *           (the panel's head, the model marks, the line's keys), the list scrolling in its own column
 *   right   the options for the one picked: as shipped, every drawn icon (a round from Gemini lands here), emoji
 *   under   the option picked in six variations; a press on one makes it the representative, everywhere, from now on
 *   top     "New round from Gemini" puts the ask in the coordinator's line for J to send
 */
import * as React from "react";
import { ALL_BUILT as BUILT } from "./built";
import { OptionIcon, chooseIcon, startIconLibrary, useIconLibrary } from "./chosen";
import { GROUPS, SLOTS, VARIANTS, optionsFor, roundWords, shownFor, type SlotId } from "./iconRules";
import { geminiToken, insertAt } from "../panel/inlineTokens";
import { ShapeEditor } from "./ShapeEditor";
import { changeBox } from "../panel/mention/focus";

const INK = "#f6f1ff", DIM = "#a9b6c8", TONE = "#31e3d2", GEM = "#5b8cff";
const SANS = "Inter, system-ui, sans-serif";
const tile = (on: boolean, tone = TONE): React.CSSProperties => ({ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, padding: 6, borderRadius: 10, cursor: "pointer", color: INK, background: on ? `${tone}2e` : "rgba(8,6,18,.6)", border: `1.5px solid ${on ? tone : "rgba(255,255,255,.16)"}`, fontFamily: SANS });

export function IconShelf() {
  React.useEffect(() => startIconLibrary(), []);
  const choices = useIconLibrary((s) => s.choices);
  const index = useIconLibrary((s) => s.index);
  const shapes = useIconLibrary((s) => s.shapes);
  const [slot, setSlot] = React.useState<SlotId>("files");
  const now = shownFor(slot, choices, index);
  /* The option being looked at: a press on one shows its variations; nothing is kept until a variation is pressed. */
  const [looking, setLooking] = React.useState<string | null>(null);
  React.useEffect(() => setLooking(null), [slot]);
  const options = React.useMemo(() => optionsFor(slot, index), [slot, index]);
  const at = options.find((o) => o.id === looking) ?? now.option;
  const [said, setSaid] = React.useState("");
  const Built = BUILT[slot];
  const name = SLOTS.find((s) => s.id === slot)!.name;

  const askRound = () => {
    /* The coordinator's own line (the panel's bottom box): the chip and the words go in for J to read and send. */
    const box = document.querySelector<HTMLTextAreaElement>("textarea[data-terminal-line]") ?? document.querySelector<HTMLTextAreaElement>("textarea[data-void-text-input]");
    if (!box) { setSaid("Open the coordinator's panel first: the ask goes in its line."); return; }
    const words = `${geminiToken("icons")} ${roundWords(slot)}`;
    if (box.value.includes(words)) { setSaid("Already in the coordinator's line: press Send there."); box.focus(); return; }
    changeBox(box, (text) => insertAt(text, text.length, words));
    setSaid("It is in the coordinator's line: add what you want and press Send. The new icons land here.");
  };

  return (
    <div data-icon-shelf="" data-icon-shelf-slot={slot} className="flex min-h-0 flex-1" style={{ gap: 10, color: INK, fontFamily: SANS }}>
      <nav data-icon-shelf-slots="" aria-label="Your icons" style={{ width: 150, flexShrink: 0, display: "flex", flexDirection: "column", gap: 6, overflowY: "auto", paddingRight: 6, borderRight: "1px solid rgba(255,255,255,.12)" }}>
        {GROUPS.map((g) => (
          <React.Fragment key={g.id}>
          <span data-icon-group={g.id} style={{ flexShrink: 0, marginTop: g.id === "head" ? 0 : 6, fontSize: 10.5, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", color: DIM }}>{g.name}</span>
          {SLOTS.filter((s) => s.group === g.id).map((s) => {
          const r = shownFor(s.id, choices, index);
          return (
            <button key={s.id} type="button" data-icon-slot={s.id} data-icon-slot-shows={r.option.id} data-icon-slot-variant={r.variant} aria-pressed={slot === s.id} title={s.says} onClick={() => setSlot(s.id)}
              style={{ ...tile(slot === s.id), flexShrink: 0, flexDirection: "row", justifyContent: "flex-start", gap: 8, padding: "6px 8px" }}>
              <OptionIcon option={r.option} variant={r.variant} shape={shapes[s.id] ?? null} size={28} Built={BUILT[s.id]} />
              <span style={{ fontSize: 12.5, fontWeight: 800, textAlign: "left" }}>{s.name}</span>
            </button>
          );
          })}
          </React.Fragment>
        ))}
      </nav>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col" style={{ gap: 8 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <b style={{ fontSize: 13 }}>{name}</b>
          <span style={{ fontSize: 11.5, color: DIM }}>Pick an icon, then the variation to keep.</span>
          <span style={{ flex: "1 1 auto" }} />
          <button type="button" data-icon-round="" onClick={askRound} title="Asks the coordinator for a new round of this icon made with Gemini; the new ones show up here to pick"
            style={{ display: "inline-flex", alignItems: "center", gap: 5, height: 26, padding: "0 10px", borderRadius: 999, border: `1px solid ${GEM}`, background: `${GEM}2e`, color: INK, fontSize: 12, fontWeight: 800, cursor: "pointer", fontFamily: SANS }}>
            ✦ New round from Gemini
          </button>
        </div>
        {said ? <div data-icon-said="" role="status" style={{ fontSize: 11.5, color: DIM }}>{said}</div> : null}
        <div data-icon-options={options.length} role="listbox" aria-label={`Options for the ${name} icon`}
          style={{ flex: "1 1 0", minHeight: 90, overflowY: "auto", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))", gridAutoRows: "max-content", gap: 6, alignContent: "start" }}>
          {options.map((o) => (
            <button key={o.id} type="button" role="option" data-icon-option={o.id} aria-selected={at.id === o.id} data-icon-current={now.option.id === o.id ? "" : undefined} title={o.name} onClick={() => setLooking(o.id)} style={tile(at.id === o.id)}>
              <OptionIcon option={o} variant="plain" size={40} Built={Built} />
              <span style={{ maxWidth: "100%", fontSize: 10.5, color: now.option.id === o.id ? TONE : DIM, fontWeight: now.option.id === o.id ? 800 : 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{now.option.id === o.id ? "in use" : o.kind === "built" ? "as shipped" : o.kind === "emoji" ? "emoji" : o.name}</span>
            </button>
          ))}
        </div>
        <div data-icon-variants={at.id} style={{ flex: "0 0 auto", display: "flex", flexDirection: "column", gap: 6, paddingTop: 8, borderTop: "1px solid rgba(255,255,255,.12)" }}>
          <span style={{ fontSize: 11.5, color: DIM }}>Variations of <b style={{ color: INK }}>{at.kind === "built" ? "the shipped icon" : at.name}</b>: press one to make it your {name} icon from now on.</span>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${VARIANTS.length}, minmax(0, 1fr))`, gap: 6 }}>
            {VARIANTS.map((v) => {
              const on = now.option.id === at.id && now.variant === v.id;
              return (
                <button key={v.id} type="button" data-icon-variant-pick={v.id} aria-pressed={on} title={on ? `${v.name}: your ${name} icon now` : `${v.name}: make this your ${name} icon`} onClick={() => { chooseIcon(slot, at.id, v.id); setSaid(""); }} style={tile(on)}>
                  <OptionIcon option={at} variant={v.id} size={44} Built={Built} />
                  <span style={{ fontSize: 10.5, fontWeight: on ? 800 : 600, color: on ? TONE : DIM }}>{on ? "in use" : v.name}</span>
                </button>
              );
            })}
          </div>
        </div>
        {/* 🔷 BOXEDIT: the icon in use, edited as a vector in place: stretch, turn, flip. */}
        <ShapeEditor slot={slot} option={now.option} variant={now.variant} Built={Built} name={name} />
      </div>
    </div>
  );
}
