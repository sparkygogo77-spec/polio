/**
 * 🗂 PANE3: every section of the sandbox pane, in order. A new section is a new file in this folder and ONE line here
 * (two lanes adding sections each add their own line). The tab each sits on is the section's own `tab`.
 */
import type { PaneSection } from "./types";
import { worldSection } from "./world";
import { placeSection } from "./place";
import { minimapSection } from "./minimap";
import { modelsSection, creatureSection, takeSection, mindSection, behaviourSection } from "./creature";
import { sensesSection } from "./senses";
import { sightSection } from "./sight";
import { fightsSection } from "./fights";

export const PANE_SECTIONS: PaneSection[] = [
  modelsSection,
  worldSection,
  placeSection,
  minimapSection,
  creatureSection,
  mindSection,
  takeSection,
  sensesSection,
  sightSection,
  behaviourSection,
  fightsSection,
];
