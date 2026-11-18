"use client";
/**
 * A NEW SITE IS OFFERED AN IMPORT STRAIGHT AWAY (now in the repo menu only).
 *
 * HIS DESIGN: when he makes a new site he is offered an import at once;
 * once he takes it, the site is locked to that repository; or he declines
 * and makes a new repository for it. This is that offer, across the top
 * of the board of a site with no repository and nothing on it, with the
 * two doors and a way to say not now. Answered once, it does not come
 * back for that site.
 *
 * A third door starts the site from an idea (create system (b),
 * `idea/IdeaDialog.tsx`): a few words, and a first draft in the house style.
 * The dialog stays open over the draft it made, after the offer has gone.
 */
import * as React from "react";
import { startAsked } from "@/features/builds/start";
import { IdeaDialog } from "./idea/IdeaDialog";

export function NewSiteOffer() {
  const [idea, setIdea] = React.useState(false);
  /* Builds' "Start from an idea" makes a blank site and opens the Builder with `?start=idea` (`builds/start.ts`). */
  React.useEffect(() => { if (startAsked("idea")) setIdea(true); }, []);
  const dialog = <IdeaDialog open={idea} onOpenChange={setIdea} />;
  /*
   * QUIET (J, 18 Nov: "only when im in the associated settings"). The bar
   * across the board that said "This site is not on GitHub yet…" is gone:
   * its doors, Bring one in and Make a new one, are the two sections of the
   * repo menu (the GitHub button, `RepoPicker.tsx`), where they matter.
   * Only the idea dialog stays, for Builds' "Start from an idea".
   */
  return dialog;
}
