import { NextResponse } from "next/server";
import { readResearch, researchDir } from "../../../../features/research/disk.ts";
import { readDoc } from "../../../../features/research/format.ts";
import { sampleOf } from "../../../../features/research/sampleLibrary.ts";

/**
 * One report or timeline, read whole each time (the chat renames a finished write into place). 🧯 AUDITFIX: the
 * built-in samples (the bicycle report and timeline) are answered too; they were a 404 wherever no chat's file had that id.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const doc = readResearch(researchDir(), id) ?? readDoc(sampleOf(id));
  return doc ? NextResponse.json({ doc }, { headers: { "cache-control": "no-store" } }) : NextResponse.json({ doc: null }, { status: 404, headers: { "cache-control": "no-store" } });
}
