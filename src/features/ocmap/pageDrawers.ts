import * as React from "react";

/** Below this page width there is only room for one drawer beside the 3D view. */
export const NARROW_PAGE_PX = 900;

export interface DrawerState {
  left: boolean;
  right: boolean;
  narrow: boolean;
}

/** The page got a new width. The drawers only change on the step from wide to narrow; after that the user's choice stands. */
export function drawersAtWidth(state: DrawerState, width: number): DrawerState {
  // A hidden workspace tab measures 0: that is not a narrow page.
  if (!(width > 0)) return state;
  const narrow = width < NARROW_PAGE_PX;
  if (narrow === state.narrow) return state;
  return narrow ? { left: state.left, right: false, narrow } : { ...state, narrow };
}

/** Open or close one drawer. On a narrow page, opening one closes the other. */
export function withDrawer(state: DrawerState, side: "left" | "right", open: boolean): DrawerState {
  const other = side === "left" ? "right" : "left";
  const otherOpen = state[other] && !(open && state.narrow);
  if (state[side] === open && state[other] === otherOpen) return state;
  return side === "left"
    ? { left: open, right: otherOpen, narrow: state.narrow }
    : { left: otherOpen, right: open, narrow: state.narrow };
}

/** The two side drawers of a learning page, kept to one at a time while the page (not the window) is narrow. */
export function usePageDrawers(
  rootRef: React.RefObject<HTMLElement | null>,
  initial: { left: boolean; right: boolean },
) {
  const [state, setState] = React.useState<DrawerState>({ ...initial, narrow: false });

  // Layout effect: a page that opens narrow settles before its first paint.
  React.useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = () => setState((s) => drawersAtWidth(s, el.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [rootRef]);

  const setLeftOpen = React.useCallback(
    (open: boolean) => setState((s) => withDrawer(s, "left", open)),
    [],
  );
  const setRightOpen = React.useCallback(
    (open: boolean) => setState((s) => withDrawer(s, "right", open)),
    [],
  );

  return {
    leftOpen: state.left,
    rightOpen: state.right,
    narrow: state.narrow,
    setLeftOpen,
    setRightOpen,
  };
}
