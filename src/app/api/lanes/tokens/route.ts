import { join } from "node:path";
import { readTokens } from "../../../../../helper/feeds/tokens.ts";
import { watchDirsFor } from "../../../../../helper/server/watch.ts";

/** 📈 TOKENGRAPH: each chat's tokens step by step where the Builder runs on this PC (the helper's GET /lanes/tokens elsewhere). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const file = process.env.LANES_FILE || join(process.cwd(), "..", "handovers", "lanes.json");
  return Response.json(readTokens(watchDirsFor(file)), { headers: { "cache-control": "no-store" } });
}
