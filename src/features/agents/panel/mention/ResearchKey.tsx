"use client";
/**
 * 📎 NOTEAT (J, 7 Dec 21:17: "this is how i want controls to work from the control panel, I want a research button as
 * well"): Research, beside Iterations. A press puts a research chip at the caret of the prompt or note J is typing in
 * (the last box he typed in, else the coordinator's line); a second press takes it out. On Send the chip becomes the
 * ask for a research chat on that message (inlineTokens' RESEARCH_ASK), which the coordinator turns into a brief.
 * It also holds the page's one `@` list (MentionMenu), since the C-Panel's keys are on every Builder page that has prompts.
 */
import * as React from "react";
import { setResearch, tokensIn } from "../inlineTokens";
import { changeBox, targetBox, watchPromptFocus } from "./focus";
import { MentionMenu } from "./MentionMenu";
import { ResearchGlyph } from "./TokenChip";

const hasResearch = (el: HTMLTextAreaElement | null) => !!el && tokensIn(el.value).some((t) => t.kind === "research");

export function ResearchKey({ tone, ink, edge }: { tone: string; ink: string; edge: string }) {
  const [on, setOn] = React.useState(false);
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
    const want = !hasResearch(box);
    changeBox(box, (text, caret) => setResearch(text, caret, want));
    setOn(hasResearch(box));
  };
  return (
    <>
      <button type="button" data-noteat-research={on ? "on" : "off"} aria-pressed={on}
        title={on ? "Research: on in the box you are typing in. Send asks the coordinator to start a research chat on it. Press to take it out." : "Research: puts a research chip where you are typing; Send asks the coordinator to start a research chat on those words"}
        onPointerDown={(e) => e.preventDefault()}
        onClick={press}
        style={{ display: "inline-flex", alignItems: "center", gap: 4, height: 26, padding: "0 9px", borderRadius: 7, fontSize: 11.5, fontWeight: 800, color: on ? "#04121c" : ink, textShadow: on ? "none" : edge, background: on ? tone : "transparent", border: `1px solid ${on ? tone : "rgba(255,255,255,.22)"}`, cursor: "pointer" }}>
        <ResearchGlyph />Research
      </button>
      <MentionMenu />
    </>
  );
}
