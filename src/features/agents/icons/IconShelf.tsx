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
 *   right   the options for the one picked: as shipped, Neon's drawings (newest round first), drawn icons, emoji
 *   under   Neon's variations of the option picked, then the six colour treatments; a press on any of them makes it the
 *           representative, everywhere, from now on
 *   top     🎨 NEONICONS: "New round from Neon" sends the round to Neon (Gemini on J's plan, through the Helper:
 *           neonLink.ts); its six drawings land in the options as they come. Picking one of Neon's drawings asks Neon
 *           for six variations of it. "Ask a chat" keeps the old way: the ask in the coordinator's line.
 */
import * as React from "react";
import { ALL_BUILT as BUILT } from "./built";
import { OptionIcon, chooseIcon, startIconLibrary, useIconLibrary } from "./chosen";
import { GROUPS, SLOTS, VARIANTS, optionsFor, roundWords, shownFor, variationsOf, type NeonAsk, type Option, type SlotId } from "./iconRules";
import { askNeon, dropAsk } from "./neonLink";
import { geminiToken, insertAt } from "../panel/inlineTokens";
import { ShapeEditor } from "./ShapeEditor";
import { changeBox } from "../panel/mention/focus";

const INK = "#f6f1ff", DIM = "#a9b6c8", TONE = "#31e3d2", GEM = "#5b8cff", WARN = "#ff9f6b";
const SANS = "Inter, system-ui, sans-serif";
const tile = (on: boolean, tone = TONE): React.CSSProperties => ({ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, padding: 6, borderRadius: 10, cursor: "pointer", color: INK, background: on ? `${tone}2e` : "rgba(8,6,18,.6)", border: `1.5px solid ${on ? tone : "rgba(255,255,255,.16)"}`, fontFamily: SANS });
const pill: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 5, height: 26, padding: "0 10px", borderRadius: 999, border: `1px solid ${GEM}`, background: `${GEM}2e`, color: INK, fontSize: 12, fontWeight: 800, cursor: "pointer", fontFamily: SANS, whiteSpace: "nowrap" };
const label = (t: string, on: boolean, tone = TONE): React.ReactNode => <span style={{ maxWidth: "100%", fontSize: 10.5, color: on ? tone : DIM, fontWeight: on ? 800 : 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t}</span>;

/** A round Neon is still drawing (or could not): one tile, the step it is on, and for a failed one, try again or away. */
function AskTile({ ask, size, again }: { ask: NeonAsk; size: number; again: () => void }) {
  const failed = ask.state === "failed";
  return (
    <div data-icon-neon-ask={ask.run} data-icon-neon-ask-state={ask.state} title={failed ? `Neon could not make it: ${ask.error ?? ""}` : `Neon is drawing${ask.step ? `: ${ask.step}` : ""}`}
      style={{ ...tile(false, failed ? WARN : GEM), cursor: "default", borderStyle: "dashed", borderColor: failed ? WARN : GEM, minHeight: size + 22 }}>
      {failed ? (
        <span style={{ display: "flex", gap: 4 }}>
          <button type="button" data-icon-neon-again="" onClick={again} style={{ ...pill, height: 22, padding: "0 7px", fontSize: 10.5 }}>again</button>
          <button type="button" data-icon-neon-drop="" onClick={() => dropAsk(ask.run)} aria-label="Take it away" style={{ ...pill, height: 22, padding: "0 7px", fontSize: 10.5, borderColor: WARN, background: `${WARN}22` }}>✕</button>
        </span>
      ) : <span aria-hidden style={{ width: size * 0.6, height: size * 0.6, borderRadius: "50%", border: `3px solid ${GEM}55`, borderTopColor: GEM, animation: "spin 1s linear infinite" }} />}
      {label(failed ? "not made" : ask.state === "working" ? (ask.step ? ask.step : "Neon is drawing") : "waiting its turn", false)}
    </div>
  );
}

export function IconShelf() {
  React.useEffect(() => startIconLibrary(), []);
  const choices = useIconLibrary((s) => s.choices);
  const index = useIconLibrary((s) => s.index);
  const neon = useIconLibrary((s) => s.neon);
  const shapes = useIconLibrary((s) => s.shapes);
  const [slot, setSlot] = React.useState<SlotId>("files");
  const now = shownFor(slot, choices, index, neon.icons);
  /* The option being looked at: a press on one shows its variations; nothing is kept until a variation is pressed. */
  const [looking, setLooking] = React.useState<string | null>(null);
  React.useEffect(() => setLooking(null), [slot]);
  const options = React.useMemo(() => optionsFor(slot, index, neon.icons), [slot, index, neon.icons]);
  const at = options.find((o) => o.id === looking) ?? now.option;
  /* The grid shows a round's own drawings; a variation shows there only while it is the icon in use. */
  const listed = options.filter((o) => !(o.kind === "neon" && o.of) || o.id === now.option.id);
  const [said, setSaid] = React.useState("");
  const Built = BUILT[slot];
  const name = SLOTS.find((s) => s.id === slot)!.name;
  const rounds = neon.asks.filter((a) => a.slot === slot && !a.of);
  const vars = at.kind === "neon" ? variationsOf(at.id, neon.icons) : [];
  const varAsks = at.kind === "neon" ? neon.asks.filter((a) => a.of === at.id) : [];

  const round = async (of?: Option | null) => { setSaid("Sending to Neon…"); const r = await askNeon(slot, of); setSaid(r.says); };
  const look = (o: Option) => {
    setLooking(o.id);
    /* J: "when i select one i should get other variations": picking one of Neon's drawings asks Neon for six of it, once. */
    if (o.kind === "neon" && !o.of && !variationsOf(o.id, neon.icons).length && !neon.asks.some((a) => a.of === o.id)) void round(o);
  };
  const askChat = () => {
    /* The coordinator's own line (the panel's bottom box): the chip and the words go in for J to read and send. */
    const box = document.querySelector<HTMLTextAreaElement>("textarea[data-terminal-line]") ?? document.querySelector<HTMLTextAreaElement>("textarea[data-void-text-input]");
    if (!box) { setSaid("Open the coordinator's panel first: the ask goes in its line."); return; }
    const words = `${geminiToken("icons")} ${roundWords(slot)}`;
    if (box.value.includes(words)) { setSaid("Already in the coordinator's line: press Send there."); box.focus(); return; }
    changeBox(box, (text) => insertAt(text, text.length, words));
    setSaid("It is in the coordinator's line: add what you want and press Send. The new icons land here.");
  };
  const keepIt = (o: Option, v: (typeof VARIANTS)[number]["id"]) => { chooseIcon(slot, o.id, v); setSaid(""); };

  return (
    <div data-icon-shelf="" data-icon-shelf-slot={slot} className="flex min-h-0 flex-1" style={{ gap: 10, color: INK, fontFamily: SANS }}>
      <style>{"@keyframes spin{to{transform:rotate(360deg)}}"}</style>
      <nav data-icon-shelf-slots="" aria-label="Your icons" style={{ width: 150, flexShrink: 0, display: "flex", flexDirection: "column", gap: 6, overflowY: "auto", paddingRight: 6, borderRight: "1px solid rgba(255,255,255,.12)" }}>
        {GROUPS.map((g) => (
          <React.Fragment key={g.id}>
          <span data-icon-group={g.id} style={{ flexShrink: 0, marginTop: g.id === "head" ? 0 : 6, fontSize: 10.5, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", color: DIM }}>{g.name}</span>
          {SLOTS.filter((s) => s.group === g.id).map((s) => {
          const r = shownFor(s.id, choices, index, neon.icons);
          const busy = neon.asks.some((a) => a.slot === s.id && a.state !== "failed");
          return (
            <button key={s.id} type="button" data-icon-slot={s.id} data-icon-slot-shows={r.option.id} data-icon-slot-variant={r.variant} aria-pressed={slot === s.id} title={s.says} onClick={() => setSlot(s.id)}
              style={{ ...tile(slot === s.id), flexShrink: 0, flexDirection: "row", justifyContent: "flex-start", gap: 8, padding: "6px 8px" }}>
              <OptionIcon option={r.option} variant={r.variant} shape={shapes[s.id] ?? null} size={28} Built={BUILT[s.id]} />
              <span style={{ fontSize: 12.5, fontWeight: 800, textAlign: "left", flex: "1 1 auto" }}>{s.name}</span>
              {busy ? <span data-icon-slot-busy="" title="Neon is drawing for this icon" aria-hidden style={{ width: 8, height: 8, borderRadius: "50%", background: GEM, boxShadow: `0 0 6px ${GEM}` }} /> : null}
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
          <button type="button" data-icon-round="" onClick={() => void round(null)} title="Neon (Gemini, on your plan, in its Brave window) draws six new icons for this one; they land first in the list below" style={pill}>
            ✦ New round from Neon
          </button>
          <button type="button" data-icon-round-chat="" onClick={askChat} title="Puts the ask in the coordinator's line instead, for a chat to make the round" style={{ ...pill, borderColor: "rgba(255,255,255,.2)", background: "transparent", color: DIM, fontWeight: 700 }}>
            ask a chat
          </button>
        </div>
        {said ? <div data-icon-said="" role="status" style={{ fontSize: 11.5, color: DIM }}>{said}</div> : null}
        <div data-icon-options={listed.length} role="listbox" aria-label={`Options for the ${name} icon`}
          style={{ flex: "1 1 0", minHeight: 90, overflowY: "auto", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))", gridAutoRows: "max-content", gap: 6, alignContent: "start" }}>
          {listed.slice(0, 1).map((o) => <OptionTile key={o.id} o={o} at={at.id} now={now.option.id} Built={Built} onPick={look} />)}
          {rounds.map((a) => <AskTile key={a.run} ask={a} size={40} again={() => { dropAsk(a.run); void round(null); }} />)}
          {listed.slice(1).map((o) => <OptionTile key={o.id} o={o} at={at.id} now={now.option.id} Built={Built} onPick={look} />)}
        </div>
        <div data-icon-variants={at.id} style={{ flex: "0 0 auto", display: "flex", flexDirection: "column", gap: 6, paddingTop: 8, borderTop: "1px solid rgba(255,255,255,.12)" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 11.5, color: DIM }}>Variations of <b style={{ color: INK }}>{at.kind === "built" ? "the shipped icon" : at.name}</b>: press one to make it your {name} icon from now on.</span>
            <span style={{ flex: "1 1 auto" }} />
            <button type="button" data-icon-variations-ask="" onClick={() => void round(at)} title={at.kind === "neon" ? "Neon draws six more takes on this icon" : "Neon draws six icons from this one; they land in the list above"} style={{ ...pill, height: 24, fontSize: 11 }}>
              ✦ {at.kind === "neon" ? (vars.length ? "Six more from Neon" : "Variations from Neon") : "Neon takes on this"}
            </button>
          </div>
          {at.kind === "neon" && (vars.length || varAsks.length) ? (
            <div data-icon-neon-variations={vars.length} style={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(0, 1fr))", gap: 6, maxHeight: 150, overflowY: "auto" }}>
              {varAsks.map((a) => <AskTile key={a.run} ask={a} size={36} again={() => { dropAsk(a.run); void round(at); }} />)}
              {vars.map((v) => {
                const on = now.option.id === v.id;
                return (
                  <button key={v.id} type="button" data-icon-neon-variation={v.id} aria-pressed={on} title={on ? `${v.name}: your ${name} icon now` : `${v.name}: make this your ${name} icon`} onClick={() => keepIt(v, "plain")} style={tile(on)}>
                    <OptionIcon option={v} variant="plain" size={40} Built={Built} />
                    {label(on ? "in use" : `Neon ${v.name.replace(/^.* · variation /, "#")}`, on)}
                  </button>
                );
              })}
            </div>
          ) : null}
          <div data-icon-treatments="" style={{ display: "grid", gridTemplateColumns: `repeat(${VARIANTS.length}, minmax(0, 1fr))`, gap: 6 }}>
            {VARIANTS.map((v) => {
              const on = now.option.id === at.id && now.variant === v.id;
              return (
                <button key={v.id} type="button" data-icon-variant-pick={v.id} aria-pressed={on} title={on ? `${v.name}: your ${name} icon now` : `${v.name}: make this your ${name} icon`} onClick={() => keepIt(at, v.id)} style={{ ...tile(on), padding: 4 }}>
                  <OptionIcon option={at} variant={v.id} size={30} Built={Built} />
                  {label(on ? "in use" : v.name, on)}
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

function OptionTile({ o, at, now, Built, onPick }: { o: Option; at: string; now: string; Built: (typeof BUILT)[SlotId]; onPick: (o: Option) => void }) {
  const inUse = now === o.id;
  return (
    <button type="button" role="option" data-icon-option={o.id} data-icon-option-kind={o.kind} aria-selected={at === o.id} data-icon-current={inUse ? "" : undefined} title={o.name} onClick={() => onPick(o)} style={tile(at === o.id, o.kind === "neon" ? GEM : TONE)}>
      <OptionIcon option={o} variant="plain" size={40} Built={Built} />
      {label(inUse ? "in use" : o.kind === "built" ? "as shipped" : o.kind === "emoji" ? "emoji" : o.kind === "neon" ? `Neon · ${o.name.replace(/^Round /, "")}` : o.name, inUse)}
    </button>
  );
}
