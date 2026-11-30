import { NextResponse } from "next/server";
import { listResearch, researchDir } from "../../../features/research/disk.ts";

/**
 * The research chats' reports and timelines, where the Builder runs on the PC
 * that has the files (`handovers/open/research/` beside the checkout). On a
 * deployment there is no such folder: the list is empty and the page asks the
 * helper instead. `RESEARCH_DIR` points elsewhere (a test's fixture).
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ list: listResearch(researchDir()) }, { headers: { "cache-control": "no-store" } });
}
