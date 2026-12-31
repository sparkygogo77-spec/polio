import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { remoteReason } from "@/features/agents/swarmData";

/**
 * Whether this request is from this PC's own Builder. Headers alone cannot prove it (any caller can write Host and
 * x-forwarded-for), so the server must be the one scripts/local-builder.mjs starts: `next dev` listening on
 * 127.0.0.1 only, with POLIO_LOCAL_BUILDER=1. A production build always refuses. The header check then keeps out
 * other websites open in the browser, DNS rebinding, proxies and tunnels.
 */
export function localSession(req: Request) {
  return process.env.NODE_ENV !== "production"
    && process.env.POLIO_LOCAL_BUILDER === "1"
    && remoteReason(req.headers) === null;
}

export function sessionFile(name: string) {
  const root = process.env.LANES_FILE
    ? path.dirname(process.env.LANES_FILE)
    : "C:/Users/Josh/Downloads/New folder/handovers";
  return process.env.LANES_FILE || fs.existsSync(path.join(root, "sessions"))
    ? path.join(root, "sessions", name)
    : path.join(process.cwd(), ".next", name);
}

export function saveSession(file: string, data: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + "." + randomUUID() + ".tmp";
  try {
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmp, file);
  } finally { fs.rmSync(tmp, { force: true }); }
}
