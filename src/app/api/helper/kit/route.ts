import { zipFiles } from "@/features/studio/send-out";
import { KIT_NAME, helperFile, liveCommit } from "../files";

/**
 * 🧰 HELPERKIT: the Helper's screen as a zip of one page, for the Builder's own
 * "Or a zip of a page" (J, 22 Nov: "provide me a folder regarding just the helper
 * so i can edit it as an interface in the builder").
 *
 * `index.html` is the dock drawn on its sample rows with no scripts
 * (helper/dock/kit/make.mjs); `dock.css` is the dock's real look file at the
 * commit this Builder runs. So the page J brings in looks exactly like the
 * Helper, and a look he changes there is a change to `helper/dock/dock.css`.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const [page, css] = await Promise.all([helperFile("kitPage"), helperFile("dockCss")]);
  if (!page || !css) return new Response("The Helper's screen could not be read for this commit.", { status: 502, headers: { "cache-control": "no-store" } });
  const body = zipFiles([{ path: "index.html", bytes: new Uint8Array(page) }, { path: "dock.css", bytes: new Uint8Array(css) }]);
  return new Response(body as BodyInit, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${KIT_NAME}"`,
      "x-polio-commit": liveCommit() ?? "",
      "cache-control": "no-store",
    },
  });
}
