"use client";
/**
 * ♊ NEONFIX2 (10 Dec 2026; J, 06:12, on a black "This page couldn't load" screen: "right clicking certain parts crashed
 * the builder?"). The board draws every part from what the part carries, and a save can carry something a reader did
 * not expect (a colour that is a number, words that are a record, a shape with no points: an older build, a hand
 * edit, a capture gone odd). One such part threw while it drew and React took the whole Builder down with it.
 *
 * So each part on the board draws inside one of these. A part that throws is drawn as a dashed box in its own place
 * that says so; every other part, and the Builder, stands. The box is still the part (`data-node-id`): it can be
 * picked, right-clicked and deleted. When the part changes (`raw` is the store's own object, new on every change) it
 * is tried again. Same idea as the menus' `MenuGuard` and the shell's `Guarded`; the floor, not a licence to skip a
 * reader's own check.
 */
import * as React from "react";
import { publish } from "@/core/toasts/store";
import { keepCrash } from "@/core/shell/crashLog";

interface Box { id: string; x: number; y: number; w: number; h: number; label?: unknown }
interface Props { raw: Box; place?: { x: number; y: number; w?: number; h?: number } | null; children: React.ReactNode }
interface State { dead: boolean; deadRaw: Box | null }

const num = (v: unknown, or: number) => (typeof v === "number" && Number.isFinite(v) ? v : or);

export class PartGuard extends React.Component<Props, State> {
  state: State = { dead: false, deadRaw: null };

  static getDerivedStateFromError(): Partial<State> {
    return { dead: true };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    if (state.dead && state.deadRaw && props.raw !== state.deadRaw) return { dead: false, deadRaw: null };
    return null;
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    console.error(`[board] part "${this.props.raw.id}" threw while drawing and is shown as a box.`, error, info?.componentStack);
    keepCrash(`part:${this.props.raw.id}`, error, info?.componentStack);
    this.setState({ deadRaw: this.props.raw });
    try {
      publish({ key: "part-guard", title: "A part could not be drawn", body: "It is shown as a dashed box where it stands. Everything else is as it was; delete it, or mark it up so it gets fixed.", level: "warn", source: "builder" });
    } catch { /* the line is a courtesy */ }
  }

  render() {
    if (!this.state.dead) return this.props.children;
    const { raw, place } = this.props;
    const name = typeof raw.label === "string" && raw.label.trim() ? raw.label.trim().slice(0, 40) : "This part";
    return (
      <div data-node-id={raw.id} data-part-guard-caught={raw.id} title={`${name} could not be drawn: something it carries is not what the Builder expects`}
        className="absolute flex items-center justify-center overflow-hidden rounded-sm text-fine"
        style={{ left: num(place?.x, num(raw.x, 0)), top: num(place?.y, num(raw.y, 0)), width: Math.max(24, num(place?.w, num(raw.w, 120))), height: Math.max(16, num(place?.h, num(raw.h, 40))), border: "1.5px dashed oklch(0.75 0.17 60)", background: "oklch(0.75 0.17 60 / 0.10)", color: "oklch(0.86 0.12 60)" }}>
        could not be drawn
      </div>
    );
  }
}
