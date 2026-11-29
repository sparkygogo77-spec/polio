import { dirname, join } from "node:path";
import { readUsage } from "../../../../../helper/server/usage.ts";

/** 📈 GRAPHS: the graphs page's numbers where the Builder runs on the PC that has handovers/usage.json (the helper's GET /lanes/usage elsewhere). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const file = process.env.LANES_FILE || join(process.cwd(), "..", "handovers", "lanes.json");
  const u = readUsage(dirname(file));
  return Response.json(u, { status: u.ok ? 200 : 404, headers: { "cache-control": "no-store" } });
}
