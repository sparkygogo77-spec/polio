import { NextResponse } from "next/server";
import { listResearch, researchDir } from "../../../features/research/disk.ts";
import { learningReportRows } from "../../../features/research/learningReports.ts";

/**
 * The research chats' reports and timelines, where the Builder runs on the PC
 * that has the files (`handovers/open/research/` beside the checkout). On a
 * deployment there is no such folder: the list is empty and the page asks the
 * helper instead. `RESEARCH_DIR` points elsewhere (a test's fixture).
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const onDisk = listResearch(researchDir());
  const seen = new Set(onDisk.map((r) => r.id));
  const list = [...onDisk, ...learningReportRows(seen)].sort((a, b) => b.updatedAt - a.updatedAt);
  return NextResponse.json({ list }, { headers: { "cache-control": "no-store" } });
}
