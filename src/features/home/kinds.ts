"use client";
/**
 * 🏠 HOMEPAGE: the five things J makes from scratch and the first steps to each (his "pathways of how to start").
 * Every step is one press that does the thing (an existing Builder action), never a page of instructions.
 */
import { registry } from "@/core/registry";
import type { ActionContext } from "@/core/types";
import { addFloating, focusFloating } from "@/features/models/float/store";
import { useStudio } from "@/features/studio/board/store";
import { openDock, useAgents } from "@/features/agents/store";
import { useBuilds } from "@/features/builds/store";
import { leaveHome } from "./store";
import { useFiles } from "@/features/agents/coordpanel/files/store";

/** `more`: past the first steps (the pathway); the layouts that show every option show these too. */
export type Step = { id: string; label: string; hint: string; run: (ctx: ActionContext) => void; more?: true };
export type Kind = { id: string; label: string; colour: string; summary: string; steps: Step[] };

const command = (id: string) => (ctx: ActionContext) => { void registry.commands.find((c) => c.id === id)?.run(ctx); };

/** The one place to type (the terminal line): it takes the caret with a start already written. */
export function sayInLine(start: string, tries = 30): boolean {
  const line = document.querySelector<HTMLTextAreaElement>("textarea[data-terminal-line]") ?? document.querySelector<HTMLTextAreaElement>("textarea[data-void-text-input]");
  if (!line) {
    /* The line lives in the C-Panel: shut, it opens, and the caret follows once the line is drawn. */
    if (tries === 30 && !useAgents.getState().open) openDock();
    if (tries > 0) window.setTimeout(() => sayInLine(start, tries - 1), 100);
    return false;
  }
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  set?.call(line, start);
  line.dispatchEvent(new Event("input", { bubbles: true }));
  line.focus();
  line.setSelectionRange(start.length, start.length);
  return true;
}

/** A .glb or .gltf from this PC: it floats on the board and stands alone in view. */
function pickModel() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".glb,.gltf";
  input.onchange = () => {
    const f = input.files?.[0];
    if (!f) return;
    leaveHome(() => {
      const id = addFloating([{ name: f.name.replace(/\.(glb|gltf)$/i, ""), files: [f] }], { x: 300, y: 260 }, null)[0];
      if (id) focusFloating(id);
    });
  };
  input.click();
}

export const ask = (start: string) => () => leaveHome(() => { window.setTimeout(() => sayInLine(start), 0); });
/** A new build of that kind, open on the board. */
const newKind = (kind: "interface" | "button") => () => leaveHome(() => { focusFloating(null); const id = useBuilds.getState().createKind(kind); void useBuilds.getState().open(id); });
const onBoard = (fn: (ctx: ActionContext) => void) => (ctx: ActionContext) => leaveHome(() => { focusFloating(null); fn(ctx); });

export const KINDS: Kind[] = [
  {
    id: "graphics", label: "Graphics", colour: "#ff5fd2", summary: "A picture, an icon set, an Interface screen.",
    steps: [
      { id: "draw", label: "Draw a space", hint: "Draw its outline on the board", run: onBoard(command("studio.drawSpace")) },
      { id: "idea", label: "Drop an idea", hint: "A box to fill on the board", run: onBoard(command("studio.newIdea")) },
      { id: "ask", label: "Describe it", hint: "Say it in the line; a chat draws it", run: ask("Make me a graphic: ") },
      { id: "interface", label: "New Interface", hint: "A screen of its own to draw on", run: newKind("interface"), more: true },
      { id: "pen", label: "Pen", hint: "Draw freehand on the board", run: onBoard(() => useStudio.getState().setTool("pen")), more: true },
    ],
  },
  {
    id: "sites", label: "Sites", colour: "#38d6ff", summary: "A whole website, blank or brought in.",
    steps: [
      { id: "blank", label: "Start blank", hint: "A new site on a sample page", run: (ctx) => leaveHome(() => { focusFloating(null); command("builds.new")(ctx); }) },
      { id: "bring", label: "Bring one in", hint: "From a GitHub repository", run: command("studio.bringRepo") },
      { id: "ask", label: "Describe it", hint: "Say it in the line; a chat builds it", run: ask("Make me a site: ") },
      { id: "capture", label: "Import by address", hint: "Paste an address; every part editable", run: onBoard(() => window.dispatchEvent(new Event("studio:capture-site"))), more: true },
      { id: "all", label: "All your sites", hint: "Every site this browser holds", run: (ctx) => ctx.navigate("/builds"), more: true },
    ],
  },
  {
    id: "models", label: "Models", colour: "#ffb454", summary: "A 3D model to turn, mark up and play.",
    steps: [
      { id: "file", label: "Open a model file", hint: ".glb or .gltf from this PC", run: () => pickModel() },
      { id: "list", label: "Your model list", hint: "Every model you have", run: (ctx) => { useFiles.setState({ open: true }); ctx.navigate("/builder"); } },
      { id: "ask", label: "Describe it", hint: "Say it in the line; a modeller makes it", run: ask("Make me a model: ") },
    ],
  },
  {
    id: "animations", label: "Animations", colour: "#7dff8a", summary: "A part that moves, or a model take.",
    steps: [
      { id: "part", label: "Move a part", hint: "Pick a part; its Motion tab", run: onBoard(() => useStudio.getState().want({ panel: "motion" })) },
      { id: "take", label: "Open a take", hint: "A model's move, to play and scrub", run: () => pickModel() },
      { id: "ask", label: "Describe it", hint: "Say it in the line; a chat animates it", run: ask("Make me an animation: ") },
    ],
  },
  {
    id: "anything", label: "Anything", colour: "#b28cff", summary: "Say what it is; it gets made.",
    steps: [
      { id: "ask", label: "Say it", hint: "The line takes it to a chat", run: ask("") },
      { id: "idea", label: "Drop an idea", hint: "An orb to place and stretch", run: onBoard(command("studio.newIdea")) },
      { id: "button", label: "New Button", hint: "One button, built on its own", run: newKind("button"), more: true },
    ],
  },
];
