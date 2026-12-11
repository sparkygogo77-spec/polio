"use client";
/**
 * ♊ NEONFIX (J, 10 Dec 2026 06:12, on a black "This page couldn't load" screen: "right clicking certain parts crashed
 * the builder?"). A right-click menu is drawn from whatever was under the pointer: any part, with whatever it carries.
 * One field a menu did not expect threw while it drew, and React's answer to that is to take the whole page down.
 *
 * So every right-click menu (the list menu and the Builder's wheel) draws inside one of these. If it throws, the menu
 * is closed (`onError`), a line says so, and everything else stands. The next opening (`resetKey` changes) tries
 * again, so one bad part never switches right-click off for the rest. Same idea as the shell's `Guarded`.
 */
import * as React from "react";
import { publish } from "@/core/toasts/store";
import { keepCrash } from "@/core/shell/crashLog";

interface Props {
  /** What this is, for the console line. */
  id: string;
  /** Changes with each opening: a guard that caught something starts clean on the next one. */
  resetKey: unknown;
  /** Close the menu that threw. */
  onError: () => void;
  children: React.ReactNode;
}

export class MenuGuard extends React.Component<Props, { deadAt: unknown; dead: boolean }> {
  state = { deadAt: null as unknown, dead: false };

  static getDerivedStateFromError() {
    return { dead: true };
  }

  static getDerivedStateFromProps(props: Props, state: { deadAt: unknown; dead: boolean }) {
    if (state.dead && state.deadAt !== null && props.resetKey !== state.deadAt) return { dead: false, deadAt: null };
    return null;
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    console.error(`[menu] "${this.props.id}" threw while drawing and was closed.`, error, info?.componentStack);
    keepCrash(`menu:${this.props.id}`, error, info?.componentStack);
    this.setState({ deadAt: this.props.resetKey ?? "" });
    try { this.props.onError(); } catch { /* closing is best effort */ }
    try {
      publish({ key: `menu-guard:${this.props.id}`, title: "That menu could not open here", body: "It hit an error on this part and was closed. Everything else is as it was; mark it up so it gets fixed.", level: "warn", source: "builder" });
    } catch { /* the line is a courtesy */ }
  }

  render() {
    return this.state.dead ? <span data-menu-guard-caught={this.props.id} hidden /> : this.props.children;
  }
}
