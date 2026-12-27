/** The anatomy page's keyboard shortcuts, apart from the page so Node tests can run them. */
export type AnatomyKeyAction = "leave-quiz" | "clear-selection" | "search" | "peel-out" | "peel-in" | "reset-view";

type KeyPress = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target: unknown;
};

function isField(target: unknown): boolean {
  const el = target as { tagName?: string; isContentEditable?: boolean } | null;
  return !!el && (el.isContentEditable === true || /^(INPUT|TEXTAREA|SELECT)$/i.test(el.tagName ?? ""));
}

/** What a key does here, or null when it is not ours (typing in a field, a browser shortcut, nothing to clear). */
export function anatomyKeyAction(
  e: KeyPress,
  state: { quizMode: boolean; hasSelection: boolean },
): AnatomyKeyAction | null {
  if (e.ctrlKey || e.metaKey || e.altKey || isField(e.target)) return null;
  switch (e.key) {
    case "Escape":
      return state.quizMode ? "leave-quiz" : state.hasSelection ? "clear-selection" : null;
    case "/":
      return "search";
    case "[":
      return "peel-out";
    case "]":
      return "peel-in";
    case "r":
    case "R":
      return "reset-view";
    default:
      return null;
  }
}
