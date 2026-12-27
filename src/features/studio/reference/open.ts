/**
 * OPEN ONE PUBLIC PAGE, READ IT, PHOTOGRAPH IT. Server only.
 *
 * Why not the capture: it is a GitHub Actions run, minutes long and needing a
 * token, and this answers while J is still in the dialog. The bounds are the
 * ones `api/studio/element` keeps: the address checked as typed and as
 * resolved, and every request the page makes checked the same way. A fresh
 * browser context each time: no cookies, nothing signed in, nothing typed into
 * the page. Service workers off, video and audio not asked for. One page,
 * nothing followed, a deadline over the whole of it, and the parts and the
 * photograph capped in size.
 *
 * The browser and the two checks are handed in, so the route passes the real
 * ones and a test can open a page it serves itself.
 */
import type { Allowed, Denied } from "../siteFetch.ts";
import { READ_PAGE, WAKE_PAGE } from "./pageRead.ts";
import { summarise, type PageRead, type ReferenceFailure, type ReferenceRecord } from "./model.ts";

export const SHOT_MAX_BYTES = 700_000;
/** How much of the page is photographed, in page pixels. Half that in the picture itself. */
const SHOT_MAX_HEIGHT = 4000;
const WIDTH = 1280;

export interface OpenWith {
  launch: () => Promise<{ newContext: (o: Record<string, unknown>) => Promise<unknown>; close: () => Promise<void> }>;
  gate: (url: string) => Promise<Allowed | Denied>;
  check: (url: string) => Promise<boolean>;
  /** The time this must answer by. */
  until: number;
}

interface Answered { status: () => number; headers: () => Record<string, string>; text: () => Promise<string> }
export interface Routed {
  request: () => { url: () => string; method: () => string; headers: () => Record<string, string>; isNavigationRequest: () => boolean; resourceType: () => string; frame: () => unknown };
  fetch: (o: { url: string; method: string; headers: Record<string, string>; maxRedirects: number; timeout: number; postData?: Buffer }) => Promise<Answered>;
  fulfill: (o: { response?: Answered; status?: number; contentType?: string; body?: string }) => Promise<void>;
  continue: () => Promise<void>;
  abort: (code?: string) => Promise<void>;
}

/** What a CSS string or address says once its escapes are read. */
const unescaped = (s: string) => s.replace(/\\(?:([0-9a-f]{1,6})\s?|\r?\n|([\s\S]))/gi, (_, hex: string | undefined, ch: string | undefined) => {
  const code = hex ? parseInt(hex, 16) : 0;
  return hex ? (code && code <= 0x10ffff ? String.fromCodePoint(code) : "\ufffd") : (ch ?? "");
});

/**
 * A stylesheet's own references made full addresses, against the address it
 * was really read from: each `url(...)` and quoted `@import`. An address
 * already full, `data:`, a `#id` and one that is no address stay as they are,
 * and so do comments and other strings.
 */
export function absoluteCss(css: string, from: string): string {
  const full = (raw: string): string | null => {
    const ref = unescaped(/^["']/.test(raw) ? raw.slice(1, -1) : raw).trim();
    if (!ref || ref.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(ref)) return null;
    try {
      return `"${new URL(ref, from).href.replace(/["\\]/g, "\\$&")}"`;
    } catch {
      return null;
    }
  };
  const words = /\/\*[\s\S]*?\*\/|(@import\s*)("(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*')|url\(\s*("(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|(?:\\[\s\S]|[^\\"'()\s])+)\s*\)|"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'/gi;
  return css.replace(words, (all, at: string | undefined, imported: string | undefined, url: string | undefined) => {
    const to = full(imported ?? url ?? "");
    if (!to) return all;
    return imported ? `${at}${to}` : `url(${to})`;
  });
}

/** How many redirects one request may follow. */
export const MAX_HOPS = 5;

/**
 * EVERY ADDRESS A PAGE LEADS TO IS CHECKED, NOT ONLY THE FIRST.
 *
 * The browser hands a request to its route handler once: where the answer
 * redirects to is followed without asking again, so a public address could
 * lead to a machine inside the network. So each request is asked for here,
 * one hop at a time, each `Location` put to the same check before anything is
 * sent to it, and no more than `MAX_HOPS` of them.
 *
 * A page that moved is opened again at the address it moved to rather than
 * answered in place, or its own links and pictures would resolve against the
 * address it left: `open` does that for the page, and a frame, or a page that
 * moves on by itself later, is handed a one-line page that goes there. A
 * stylesheet that moved is answered in place with its references made full
 * (`absoluteCss`), for the same reason. A module script that moved is not:
 * its relative imports are asked for at the address it left, and not followed.
 *
 * Shared by the element route and the reference read.
 */
export function guardedRoutes({ check, mainFrame, until, skip }: {
  check: (url: string) => Promise<boolean>;
  mainFrame: unknown;
  /** The time the whole read must answer by. */
  until: number;
  /** Requests not worth making at all. */
  skip?: (request: ReturnType<Routed["request"]>) => boolean;
}) {
  let refused = false;
  let opening = false;
  let movedTo: string | null = null;
  const isMain = (req: ReturnType<Routed["request"]>) => {
    try {
      return req.isNavigationRequest() && req.frame() === mainFrame;
    } catch {
      return false; /* A request with no frame is not the page. */
    }
  };
  const handler = async (route: Routed): Promise<void> => {
    const req = route.request();
    const stop = () => route.abort().catch(() => undefined);
    if (skip?.(req)) return stop();
    let at = req.url();
    let method = req.method();
    let headers = { ...req.headers() };
    let postData: Buffer | undefined;
    try {
      for (let hop = 0; ; hop++) {
        if (!(await check(at))) {
          if (isMain(req)) refused = true;
          return await stop();
        }
        /* The page's own (data:, blob:): nothing is asked of anyone. */
        if (!/^https?:/i.test(at)) return hop ? await stop() : await route.continue().catch(() => undefined);
        const res = await route.fetch({ url: at, method, headers, maxRedirects: 0, timeout: Math.max(1_000, until - Date.now()), ...(postData ? { postData } : {}) });
        const status = res.status();
        const to = [301, 302, 303, 307, 308].includes(status) ? res.headers()["location"] : undefined;
        if (!to) {
          if (hop && !req.isNavigationRequest() && req.resourceType() === "stylesheet") {
            const body = absoluteCss(await res.text(), at);
            return await route.fulfill({ response: res, body }).catch(() => undefined);
          }
          if (!hop || !req.isNavigationRequest()) return await route.fulfill({ response: res }).catch(() => undefined);
          if (isMain(req) && opening) {
            movedTo = at;
            /* "aborted" cancels quietly. With no code Chromium loads its own error page, which breaks into the next `goto`. */
            return await route.abort("aborted").catch(() => undefined);
          }
          const href = at.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
          return await route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: `<!doctype html><meta http-equiv="refresh" content="0;url=${href}">` }).catch(() => undefined);
        }
        if (hop >= MAX_HOPS) return await stop();
        const next = new URL(to, at);
        /* What a browser does: a form's answer is read, not sent on, and what signs a request in stays with the site it was for. */
        if ((status === 303 && method !== "HEAD") || (status < 303 && method === "POST")) {
          method = "GET";
          postData = Buffer.alloc(0);
          headers = Object.fromEntries(Object.entries(headers).filter(([k]) => !/^content-/i.test(k)));
        }
        if (next.origin !== new URL(at).origin) headers = Object.fromEntries(Object.entries(headers).filter(([k]) => !/^(authorization|cookie)$/i.test(k)));
        at = next.toString();
      }
    } catch {
      /* It did not answer, or its Location is no address: the request fails, as it would have. */
      return stop();
    }
  };
  /** Open `url` with `goto`, going again where it moved to. `refused` when it led somewhere private. */
  const open = async <A>(url: string, goto: (url: string) => Promise<A>): Promise<{ refused: true } | { refused: false; answer: A }> => {
    opening = true;
    try {
      for (let again = 0; ; again++) {
        movedTo = null;
        try {
          const answer = await goto(url);
          return refused ? { refused: true } : { refused: false, answer };
        } catch (err) {
          if (refused) return { refused: true };
          if (!movedTo || again >= MAX_HOPS) throw err;
          url = movedTo;
        }
      }
    } finally {
      opening = false;
    }
  };
  return { handler, open };
}

type Sock = { url: () => string; connectToServer: () => unknown; close: () => Promise<void> };
interface Page {
  mainFrame: () => unknown;
  url: () => string;
  goto: (url: string, o: Record<string, unknown>) => Promise<{ status: () => number } | null>;
  waitForLoadState: (s: string, o: Record<string, unknown>) => Promise<void>;
  waitForTimeout: (ms: number) => Promise<void>;
  evaluate: (code: string) => Promise<unknown>;
  screenshot: (o: Record<string, unknown>) => Promise<Buffer>;
}
interface Context {
  newPage: () => Promise<Page>;
  route: (pattern: string, handler: (route: Routed) => Promise<void>) => Promise<void>;
  routeWebSocket?: (pattern: RegExp, handler: (ws: Sock) => Promise<void>) => Promise<void>;
}

const fail = (reason: string, message: string): ReferenceFailure => ({ ok: false, reason, message });
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const SIGN_IN = fail("sign-in", "the page asks for a sign-in, and only public pages are read.");
const LATE = fail("timeout", "the page did not finish loading in time.");

/** Under the size cap: less quality first, then less page. */
async function photograph(page: Page, width: number, height: number): Promise<{ shot: Buffer; cut: boolean }> {
  const tall = Math.min(height, SHOT_MAX_HEIGHT);
  const take = (quality: number, h: number) => page.screenshot({ type: "jpeg", quality, fullPage: true, clip: { x: 0, y: 0, width, height: h } });
  let shot = await take(60, tall);
  if (shot.length > SHOT_MAX_BYTES) shot = await take(35, tall);
  if (shot.length <= SHOT_MAX_BYTES) return { shot, cut: height > tall };
  return { shot: await take(35, Math.min(tall, 1800)), cut: true };
}

async function read(url: string, w: OpenWith, browser: { newContext: (o: Record<string, unknown>) => Promise<unknown> }): Promise<{ ok: true; record: ReferenceRecord } | ReferenceFailure> {
  const context = (await browser.newContext({ viewport: { width: WIDTH, height: 900 }, deviceScaleFactor: 0.5, serviceWorkers: "block", acceptDownloads: false })) as Context;
  const page = await context.newPage();
  const mainFrame = page.mainFrame();
  const routes = guardedRoutes({ check: w.check, mainFrame, until: w.until, skip: (req) => req.resourceType() === "media" });
  await context.route("**/*", routes.handler);
  await context.routeWebSocket?.(/.*/, async (ws) => {
    if (await w.check(ws.url())) ws.connectToServer();
    else await ws.close().catch(() => undefined);
  });
  const private_ = fail("private", "that address leads to a private network, and only public pages are read.");
  const opened = await routes.open(url, (u) => page.goto(u, { waitUntil: "domcontentloaded", timeout: Math.max(1_000, w.until - Date.now()) }));
  if (opened.refused || !(await w.check(page.url()))) return private_;
  const status = opened.answer?.status() ?? 200;
  if (status >= 400) return fail("status", status === 401 || status === 403 ? `the page answered ${status}: it is closed to machines or needs a sign-in.` : status === 404 ? "the page answered 404: there is nothing at that address." : `the page answered ${status}.`);
  /* What loads late: until the requests go quiet, up to four seconds. */
  await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => undefined);
  await page.evaluate(WAKE_PAGE);
  await page.waitForTimeout(250);
  const got = (await page.evaluate(READ_PAGE)) as PageRead;
  if (got.signIn && got.parts.length < 25) return SIGN_IN;
  if (got.parts.length < 3) return fail("empty", "the page drew almost nothing to read.");
  const { shot, cut } = await photograph(page, got.width, got.height);
  return { ok: true, record: { ...summarise(got, url), title: got.title, at: Date.now(), shot: shot.toString("base64"), cut } };
}

/** The whole read, answering by `until` whatever the page does. */
export async function readReference(typed: string, w: OpenWith): Promise<{ ok: true; record: ReferenceRecord } | ReferenceFailure> {
  const gate = await w.gate(typed);
  if (!gate.ok) return fail(gate.why, lower(gate.says));
  let browser: Awaited<ReturnType<OpenWith["launch"]>> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    browser = await w.launch();
    const late = new Promise<ReferenceFailure>((done) => { timer = setTimeout(() => done(LATE), Math.max(1_000, w.until - Date.now())); });
    return await Promise.race([read(gate.url, w, browser), late]);
  } catch (e) {
    if (e instanceof Error && e.name === "TimeoutError") return LATE;
    return fail("open", `the page could not be opened (${e instanceof Error ? e.message.split("\n")[0]!.slice(0, 160) : "unknown"}).`);
  } finally {
    clearTimeout(timer);
    await browser?.close().catch(() => undefined);
  }
}
