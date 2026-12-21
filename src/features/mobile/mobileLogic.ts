import { isScore, levelOfScore, verdictPress } from "../verdict/verdictRules.ts";

export const LOCAL = "http://127.0.0.1:47821";

export function helperOrigin(input: string) {
  const value = input.trim();
  if (!value) return LOCAL;
  const match = /^(?:(https?):\/\/)?([\w.-]+|\[[\da-f:]+\])(?::(\d+))?\/?$/i.exec(value);
  if (!match || match[3] === "0") throw Error("Enter a host or IP and optional port.");
  const scheme = match[1]?.toLowerCase() ?? "http";
  const port = match[3] ?? (scheme === "https" ? "443" : "47821");
  return new URL(scheme + "://" + match[2] + ":" + port).origin;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
export function swipe(index: number, count: number, dx: number, dy: number) {
  const step = Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) ? -Math.sign(dx) : 0;
  return clamp(index + step, 0, Math.max(0, count - 1));
}

export type View = { yaw: number; pitch: number; zoom: number };
export function orbit(v: View, dx: number, dy: number): View {
  return { ...v, yaw: (v.yaw - dx * 0.009) % (2 * Math.PI), pitch: clamp(v.pitch + dy * 0.009, -1.55, 1.55) };
}
export function pinch(v: View, before: number, after: number): View {
  return before > 0 && after > 0 ? { ...v, zoom: clamp(v.zoom * after / before, 0.4, 8) } : v;
}

export type RequestData = { path: "/lanes/answer" | "/lanes/press"; body: Record<string, unknown> };
export function answer(id: string, option: string): RequestData {
  if (!option.trim()) throw Error("Choose an option or write a reply.");
  return { path: "/lanes/answer", body: { id, answer: option.trim() } };
}
export function rating(id: string, option: string, score: number): RequestData {
  if (!isScore(score) || !option.trim()) throw Error("Choose an option and a whole score from 1 to 10.");
  return { path: "/lanes/press", body: verdictPress(id, option, levelOfScore(score), "", [], score) };
}
export function note(target: string, text: string): RequestData {
  return { path: "/lanes/press", body: { kind: "note", target, text: text.trim() } };
}

// The Ideas Bridge is a Helper document, separate from lanes decisions.
export function bridgeQuestions(text: string) {
  return text.split(/(?=^\*\*Q\d+\b|^## )/m).flatMap(block => {
    const heading = /^\*\*(Q[1-4])\b.*\r?\n([^\r\n]+)/.exec(block);
    if (!heading || /^(?:\*\*)?(?:answered|closed|answer|chosen)\b/im.test(block)) return [];
    const options = Array.from(block.matchAll(/^- \*\*([A-D])\. (.+?):\*\*/gm),
      m => ({ key: m[1]!, label: m[2]!.replace(/[*\x60]/g, "") }));
    return options.length ? [{ id: heading[1]!, question: heading[2]!, options }] : [];
  });
}
