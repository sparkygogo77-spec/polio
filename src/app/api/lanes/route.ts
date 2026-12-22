import { NextResponse } from "next/server";
import { join } from "node:path";
import { haveOf } from "@/features/agents/lanesDelta";
import { lanesText, readLanes } from "../../../../helper/server/lanes.ts";

/**
 * The lanes board's feed, where the Builder runs on the PC that has the files:
 * a checkout sits next to `handovers/` and `agents/`. On a deployment there is
 * no such file, so `feed` is null and the board asks the helper instead.
 * `LANES_FILE` and `LANES_BEATS` point elsewhere (the test's fixture).
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const file = process.env.LANES_FILE || join(process.cwd(), "..", "handovers", "lanes.json");
  const beats = process.env.LANES_BEATS || join(process.cwd(), "..", "agents", "lanes");
  const have = haveOf(`?have=${req.headers.get("x-lanes-have") ?? ""}`);
  /* ⚡ ROWSONLY: only what changed since the answer this page holds. */
  if (have) return new NextResponse(lanesText({ file, beats }, have), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
  return NextResponse.json(readLanes({ file, beats }), { headers: { "cache-control": "no-store" } });
}
