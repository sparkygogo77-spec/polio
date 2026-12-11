"use client";
/**
 * 🖱 RIGHTCRASH (J, 10 Dec 2026: 06:12 "right clicking certain parts crashed the builder?", on a black "This page
 * couldn't load"; 18:00 "right clicking is crashing my terminal and my prompts are leaving and my notes ive sent").
 *
 * The page under the top bar had no floor: anything that threw while it drew (a right-click menu, a part, the C-Panel)
 * went up to Next's own error page, which unmounts everything: the board, the C-Panel, the terminal with what J had
 * typed in it. So the page draws inside one of these. When it throws, the page is drawn again at once (a new key):
 * what J typed is back, because every line he types is kept in the browser as he types (`useDraft`), and his sent
 * notes are kept the same way. A line says it happened. Only if the page throws again and again (3 times in 10
 * seconds) does it stop and show a small card with Try again, still under the top bar, never the black page.
 */
import * as React from "react";
import { publish } from "@/core/toasts/store";
import { keepCrash } from "./crashLog";

/** How many redraws in how long before the guard stops trying on its own. */
export const RETRIES = 3;
export const RETRY_WINDOW_MS = 10_000;

interface Props {
  /** What this is, for the console line and the card. */
  id: string;
  children: React.ReactNode;
}
interface State { n: number; failed: unknown; times: number[]; stopped: boolean }

/** True when a page that threw at these times (ms) should stop redrawing itself. Pure, for the test. */
export function tooMany(times: readonly number[], now: number): boolean {
  return times.filter((t) => now - t < RETRY_WINDOW_MS).length >= RETRIES;
}

export class PageGuard extends React.Component<Props, State> {
  state: State = { n: 0, failed: null, times: [], stopped: false };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { failed: error ?? new Error("unknown") };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    const now = Date.now();
    const times = [...this.state.times.filter((t) => now - t < RETRY_WINDOW_MS), now];
    console.error(`[page] "${this.props.id}" threw while drawing and was drawn again.`, error, info?.componentStack);
    keepCrash(`page:${this.props.id}`, error, info?.componentStack);
    if (typeof window !== "undefined") (window as unknown as { __pageGuardCaught?: number }).__pageGuardCaught = ((window as unknown as { __pageGuardCaught?: number }).__pageGuardCaught ?? 0) + 1;
    if (tooMany(times, now)) { this.setState({ times, stopped: true }); return; }
    try {
      publish({ key: `page-guard:${this.props.id}`, title: "Something here hit an error and was drawn again", body: "What you typed is kept. Mark it up if it keeps happening.", level: "warn", source: "builder" });
    } catch { /* the line is a courtesy */ }
    this.setState((s) => ({ n: s.n + 1, failed: null, times }));
  }

  private again = () => this.setState((s) => ({ n: s.n + 1, failed: null, times: [], stopped: false }));

  render() {
    const { failed, n } = this.state;
    if (failed) {
      if (!this.state.stopped) return null;
      const words = failed instanceof Error ? failed.message : String(failed);
      return (
        <div data-page-guard-card={this.props.id} role="alert" style={{ margin: "40px auto", maxWidth: 460, padding: "16px 18px", borderRadius: 12, border: "1px solid rgba(255,179,179,.5)", background: "rgba(40,10,16,.9)", color: "#ffe9ec", font: "13px/1.5 system-ui, sans-serif" }}>
          <b style={{ display: "block", fontSize: 14, marginBottom: 6 }}>This part of the page keeps hitting an error</b>
          <span style={{ display: "block", opacity: 0.85, marginBottom: 10 }}>What you typed is kept. Try again draws it once more.</span>
          <code style={{ display: "block", fontSize: 11, opacity: 0.7, marginBottom: 12, overflowWrap: "anywhere" }}>{words.slice(0, 240)}</code>
          <button type="button" data-page-guard-again="" onClick={this.again} style={{ padding: "4px 14px", borderRadius: 8, background: "#ffe9ec", color: "#2a0810", fontWeight: 700 }}>Try again</button>
        </div>
      );
    }
    return <React.Fragment key={n}>{this.props.children}</React.Fragment>;
  }
}
