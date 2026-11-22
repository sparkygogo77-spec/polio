import { zipFiles } from "@/features/studio/send-out";
import { SETUP_NAME, SETUP_NOTE, helperFile, liveCommit, servedSetup } from "../files";

/**
 * 🧰 HELPERKIT: the Helper's installer, as one file J double-clicks (J, 22 Nov:
 * "I would want to be able to download the installer from the builder").
 *
 *   GET /api/helper/installer          Polio Helper Setup.cmd
 *   GET /api/helper/installer?as=zip   the same file in a zip, with a two-line note
 *
 * The file is `helper/install/Polio Helper Setup.cmd` on the commit this Builder
 * runs, unchanged but for one line naming that commit and Windows line endings
 * (`servedSetup`). What it does when run is the same: ask the Builder which
 * commit is live and run install.ps1, read from this Builder (/api/helper/install.ps1).
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const raw = await helperFile("setup");
  if (!raw) return new Response("The installer could not be read for this commit.", { status: 502, headers: { "cache-control": "no-store" } });
  const commit = liveCommit();
  const text = servedSetup(raw.toString("utf8"), commit);
  const zip = new URL(req.url).searchParams.get("as") === "zip";
  const enc = new TextEncoder();
  const body = zip ? zipFiles([{ path: SETUP_NAME, bytes: enc.encode(text) }, { path: "READ ME.txt", bytes: enc.encode(SETUP_NOTE) }]) : enc.encode(text);
  const file = zip ? "Polio Helper Setup.zip" : SETUP_NAME;
  return new Response(body as BodyInit, {
    headers: {
      "content-type": zip ? "application/zip" : "application/octet-stream",
      "content-disposition": `attachment; filename="${file}"; filename*=UTF-8''${encodeURIComponent(file)}`,
      "x-polio-commit": commit ?? "",
      "x-content-type-options": "nosniff",
      /* 🏷️ KINDS: the installer is a script. */
      "x-polio-kind": "script",
      "cache-control": "no-store",
    },
  });
}
