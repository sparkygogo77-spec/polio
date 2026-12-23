/** Start alongside Polio Helper with node helper/claude/local.ts. */
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { streamOpus } from "./opus.ts";

const builder = "https://polio-two.vercel.app";
async function paired() {
  const r = await fetch("http://127.0.0.1:47821/health", {
    headers: { Origin: builder }, redirect: "error", signal: AbortSignal.timeout(3000),
  });
  if (!r.ok) return false;
  const health = await r.json();
  return health.helper === true && health.paired === true;
}

export function opusServer(check = paired, stream = streamOpus) {
  return createServer(async (req, res) => {
    const deny = (code: number) => { res.writeHead(code).end(); };
    if (req.socket.remoteAddress !== "127.0.0.1" || req.headers.host !== "127.0.0.1:" + req.socket.localPort ||
        req.headers.origin !== builder || req.url !== "/ask-opus") return deny(403);
    res.setHeader("access-control-allow-origin", builder);
    res.setHeader("vary", "Origin");
    if (req.method === "OPTIONS") {
      res.writeHead(204, { "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type" }).end();
      return;
    }
    if (req.method !== "POST") return deny(405);
    if (req.headers["content-type"] !== "application/json") return deny(415);
    const chunks: Buffer[] = [];
    let size = 0, body: unknown;
    try {
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 49168) return deny(413);
        chunks.push(chunk);
      }
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch { return deny(400); }
    if (!await check().catch(() => false)) return deny(403);
    stream(body, res);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  opusServer().listen(47831, "127.0.0.1", () => console.log("Ask Opus ready for the paired Builder."));
}
