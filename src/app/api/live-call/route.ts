import fs from "node:fs";
import { localSession, saveSession, sessionFile } from "../workspace-session";
import { NextResponse } from "next/server";
import { readNewestCall } from "./voice-call";

const LIVE_CALL_FILE =
  process.env.LIVE_CALL_FILE ||
  sessionFile("live-call.json");

export interface LiveCallEntry {
  id: string;
  at: string;
  speaker: "J" | "Neon" | "Opus";
  text: string;
}

export interface LiveCallState {
  active: boolean;
  waitingOnJ: string[];
  entries: LiveCallEntry[];
}

function readCall(): LiveCallState {
  try {
    if (!fs.existsSync(LIVE_CALL_FILE)) return { active: true, waitingOnJ: [], entries: [] };
    const raw = JSON.parse(fs.readFileSync(LIVE_CALL_FILE, "utf8").replace(/^\uFEFF/, "")) as Partial<LiveCallState>;
    return {
      active: raw.active !== false,
      waitingOnJ: Array.isArray(raw.waitingOnJ) ? raw.waitingOnJ.filter((x): x is string => typeof x === "string") : [],
      entries: Array.isArray(raw.entries) ? raw.entries.filter((e) => typeof e?.id === "string" &&
        typeof e.text === "string" && ["J", "Neon", "Opus"].includes(e.speaker)).slice(-30) : [],
    };
  } catch {
    throw new Error("Cannot read workspace session");
  }
}

function writeCall(state: LiveCallState) {
  saveSession(LIVE_CALL_FILE, state);
}

export async function GET(req: Request) {
  if (!localSession(req)) return NextResponse.json({ ok: false }, { status: 403 });
  // entries are a coordinator's hand-written notes; call is what the real call file says.
  return NextResponse.json({ ok: true, ...readCall(), call: readNewestCall() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  if (!localSession(req)) {
    return NextResponse.json({ ok: false, error: "localhost only" }, { status: 403 });
  }
  const body = (await req.json().catch(() => null)) as {
    action?: "clear" | "append" | "waiting";
    speaker?: "J" | "Neon" | "Opus";
    text?: string;
    waitingOnJ?: string[];
  };
  const bad = () => NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  if (!body || typeof body !== "object" || Array.isArray(body)) return bad();
  const cur = readCall();
  if (body.action === "clear") {
    const next: LiveCallState = { active: cur.active, waitingOnJ: cur.waitingOnJ, entries: [] };
    writeCall(next);
    return NextResponse.json({ ok: true, ...next });
  }
  if (body.action !== undefined && !["waiting", "append"].includes(body.action)) return bad();
  if (body.speaker !== undefined && !["J", "Neon", "Opus"].includes(body.speaker)) return bad();
  if (body.waitingOnJ !== undefined && (!Array.isArray(body.waitingOnJ) || body.waitingOnJ.some(x => typeof x !== "string"))) return bad();
  if (body.action === "waiting" && !body.waitingOnJ) return bad();
  if ((body.action === "append" || !body.waitingOnJ) && (typeof body.text !== "string" || !body.text.trim())) return bad();
  if (Array.isArray(body.waitingOnJ)) {
    cur.waitingOnJ = body.waitingOnJ.filter((x): x is string => typeof x === "string").slice(0, 8);
  }
  if (typeof body.text === "string" && body.text.trim()) {
    const speaker = body.speaker === "J" || body.speaker === "Opus" ? body.speaker : "Neon";
    cur.entries.push({
      id: `lc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      at: new Date().toISOString(),
      speaker,
      text: body.text.trim().slice(0, 800),
    });
    cur.entries = cur.entries.slice(-30);
  }
  writeCall(cur);
  return NextResponse.json({ ok: true, ...cur });
}
