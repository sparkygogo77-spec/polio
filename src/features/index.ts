/**
 * Feature module list. Order matters for nav ordering ties and route
 * precedence (first match wins among equally specific routes).
 *
 * Agents: `npm run new:feature <id>` appends a module here automatically.
 */
import type { FeatureModule } from "@/core/types";
import { account } from "./account";
import { agents } from "./agents";
import { audit } from "./audit";
import { bench } from "./bench";
import { builds } from "./builds";
import { choices } from "./choices";
import { mobmaker } from "./mobmaker";
import { sizechart } from "./sizechart";
import { keys } from "./keys";
import { markup } from "./markup";
import { pasteup } from "./pasteup";
import { models } from "./models";
import { showcase } from "./showcase";
import { helix } from "./helix";
import { drawpad } from "./drawpad";
import { folio } from "./folio";
import { loadout } from "./loadout";
import { studio } from "./studio";
import { tour } from "./tour";
import { tweets } from "./tweets";
import { whatsnew } from "./whatsnew";
import { research } from "./research";
import { liveRenders } from "./agents/renders";
import { studioLive } from "./studiolive";
import { genfeed } from "./agents/gen";
import { sound } from "./sound";
import { fplab } from "./fplab";
import { testbox } from "./testbox";
import { usage } from "./usage";
import { samples } from "./samples";
import { skins } from "./skins";
import { anatomy } from "./anatomy";
import { ocmap } from "./ocmap";
import { learning } from "./learning";
import { faults } from "./faults";
import { heart } from "./heart";
import { circuits } from "./circuits";
import { vehicles } from "./vehicles";
import { systemsHost } from "./systemsHost";

export const modules: FeatureModule[] = [builds, studio, showcase, tweets, keys, account, tour, whatsnew, agents, markup, drawpad, pasteup, audit, models, bench, choices, research, learning, systemsHost, anatomy, ocmap, faults, heart, circuits, vehicles, liveRenders, studioLive, genfeed, sound, fplab, mobmaker, sizechart, helix, folio, loadout, testbox, usage, samples, skins];
