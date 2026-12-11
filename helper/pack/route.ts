/**
 * 📦 GO: the Helper's `/pack` routes. server.ts hands every `/pack…` request here in one line; all of it lives here.
 *
 *   GET  /pack                 what a press would pack and how big (reads, writes nothing)
 *   POST /pack                 the press: makes the folder and its zip under handovers/open/packs/
 *   POST /pack/open            shows that folder in the file manager ({ name })
 *   POST /pack/lane            📊 STATUSLINE: shows a chat's own folder, `work-<name>` beside handovers/ ({ name })
 *   GET  /pack/download/<zip>  the zip, as an attachment (a link's download carries no Origin)
 *
 * Who may: the Builder page (CORS for exactly that origin) and the dock. The three JSON routes refuse a request
 * with no Origin. Nothing here takes a path from the request: the project folder is the one that holds the
 * `handovers/` this Helper was started with, and a name must be a pack that is already there.
 */
import { spawn } from "node:child_process";
import { createReadStream, existsSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { basename, dirname, join } from "node:path";
import { packFolderAt, packZipAt, planPack, readList, runPack, type Places } from "./pack.ts";

export type PackCall = {
  who: "builder" | "dock" | "none"; builder: string; method: string; path: string;
  /** `<project>/handovers/lanes.json`, as the Helper was started; without it there is no project to pack. */
  lanesFile?: string;
};

/** Tests point the memory notes somewhere else and keep the file manager shut. */
const places = (root: string): Places => ({ root, ...(process.env.POLIO_PACK_HOME ? { home: process.env.POLIO_PACK_HOME } : {}), ...(process.env.POLIO_PACK_MEMORY ? { memory: process.env.POLIO_PACK_MEMORY } : {}) });

function show(folder: string) {
  if (process.env.POLIO_PACK_NO_OPEN) return;
  const [cmd, args] = process.platform === "win32" ? ["explorer.exe", [folder]] : process.platform === "darwin" ? ["open", [folder]] : ["xdg-open", [folder]];
  // windowsHide: false on purpose: the file manager is the window J asked for.
  spawn(cmd, args, { detached: true, stdio: "ignore", windowsHide: false }).on("error", () => {}).unref();
}

/** 📊 STATUSLINE: a chat's folder, `work-<lane>` in the project folder; a name is a plain code word, never a path. */
export function laneFolderAt(root: string, name: string): string | null {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return null;
  const at = join(root, `work-${name}`);
  try { return existsSync(at) && statSync(at).isDirectory() ? at : null; } catch { return null; }
}

async function nameIn(req: IncomingMessage): Promise<string> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const c of req) { size += (c as Buffer).length; if (size > 4096) throw new Error("too big"); parts.push(c as Buffer); }
  try { const b = JSON.parse(Buffer.concat(parts).toString("utf8") || "{}") as { name?: unknown }; return typeof b?.name === "string" ? b.name : ""; } catch { throw new Error("not JSON"); }
}

export async function handlePack(req: IncomingMessage, res: ServerResponse, call: PackCall): Promise<void> {
  const { who, builder, method, path } = call;
  const cors: Record<string, string> = who === "builder" ? { "access-control-allow-origin": builder, vary: "Origin" } : {};
  const send = (status: number, body: unknown) => {
    res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", ...cors });
    res.end(JSON.stringify(body));
  };
  const root = call.lanesFile ? dirname(dirname(call.lanesFile)) : null;

  if (method === "GET" && path.startsWith("/pack/download/")) {
    let name = "";
    try { name = decodeURIComponent(path.slice("/pack/download/".length)); } catch { /* a broken escape: no such pack */ }
    const at = root ? packZipAt(root, name) : null;
    if (!at) return send(404, { ok: false, error: "no such pack" });
    res.writeHead(200, { "content-type": "application/zip", "content-length": String(statSync(at).size), "content-disposition": `attachment; filename="${basename(at)}"`, "cache-control": "no-store", "x-content-type-options": "nosniff", ...cors });
    return void createReadStream(at).on("error", () => res.destroy()).pipe(res);
  }
  if (who === "none") return send(403, { ok: false, error: "a request with no Origin can't use the helper" });
  if (method === "OPTIONS" && who === "builder" && (path === "/pack" || path === "/pack/open" || path === "/pack/lane")) {
    res.writeHead(204, { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600" });
    return void res.end();
  }
  if (!root) return send(404, { ok: false, error: "this helper wasn't started with a project's handovers folder, so there is nothing to pack" });
  try {
    if (path === "/pack" && method === "GET") return send(200, planPack(readList(), places(root)));
    if (path === "/pack" && method === "POST") { req.resume(); return send(200, runPack(readList(), places(root))); }
    if (path === "/pack/open" && method === "POST") {
      const at = packFolderAt(root, await nameIn(req));
      if (!at) return send(404, { ok: false, error: "no such pack" });
      show(at);
      return send(200, { ok: true });
    }
    if (path === "/pack/lane" && method === "POST") {
      const at = laneFolderAt(root, await nameIn(req));
      if (!at) return send(404, { ok: false, error: "no such folder" });
      show(at);
      return send(200, { ok: true });
    }
  } catch (e) { return send(500, { ok: false, error: String((e as Error).message) }); }
  return send(404, { ok: false, error: "no such thing" });
}
