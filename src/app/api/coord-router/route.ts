import { localSession, sessionFile } from "../workspace-session";
import { NextResponse } from "next/server";
import { guessArea, MAX_LANES, sendersFound, TARGETS, tick, updateQueue, validArea, validFolder, type Queue, type RoutedTask, type TargetCoord } from "./runner";

export type { RoutedTask, TargetCoord } from "./runner";

const QUEUE_FILE =
  process.env.COORD_ROUTER_FILE ||
  sessionFile("coord-router-queue.json");

function pickTarget(text: string): { target: TargetCoord; reason: string } {
  const t = text.toLowerCase();
  const named = t.match(/^@?(neon|astra|opus|fable)\b/);
  if (named) return { target: named[1] as TargetCoord, reason: "Named coordinator" };
  if (/\b(fable|overarch|session review|optimize all|final check)\b/.test(t)) {
    return { target: "fable", reason: "Session-wide optimization & overview" };
  }
  if (/\b(opus|verify|audit|review code|co-?coord)\b/.test(t)) {
    return { target: "opus", reason: "Opus verification & code audit" };
  }
  if (/\b(astra|test|qa|bug|regression|security|chatgpt)\b/.test(t)) {
    return { target: "astra", reason: "Astra QA, tests & bug hunting" };
  }
  return { target: "neon", reason: "Neon primary builder & parallel orchestrator" };
}

const show = (q: Queue, more: Record<string, unknown> = {}) =>
  NextResponse.json({ ok: true, ...more, tasks: q.tasks, runner: { ...q.runner, max: MAX_LANES } }, { headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  if (!localSession(req)) return NextResponse.json({ ok: false }, { status: 403 });
  return show(tick(QUEUE_FILE));
}

export async function POST(req: Request) {
  if (!localSession(req)) {
    return NextResponse.json({ ok: false, error: "localhost only" }, { status: 403 });
  }
  const body = (await req.json().catch(() => null)) as {
    action?: "enqueue" | "assign" | "status" | "clear" | "runner";
    text?: string;
    target?: TargetCoord;
    id?: string;
    status?: "queued" | "running" | "done";
    area?: string;
    folder?: string;
    on?: boolean;
    cap?: number;
  };

  const bad = () => NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  if (!body || typeof body !== "object" || Array.isArray(body)) return bad();
  const refuse = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });
  if (body.action === "runner") {
    if ((body.on === undefined && body.cap === undefined) || (body.on !== undefined && typeof body.on !== "boolean")) return bad();
    if (body.cap !== undefined && (!Number.isInteger(body.cap) || body.cap < 1 || body.cap > MAX_LANES)) return bad();
    if (body.on && !sendersFound()) return refuse("The lane senders are not on this computer", 409);
    updateQueue(QUEUE_FILE, (q) => ({ ...q, runner: { on: body.on ?? q.runner.on, cap: body.cap ?? q.runner.cap } }));
    return show(tick(QUEUE_FILE));
  }
  if (body.action === "clear") {
    // A lane that is still working stays listed: clearing the list does not stop it.
    return show(updateQueue(QUEUE_FILE, (q) => ({ ...q, tasks: q.tasks.filter((t) => t.status === "running" && t.run) })));
  }
  if (body.area !== undefined && !validArea(body.area)) return bad();
  if (body.folder !== undefined && !validFolder(body.folder)) return bad();
  if (body.action === "status" || body.action === "assign") {
    if (typeof body.id !== "string") return bad();
    if (body.action === "status" && (!body.status || !["queued", "running", "done"].includes(body.status))) return bad();
    if (body.action === "assign" && body.area === undefined && body.folder === undefined) return bad();
    let no: NextResponse | null = null;
    updateQueue(QUEUE_FILE, (q) => {
      const task = q.tasks.find((t) => t.id === body.id);
      if (!task) no = NextResponse.json({ ok: false }, { status: 404 });
      else if (body.action === "status" ? task.run : task.status !== "queued") no = refuse("Its own run sets this", 409);
      if (no || !task) return null;
      const change: Partial<RoutedTask> = body.action === "status" ? { status: body.status }
        : { ...(body.area ? { area: body.area } : {}), ...(body.folder ? { folder: body.folder } : {}), note: undefined };
      return { ...q, tasks: q.tasks.map((t) => (t === task ? { ...t, ...change } : t)) };
    });
    return no ?? show(tick(QUEUE_FILE));
  }
  if (body.action !== undefined && body.action !== "enqueue") return bad();
  if (body.target !== undefined && !TARGETS.includes(body.target)) return bad();
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) return NextResponse.json({ ok: false, error: "text required" }, { status: 400 });

  const auto = pickTarget(text);
  const target: TargetCoord = body.target ?? auto.target;
  const area = body.area ?? guessArea(text);

  const task: RoutedTask = {
    id: `rt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
    text: text.slice(0, 600),
    target,
    reason: body.target ? `Manually routed to ${target}` : auto.reason,
    status: "queued",
    ...(area ? { area } : {}),
    ...(body.folder ? { folder: body.folder } : {}),
  };
  let full = false;
  updateQueue(QUEUE_FILE, (q) => {
    const next = [...q.tasks, task];
    while (next.length > 25) {
      const over = next.findIndex((t) => t.status === "done" || t.status === "failed");
      if (over < 0) { full = true; return null; }
      next.splice(over, 1);
    }
    return { ...q, tasks: next };
  });
  if (full) return refuse("Queue full", 409);
  const q = tick(QUEUE_FILE);
  return show(q, { task: q.tasks.find((t) => t.id === task.id) ?? task });
}
