import { existsSync } from "node:fs";
import { join } from "node:path";
import { readTokens } from "../../../../../helper/feeds/tokens.ts";
import { watchDirsFor } from "../../../../../helper/server/watch.ts";

/** 📈 TOKENGRAPH: each chat's tokens step by step where the Builder runs on this PC (the helper's GET /lanes/tokens elsewhere). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const file = process.env.LANES_FILE || join(process.cwd(), "..", "handovers", "lanes.json");
  const dirs = watchDirsFor(file);
  /* 📊 USAGEPANES: where no chat runs (the live site) say so, so the page asks the Helper on J's PC instead. */
  /* 🧭 COORDFLOW (🐛 BUILDERAUDIT, 10 Dec: the live site's 404 here): an empty read, not a 404; useTokens.ts asks the Helper next when it is empty. */
  if (!existsSync(join(dirs.pleo, "agents", "hooks", "sessions"))) return Response.json({ ok: true, now: Date.now(), chats: [], here: false }, { headers: { "cache-control": "no-store" } });
  return Response.json(readTokens(dirs), { headers: { "cache-control": "no-store" } });
}
