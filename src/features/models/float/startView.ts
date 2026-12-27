/**
 * Starts a floating model's view. A start that fails (no 3D left to give, a file of the viewer that did not come) used to
 * leave an empty box with no words: what was made is put away and one plain line is shown, unless the box has closed.
 */
export const NO_VIEW = "The 3D view could not start. Close this model and open it again.";

export async function startView(work: () => Promise<void>, on: { gone: () => boolean; undo: () => void; say: (words: string) => void }): Promise<void> {
  try { await work(); }
  catch (e) {
    console.error("[models] the view did not start", e);
    /* closed already: the closing put it all away */
    if (on.gone()) return;
    try { on.undo(); } catch (x) { console.error("[models] the view did not clean up", x); }
    on.say(NO_VIEW);
  }
}
