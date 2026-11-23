import { servedScript } from "../files";

/**
 * 🩹 SETUPFIX: `helper/install/uninstall.ps1` as plain text, on the commit this
 * Builder runs (`servedScript`). GET /api/helper/uninstall.ps1[?commit=<id>]
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return servedScript("uninstall", req);
}
