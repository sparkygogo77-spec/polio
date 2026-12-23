// What the Studio page may ask for. Helper is asked first; with Helper off (or too old to know the notes) the same files
// are read straight from this PC, by the same code Helper runs. Nothing here starts, stops or installs anything.
import { existsSync } from "node:fs";
import { open, stat } from "node:fs/promises";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import { openApp, versionOf } from "../desktop/host.mjs";
import { answerIdea } from "../feeds/ideasAnswer.ts";
import { ideasAsk, readIdeas } from "../feeds/ideasLedger.ts";
import { LIVE_SITE } from "../server/phoneDoor.ts";
import { modelAt, modelFoldersFile, readModelProjects, shelfConfigFor, withShelf } from "../server/projects.ts";

const root = join(import.meta.dirname, "../..");
export const out = join(root, "build/studio");
export const documentUrl = new URL("./index.html", import.meta.url).href;
export const reads = new Set(["/health", "/projects/models", "/lanes/ideas"]);
export const writes = new Set(["/lanes/answer"]);
const PIECE = 6 * 1024 * 1024, MODEL_MAX = 300 * 1024 * 1024;

/** The folder walk takes seconds, so it runs beside this process, which has to keep answering the page. */
const walkFolders = (projects) => new Promise((resolve, reject) => {
  const w = new Worker(new URL("./models-worker.mjs", import.meta.url), { workerData: projects });
  w.once("message", resolve).once("error", reject).once("exit", (code) => reject(new Error(`The model list stopped (${code})`)));
});

/** `options` are for the tests: another Helper address, notes folder or home. */
export function createDesk({ helper = "http://127.0.0.1:47821", handovers = process.env.POLIO_HANDOVERS || join(root, "../handovers"), home } = {}) {
  const lanes = join(handovers, "lanes.json");
  const projects = () => withShelf(readModelProjects(modelFoldersFile(lanes), home), shelfConfigFor(lanes, home));
  const ask = (path, method = "GET", body, wait = 15000) => fetch(helper + path, {
    method, redirect: "error", signal: AbortSignal.timeout(wait), headers: { origin: LIVE_SITE, "content-type": "application/json" }, body: method === "POST" ? body : undefined,
  });
  const json = (status, value) => ({ status, text: JSON.stringify(value), from: "folder" });

  let walking = null;
  function onThisPc(route, path, body) {
    if (route === "/projects/models") return (walking ??= walkFolders(projects()).then((v) => json(200, v)).finally(() => { walking = null; }));
    if (!existsSync(join(handovers, "console-presses.json"))) return json(503, { ok: false, error: "J's notes folder is not beside this checkout" });
    if (route === "/lanes/ideas") {
      try { return json(200, readIdeas(handovers, ideasAsk(path))); }
      catch { return json(409, { ok: false, error: "The notes are being written just now" }); }
    }
    const r = answerIdea(handovers, JSON.parse(body));
    return json(r.ok ? 200 : r.status, r);
  }

  async function request(path, method, body) {
    const route = typeof path === "string" ? path.split("?")[0] : "";
    const allowed = method === "GET" ? reads : method === "POST" ? writes : null;
    if (!allowed?.has(route) || path.includes("#") || (method === "POST" && path !== route)) return json(403, { ok: false, error: "Studio can't do that" });
    if (method === "POST") {
      /* Only an answer to one of J's notes; a question's answer (by id) belongs to the C Panel. */
      let b;
      try { b = JSON.parse(body); } catch { return json(400, { ok: false, error: "Not an answer" }); }
      body = JSON.stringify({ at: b?.at, answer: b?.answer, done: b?.done === true });
    }
    try {
      const r = await ask(path, method, body, route === "/health" ? 5000 : 15000);
      /* An older Helper refuses the notes' two doors (403, or 400 for an answer without a question's id): read the files instead. */
      if (r.ok || route === "/health") return { status: r.status, text: await r.text(), from: "helper" };
      if (r.status === 409) return { status: 409, text: await r.text(), from: "helper" };
    } catch (e) { if (route === "/health") return json(503, { ok: false, error: e.message }); }
    /* An answer Helper did save before its reply got lost is found again there and not filed twice (ideasAnswer.ts). */
    return onThisPc(route, path, body);
  }

  /** One model, a piece at a time, so a big one never blocks the window. A .blend goes through Helper, which has Blender. */
  let made = null;
  async function model(project, path, offset = 0) {
    if (!Number.isInteger(offset) || offset < 0) throw new Error("No such piece");
    const at = modelAt(projects(), project, path);
    if (!at) return { error: "That model is not in its folder any more" };
    const info = await stat(at.file), tag = `${info.size}-${info.mtimeMs}`;
    if (at.ext === "glb") {
      if (info.size > MODEL_MAX) return { error: "That model is too big to open here" };
      const file = await open(at.file);
      try {
        const piece = Buffer.alloc(Math.min(PIECE, Math.max(0, info.size - offset)));
        const { bytesRead } = await file.read(piece, 0, piece.length, offset);
        return { size: info.size, tag, piece: piece.subarray(0, bytesRead).toString("base64") };
      } finally { await file.close(); }
    }
    const key = `${at.file}|${tag}`;
    if (made?.key !== key) {
      if (offset) return { error: "The model changed while it was opening" };
      let r;
      try { r = await ask(`/projects/model?${new URLSearchParams({ project, path })}`, "GET", undefined, 180000); } catch { return { error: "A .blend needs Helper, and Helper is off" }; }
      if (!r.ok) return { error: (await r.json().catch(() => null))?.error ?? `Helper answered ${r.status}` };
      made = { key, bytes: Buffer.from(await r.arrayBuffer()) };
    }
    const piece = made.bytes.subarray(offset, offset + PIECE), size = made.bytes.length;
    if (offset + piece.length >= size) made = null;
    return { size, tag, piece: piece.toString("base64") };
  }
  return { request, model };
}

/** `version` answers the build to open: the tests' own, else build/studio/current.json. */
export async function attach(page, desk = createDesk(), version = () => versionOf(out)) {
  const local = (fn) => ({ frame }, ...args) => {
    if (frame !== page.mainFrame() || frame.url() !== documentUrl) throw new Error("Studio only");
    return fn(...args);
  };
  await page.exposeBinding("appVersion", local(version));
  await page.exposeBinding("studioRequest", local(desk.request));
  await page.exposeBinding("studioModel", local(desk.model));
  await page.goto(documentUrl);
}

export const openStudio = () => openApp({ url: documentUrl, profile: "Studio", size: "1280,860", ready: (page) => attach(page) });
