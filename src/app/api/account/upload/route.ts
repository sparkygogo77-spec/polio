import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { dataPath, ITEM_MAX, keepBefore } from "../core";
import { answer, guard, said } from "../guard";

/**
 * A big item (over 4 MB) goes from the browser straight into the Blob store:
 * this route checks the key and hands back a one-off upload pass for that
 * one place, for pictures, videos or JSON only, and nothing else. The upload
 * goes round this server, so the copy it replaces is put by before the pass is
 * given; when that cannot be done, no pass is.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const POST = said(async (request: Request) => {
  const g = await guard(request, "any");
  if (g instanceof Response) return g;
  const store = g.store;
  const body = (await request.json().catch(() => null)) as HandleUploadBody | { type: "polio.may-upload"; path?: string } | null;
  /* A refusal about this one item (413), in words. It was 503, "the server is down", which failed the whole site on every
     sync with no reason; a picture refused for its size is skipped, and the site and the rest of it are saved. */
  if (store?.kind === "github") {
    const picture = body?.type !== "polio.may-upload" || !!body.path?.startsWith("data/pictures/");
    return answer({ ok: false, code: "too-big", says: `It is over 4 MB, the most the private GitHub repository your account is kept in can be sent at once.${picture ? "" : " It is safe in this browser; Download a backup on the Builds page keeps a copy."}` }, 413);
  }
  if (store?.kind !== "blob") return answer({ ok: false, says: "Big items need the Vercel Blob store." }, 503);
  /* The sync asks this first, because the Blob client throws every refusal away as one fixed sentence. */
  if (body?.type === "polio.may-upload") return answer({ ok: true });
  if (!body || body.type !== "blob.generate-client-token") return answer({ ok: false, says: "Not an upload request." }, 400);
  try {
    const out = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!dataPath(pathname)) throw new Error("Not a place saved work is kept.");
        await keepBefore(store, pathname);
        const json = pathname.endsWith(".json") && !pathname.startsWith("data/pictures/");
        return {
          allowedContentTypes: json ? ["application/json"] : ["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif", "video/mp4", "video/webm"],
          maximumSizeInBytes: ITEM_MAX,
          addRandomSuffix: false,
          /* A picture is written once; a pass lasts a minute, so a cancelled key cannot keep using one. */
          allowOverwrite: json,
          validUntil: Date.now() + 60_000,
        };
      },
    });
    return answer(out);
  } catch (err) {
    /* A refusal of ours says so; anything else is the store failing, and says why. */
    if (err instanceof Error && err.message === "Not a place saved work is kept.") return answer({ ok: false, says: err.message }, 400);
    throw err;
  }
});
