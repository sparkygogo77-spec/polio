"use client";
/**
 * 🧯 C117 (P0, 22 Dec 2026: "C-Panel Start is a crash loop"): one page of the C-Panel drew, threw, and because the browser
 * had kept that page as the open one, every press of Agents (and of ⚡ NEON) threw again until the Builder's own guard
 * gave up. So the panel has a floor of its own: a page that throws is forgotten at once (`forgetPage`), a small card says
 * so with Try again and Back to Chats, and the rest of the panel stands. Round the whole panel (`whole`), a throw puts it
 * back on Chats and draws it once more before it shows the card.
 */
import * as React from "react";
import { keepCrash } from "@/core/shell/crashLog";
import { forgetPage, resetCPages } from "./store";

interface Props {
  /** What this is, for the crash log and the card. */
  id: string;
  /** Round the whole panel: go to Chats and draw again by itself, once in ten seconds. */
  whole?: boolean;
  children: React.ReactNode;
}
interface State { n: number; failed: unknown; last: number; stopped: boolean }
/** A second throw this soon after a redraw is the same fault: show the card, do not loop. */
export const AGAIN_MS = 10_000;
export const drawsAgain = (whole: boolean, last: number, now: number) => whole && now - last > AGAIN_MS;

export class PanelGuard extends React.Component<Props, State> {
  state: State = { n: 0, failed: null, last: 0, stopped: false };
  static getDerivedStateFromError(error: unknown): Partial<State> { return { failed: error ?? new Error("unknown") }; }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    const now = Date.now(), { id, whole } = this.props;
    console.error(`[cpanel] "${id}" threw while drawing.`, error, info?.componentStack);
    keepCrash(`cpanel:${id}`, error, info?.componentStack);
    if (drawsAgain(!!whole, this.state.last, now)) {
      resetCPages();
      this.setState((s) => ({ n: s.n + 1, failed: null, last: now, stopped: false }));
      return;
    }
    forgetPage();
    this.setState({ last: now, stopped: true });
  }

  private again = () => this.setState((s) => ({ n: s.n + 1, failed: null, stopped: false }));
  private chats = () => { resetCPages(); this.again(); };

  render() {
    const { failed, n, stopped } = this.state;
    if (!failed) return <React.Fragment key={n}>{this.props.children}</React.Fragment>;
    if (this.props.whole && !stopped) return null;
    const words = failed instanceof Error ? failed.message : String(failed);
    const key: React.CSSProperties = { padding: "5px 12px", borderRadius: 8, fontWeight: 700, cursor: "pointer" };
    return (
      <div data-panel-guard={this.props.id} role="alert" style={{ margin: 12, padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(255,179,179,.5)", background: "rgba(40,10,16,.9)", color: "#ffe9ec", font: "13px/1.5 system-ui, sans-serif" }}>
        <b style={{ display: "block", marginBottom: 4 }}>This page of the panel hit an error</b>
        <span style={{ display: "block", opacity: 0.85, marginBottom: 8 }}>Your chats and what you typed are kept.</span>
        <code style={{ display: "block", fontSize: 11, opacity: 0.7, marginBottom: 10, overflowWrap: "anywhere" }}>{words.slice(0, 240)}</code>
        <span style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" data-panel-guard-chats="" onClick={this.chats} style={{ ...key, background: "#ffe9ec", color: "#2a0810" }}>Back to Chats</button>
          <button type="button" data-panel-guard-again="" onClick={this.again} style={{ ...key, background: "transparent", color: "#ffe9ec", border: "1px solid rgba(255,233,236,.5)" }}>Try again</button>
        </span>
      </div>
    );
  }
}
