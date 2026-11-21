import { readFileSync } from "node:fs";
import { join } from "node:path";
import { downloadFileAt, downloadHeaders } from "../../../../../../helper/server/lanes.ts";

/**
 * 📥 DOWNLOAD: a chat's finished file where the Builder runs on the PC that has it; the same rules as the helper's
 * `GET /lanes/download/<path>`: only a path on some chat's `files` list in lanes.json, under handovers/open/, read-only,
 * always as an attachment.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const file = process.env.LANES_FILE || join(process.cwd(), "..", "handovers", "lanes.json");
  const at = downloadFileAt(file, (path ?? []).join("/"));
  if (!at) return new Response("that file isn't on any chat's finished list", { status: 404, headers: { "cache-control": "no-store" } });
  return new Response(readFileSync(at.path), { headers: downloadHeaders(at) });
}
