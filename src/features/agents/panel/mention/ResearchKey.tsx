"use client";
/**
 * 📎 NOTEAT (J, 7 Dec 21:17: "this is how i want controls to work from the control panel, I want a research button as
 * well"): Research, beside Iterations. A press puts a research chip at the caret of the prompt or note J is typing in
 * (the last box he typed in, else the coordinator's line); a second press takes it out. On Send the chip becomes the
 * ask for a research chat on that message (inlineTokens' RESEARCH_ASK), which the coordinator turns into a brief.
 * It also holds the page's one `@` list (MentionMenu), since the C-Panel's keys are on every Builder page that has prompts.
 *
 * 🪭 KEYFAN (J, 11 Dec 23:52: "when i click research it should slide out its options to its emmediate neighboring icons"):
 * the press that puts the chip in also slides out who does it, Gemini or Claude (`keyfan/KeyFan`). With the choices
 * out, a second press takes Research off; shut, a press on a lit key only opens them again.
 */
import * as React from "react";
import { KeyFan, setMaker } from "../../keyfan/KeyFan";
import { setResearch, tokensIn } from "../inlineTokens";
import { changeBox, targetBox, watchPromptFocus } from "./focus";
import { MentionMenu } from "./MentionMenu";
import { ResearchGlyph } from "./TokenChip";
import { cellStyle } from "../LineGrid";

const hasResearch = (el: HTMLTextAreaElement | null) => !!el && tokensIn(el.value).some((t) => t.kind === "research");

/**
 * 🎛 CPANELBAR (J, 8 Dec 02:19: "I need a reasearch button here in the coordiantor grid too to research based on the prompt
 * im writing before i go to the next prompt"): `square` draws it as one of the line grid's squares (cyan), glyph only;
 * the `@` list stays with the full key.
 */
export function ResearchKey({ tone, ink, edge, square = 0 }: { tone: string; ink: string; edge: string; square?: number }) {
  const [on, setOn] = React.useState(false);
  const [out, setOut] = React.useState(false);
  const key = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    watchPromptFocus();
    const look = () => setOn(hasResearch(targetBox()));
    document.addEventListener("input", look);
    document.addEventListener("focusin", look);
    return () => { document.removeEventListener("input", look); document.removeEventListener("focusin", look); };
  }, []);
  const press = () => {
    const box = targetBox();
    if (!box) return;
    if (!hasResearch(box)) { changeBox(box, (text, caret) => setResearch(text, caret, true)); setOut(hasResearch(box)); }
    else if (out) { setMaker("research", null); setOut(false); }
    else setOut(true);
    setOn(hasResearch(box));
  };
  const fan = out ? <KeyFan kind="research" anchor={key} onShut={() => setOut(false)} /> : null;
  if (square) {
    return (
      <>
      <button ref={key} type="button" data-noteat-research={on ? "on" : "off"} data-research-square="" aria-pressed={on} aria-expanded={out}
        aria-label={on ? "Research: on in the box you are typing in; press to pick who does it, press again to take it out" : "Research: ask for a paged research report on the words you are typing"}
        title={on ? "Research: on. Send asks for a research report on these words, several paper pages you flip through. Press to pick who does it; press again to take it out." : "Research: puts a research chip where you are typing; Send asks for a report of several paper pages on those words"}
        onPointerDown={(e) => e.preventDefault()} onClick={press} style={cellStyle("research", square, on)}>
        <ResearchGlyph w={square - 4} h={Math.round((square - 4) * 0.86)} />
      </button>
      {fan}
      </>
    );
  }
  return (
    <>
      <button ref={key} type="button" data-noteat-research={on ? "on" : "off"} aria-pressed={on} aria-expanded={out}
        title={on ? "Research: on in the box you are typing in. Send asks the coordinator to start a research chat on it. Press to pick who does it; press again to take it out." : "Research: puts a research chip where you are typing; Send asks the coordinator to start a research chat on those words"}
        onPointerDown={(e) => e.preventDefault()}
        onClick={press}
        style={{ display: "inline-flex", alignItems: "center", gap: 4, height: 26, padding: "0 9px", borderRadius: 7, fontSize: 11.5, fontWeight: 800, color: on ? "#04121c" : ink, textShadow: on ? "none" : edge, background: on ? tone : "transparent", border: `1px solid ${on ? tone : "rgba(255,255,255,.22)"}`, cursor: "pointer" }}>
        <ResearchGlyph />Research
      </button>
      {fan}
      <MentionMenu />
    </>
  );
}
