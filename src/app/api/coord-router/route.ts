import fs from "node:fs";
import { localSession, saveSession, sessionFile } from "../workspace-session";
import { NextResponse } from "next/server";

const QUEUE_FILE =
  process.env.COORD_ROUTER_FILE ||
  sessionFile("coord-router-queue.json");

export type TargetCoord = "neon" | "astra" | "opus" | "fable";

export interface RoutedTask {
  id: string;
  at: string;
  text: string;
  target: TargetCoord;
  reason: string;
  status: "queued" | "running" | "done";
}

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

function readQueue(): RoutedTask[] {
  try {
    if (!fs.existsSync(QUEUE_FILE)) return [];
    const raw = JSON.parse(fs.readFileSync(QUEUE_FILE, "utf8").replace(/^\uFEFF/, "")) as { tasks?: RoutedTask[] };
    return Array.isArray(raw.tasks) ? raw.tasks.filter((t) => typeof t?.id === "string" &&
      typeof t.text === "string" && typeof t.reason === "string" &&
      ["queued", "running", "done"].includes(t.status) && ["neon", "astra", "opus", "fable"].includes(t.target)) : [];
  } catch {
    throw new Error("Cannot read workspace session");
  }
}

function writeQueue(tasks: RoutedTask[]) {
  saveSession(QUEUE_FILE, { updated: new Date().toISOString(), tasks });
}

export async function GET(req: Request) {
  if (!localSession(req)) return NextResponse.json({ ok: false }, { status: 403 });
  return NextResponse.json({ ok: true, tasks: readQueue() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  if (!localSession(req)) {
    return NextResponse.json({ ok: false, error: "localhost only" }, { status: 403 });
  }
  const body = (await req.json().catch(() => null)) as {
    action?: "enqueue" | "status" | "clear";
    text?: string;
    target?: TargetCoord;
    id?: string;
    status?: "queued" | "running" | "done";
  };

  const bad = () => NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  if (!body || typeof body !== "object" || Array.isArray(body)) return bad();
  const cur = readQueue();
  if (body.action === "clear") {
    writeQueue([]);
    return NextResponse.json({ ok: true, tasks: [] });
  }
  if (body.action === "status") {
    if (!body.status || !["queued", "running", "done"].includes(body.status) || typeof body.id !== "string") return bad();
    if (!cur.some(t => t.id === body.id)) return NextResponse.json({ ok: false }, { status: 404 });
    const next = cur.map((t) => (t.id === body.id ? { ...t, status: body.status! } : t));
    writeQueue(next);
    return NextResponse.json({ ok: true, tasks: next });
  }
  if (body.action !== undefined && body.action !== "enqueue") return bad();
  if (body.target !== undefined && !["neon", "astra", "opus", "fable"].includes(body.target)) return bad();
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) return NextResponse.json({ ok: false, error: "text required" }, { status: 400 });

  const auto = pickTarget(text);
  const target: TargetCoord =
    body.target === "neon" || body.target === "astra" || body.target === "opus" || body.target === "fable"
      ? body.target
      : auto.target;

  const task: RoutedTask = {
    id: `rt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
    text: text.slice(0, 600),
    target,
    reason: body.target ? `Manually routed to ${target}` : auto.reason,
    status: "queued",
  };
  const next = [...cur, task];
  while (next.length > 25) {
    const done = next.findIndex(t => t.status === "done");
    if (done < 0) return NextResponse.json({ ok: false, error: "Queue full" }, { status: 409 });
    next.splice(done, 1);
  }
  writeQueue(next);
  return NextResponse.json({ ok: true, task, tasks: next });
}
