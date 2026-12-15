import { dirname, join } from "node:path";
import { readUsage } from "../../../../../helper/server/usage.ts";

/** 📈 GRAPHS: the graphs page's numbers where the Builder runs on the PC that has handovers/usage.json (the helper's GET /lanes/usage elsewhere). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const file = process.env.LANES_FILE || join(process.cwd(), "..", "handovers", "lanes.json");
  const u = readUsage(dirname(file));
  // 🪟 SANDFACE2: no usage on this PC is a plain answer (ok: false), not a 404 every page view logs as an error.
  return Response.json(u, { status: 200, headers: { "cache-control": "no-store" } });
}
