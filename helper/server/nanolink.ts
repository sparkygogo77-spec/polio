/**
 * 🍌 NANOLINK (J, 9 Dec: "connect this chat and neons capabilities and Nano banana 3 capabilities urgently and use it to
 * generate images through the biulder through my plan", "importing images into every prompt in the harness"): Gemini's own
 * page (gemini.google.com, Nano Banana 3 / Neon) driven by the Helper in J's Brave, so every picture is made on J's own
 * Gemini plan, never a paid key.
 *
 *   The window: Brave started by the Helper with its own profile (%LOCALAPPDATA%\PolioHelper\gemini-profile) and a
 *   debugging port on 127.0.0.1 only. No automation flags, so Google lets J sign in there himself, once; the Helper
 *   never sees or types a password. J can watch it work and stop it any time by closing the window.
 *   A job: words plus any number of pictures (pasted in the Builder, or file paths from a chat). The pictures go in
 *   through Gemini's own upload input, the words in its box, Send; the Helper waits for the answer and saves every
 *   picture Gemini made under agents/ext/nano/pics/. "Keep going" sends the next job in the same Gemini chat, which is how
 *   Gemini edits a picture: send it back with the change in words.
 *   Which chat (🤖 GEMINIMAKE, J 11 Dec: "use the same chat for it or allow me to select chats … im not sure what its going
 *   to do when i press make"): a job may name a Gemini chat link (`chatUrl`, one of Gemini's own /app/<id> links, e.g.
 *   a chat an earlier run made); the Helper opens that chat first and sends into it. No link: fresh = a new chat, else
 *   whichever chat the window shows.
 *   Chats: agents/ext/nano/jobs/<id>.json {prompt, pictures?: [paths], fresh?, chatUrl?} → <id>.answer.json {ok, pictures, text}
 *   (agents/nano.mjs prepares one). 🧳 GEMPACK: a chat's job is never sent from here: it waits for J's press (geminiGate.ts).
 *   One job at a time; the rest wait their turn.
 *
 *   Background (J, 9 Dec: "i would want it to seamlessly run in the back within builder"): on by default. The window is
 *   minimised once Gemini is signed in and stays minimised while it works (started with Chromium's no-throttling switches,
 *   so a minimised page keeps going); it comes forward only to sign in, or when J presses Show. The port is kept in
 *   agents/ext/nano/window.json, so a Helper restart finds the same window instead of opening a second one.
 *
 * Unofficial: Google can change its page and break a step; the step that broke is named in the error.
 */
import { GeminiOutError, isOut, markOk, markOut, outOfUsage, plainTime, queueForReturn, readUsage } from "./geminiUsage.ts";
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, normalize, sep } from "node:path";
import { createServer } from "node:net";
import { heldJobs, holdFile, recoverHeld } from "./geminiGate.ts";

export const GEMINI_URL = "https://gemini.google.com/app";
export const NANO_PROMPT_MAX = 30_000;
export const NANO_PICS_MAX = 10;
const PIC_MAX_BYTES = 15 << 20;
/** ♊ NEONLEAD (J, 16 Dec: the Desert Eagle reference failed "Gemini took longer than 5 minutes"): long picture jobs get 15, with a "still working" line each minute. */
export const ANSWER_WAIT_MS = 15 * 60_000;
/** ♊ NEONLEAD: while J has words in Gemini's box (he is typing there), a job waits this long for him before giving up; it never moves the window away from his words. */
export const TYPING_WAIT_MS = 3 * 60_000;
/** With files to read (an audit of code), Gemini gets longer. */
const FILES_WAIT_MS = 20 * 60_000;

/* ---------- the page, as the driver needs it (Playwright's Page, or a test's) ---------- */
export type NanoPage = import("playwright-core").Page;
export type NanoRun = {
  id: string; at: string; prompt: string; picturesIn: string[]; fresh: boolean; from: string;
  state: "waiting" | "working" | "done" | "failed"; step?: string; pictures: string[]; text?: string; error?: string; chatUrl?: string; ms?: number;
  /** 🤖 GEMINIMAKE: the chat this run was asked to go into (its link), when J or a chat picked one. */
  intoChat?: string;
  /** 🧳 GEMPACK: a prepared prompt's name, and the text files that went with it. */
  title?: string; filesIn?: string[];
  /** ♊ GEMREVIEW: the svg and html code blocks of the answer, saved as files (paths under the Pleo folder). Drawn only in the Builder's safe view. */
  drawings?: NanoDrawing[];
  /** ♊ NEONLEAD: Gemini was out of usage; it comes back at this ISO time. */
  out?: string;
};
export type NanoDrawing = { lang: "svg" | "html"; path: string; bytes: number };
/** ♊ GEMREVIEW: at most this many code blocks per answer, each at most this big (a bigger one is left out, and said). */
export const BLOCKS_MAX = 3;
export const BLOCK_MAX_BYTES = 400 * 1024;

export const nanoDir = (pleo: string) => join(pleo, "agents", "ext", "nano");
const runsFile = (pleo: string) => join(nanoDir(pleo), "runs.jsonl");
const settingsFile = (pleo: string) => join(nanoDir(pleo), "settings.json");
const windowFile = (pleo: string) => join(nanoDir(pleo), "window.json");
const readJson = (file: string): Record<string, unknown> => { try { return JSON.parse(readFileSync(file, "utf8")) ?? {}; } catch { return {}; } };
/** Background is on unless J turned it off. */
export const nanoBackground = (pleo: string) => readJson(settingsFile(pleo)).background !== false;
export function setNanoBackground(pleo: string, on: boolean) {
  mkdirSync(nanoDir(pleo), { recursive: true });
  writeAtomic(settingsFile(pleo), JSON.stringify({ ...readJson(settingsFile(pleo)), background: on, savedAt: new Date().toISOString() }, null, 2) + "\n");
}
/**
 * ♊ GEMREVIEW2 (J, 16 Dec: "build the gemini everything"): who leads the coordinator's plans. Claude unless J pressed
 * Gemini in the Builder's settings (saved here) or the Helper was started with POLIO_LEAD=gemini. With Gemini every
 * plan goes to his signed-in Gemini window with no Send each time: the switch is that press (his 11 Dec rule).
 */
export type Lead = "claude" | "gemini" | "auto";
export const LEADS: readonly Lead[] = ["claude", "gemini", "auto"];
const isLead = (x: unknown): x is Lead => LEADS.includes(x as Lead);
/** POLIO_LEAD=gemini or =auto when the Helper started holds the switch there. */
export const leadFromEnv = (env: NodeJS.ProcessEnv = process.env): Lead | null => (env.POLIO_LEAD === "gemini" || env.POLIO_LEAD === "auto" ? env.POLIO_LEAD : null);
/** auto: Claude plans; when Claude's call fails for a limit (usage, rate, quota, credit), that plan goes to Gemini. */
export const nanoLead = (pleo: string, env: NodeJS.ProcessEnv = process.env): Lead => { const l = leadFromEnv(env) ?? readJson(settingsFile(pleo)).lead; return isLead(l) ? l : "claude"; };
export function setNanoLead(pleo: string, lead: Lead) {
  mkdirSync(nanoDir(pleo), { recursive: true });
  writeAtomic(settingsFile(pleo), JSON.stringify({ ...readJson(settingsFile(pleo)), lead, leadSavedAt: new Date().toISOString() }, null, 2) + "\n");
}
const writeAtomic = (file: string, text: string) => { const tmp = `${file}.${process.pid}.tmp`; writeFileSync(tmp, text); renameSync(tmp, file); };

/** Pictures the Builder may show: only ours, only pictures. */
export function nanoPicAllowed(pleo: string, abs: string): boolean {
  const root = normalize(join(nanoDir(pleo))) + sep;
  const n = normalize(abs);
  return n.toLowerCase().startsWith(root.toLowerCase()) && /\.(png|jpe?g|webp)$/i.test(n) && !n.includes("..");
}
/** ♊ GEMREVIEW: a saved code block the Builder may read (as text, never run here): only ours, only .svg or .html. */
export function nanoCodeAllowed(pleo: string, abs: string): boolean {
  const root = normalize(join(nanoDir(pleo), "code")) + sep;
  const n = normalize(abs);
  return n.toLowerCase().startsWith(root.toLowerCase()) && /\.(svg|html)$/i.test(n) && !n.includes("..");
}
const rel = (pleo: string, abs: string) => normalize(abs).slice(normalize(pleo).length + 1).split(sep).join("/");

/* ---------- Brave ---------- */
export function browserExe(env: NodeJS.ProcessEnv = process.env): string | null {
  const la = env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local");
  const pf = env.ProgramFiles ?? "C:\\Program Files", pf86 = env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)";
  const list = [
    env.POLIO_NANO_BROWSER,
    join(la, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
    join(pf, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
    join(pf86, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
    join(pf, "Google", "Chrome", "Application", "chrome.exe"),
    join(pf86, "Microsoft", "Edge", "Application", "msedge.exe"),
  ];
  return list.find((p) => !!p && existsSync(p)) ?? null;
}
export const profileDir = (env: NodeJS.ProcessEnv = process.env) => join(env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"), "PolioHelper", "gemini-profile");

const freePort = () => new Promise<number>((resolve, reject) => {
  const s = createServer(); s.once("error", reject);
  s.listen(0, "127.0.0.1", () => { const p = (s.address() as { port: number }).port; s.close(() => resolve(p)); });
});

/* ---------- the link: one window, one job at a time ---------- */
export type NanoDeps = {
  /** A test hands its own page; the real one starts Brave and connects to it. */
  openPage?: () => Promise<NanoPage>;
  env?: NodeJS.ProcessEnv;
  url?: string;
  now?: () => Date;
};

type Link = { pleo: string; hidden: boolean; page: NanoPage | null; port: number | null; opening: Promise<NanoPage> | null; signedIn: boolean | null; queue: NanoRun[]; current: NanoRun | null; said: string };
const links = new Map<string, Link>();
const linkFor = (pleo: string): Link => { let l = links.get(pleo); if (!l) { l = { pleo, hidden: false, page: null, port: null, opening: null, signedIn: null, queue: [], current: null, said: "" }; links.set(pleo, l); } return l; };

async function openReal(link: Link, deps: NanoDeps): Promise<NanoPage> {
  const pw = await import("playwright-core");
  const env = deps.env ?? process.env;
  if (!link.port) { const w = readJson(windowFile(link.pleo)); if (typeof w.port === "number") link.port = w.port; } // a Helper restart: the same window
  if (link.port) { // the window may still be open from before
    try { const b = await pw.chromium.connectOverCDP(`http://127.0.0.1:${link.port}`, { timeout: 4000 }); return await pickPage(b, deps); } catch { link.port = null; }
  }
  const exe = browserExe(env);
  if (!exe) throw new Error("no Brave, Chrome or Edge found on this PC");
  const port = await freePort();
  const dir = profileDir(env);
  mkdirSync(dir, { recursive: true });
  const child = spawn(exe, [`--remote-debugging-port=${port}`, "--remote-debugging-address=127.0.0.1", `--user-data-dir=${dir}`, "--no-first-run", "--no-default-browser-check",
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", deps.url ?? GEMINI_URL] /* no throttling: a minimised Gemini keeps working */, { detached: true, stdio: "ignore", windowsHide: false });
  child.unref();
  link.port = port;
  try { mkdirSync(nanoDir(link.pleo), { recursive: true }); writeAtomic(windowFile(link.pleo), JSON.stringify({ port, at: new Date().toISOString() }) + "\n"); } catch { /* still works, just not across restarts */ }
  const until = Date.now() + 30_000;
  for (;;) {
    try { const b = await pw.chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 3000 }); return await pickPage(b, deps); } catch (e) {
      if (Date.now() > until) throw new Error(`the Gemini window did not open: ${(e as Error).message.split("\n")[0]}`);
      await new Promise((r) => setTimeout(r, 700));
    }
  }
}
async function pickPage(b: import("playwright-core").Browser, deps: NanoDeps): Promise<NanoPage> {
  const ctx = b.contexts()[0] ?? (await b.newContext());
  const pages = ctx.pages();
  const g = pages.find((p) => p.url().includes("gemini.google.com")) ?? pages[0] ?? (await ctx.newPage());
  if (!g.url().includes("gemini.google.com") && !deps.url) await g.goto(GEMINI_URL, { waitUntil: "domcontentloaded" });
  return g;
}

/** The page, opened once and reopened if J closed the window. */
export async function nanoPage(pleo: string, deps: NanoDeps = {}): Promise<NanoPage> {
  const link = linkFor(pleo);
  if (link.page && !link.page.isClosed()) return link.page;
  link.page = null;
  if (!link.opening) link.opening = (deps.openPage ? deps.openPage() : openReal(link, deps)).finally(() => { link.opening = null; });
  link.page = await link.opening;
  link.page.on("close", () => { if (links.get(pleo) === link) link.page = null; });
  return link.page;
}

/** Minimise or bring back the Gemini window (best effort: a test's headless page has no window). */
export async function showWindow(page: NanoPage, show: boolean): Promise<boolean> {
  try {
    const cdp = await page.context().newCDPSession(page);
    const { windowId } = (await cdp.send("Browser.getWindowForTarget")) as { windowId: number };
    if (show) { await cdp.send("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } }); await page.bringToFront().catch(() => null); }
    else await cdp.send("Browser.setWindowBounds", { windowId, bounds: { windowState: "minimized" } });
    await cdp.detach().catch(() => null);
    return true;
  } catch { if (show) await page.bringToFront().catch(() => null); return false; }
}
/** Hide it if J wants it in the background and it is signed in (signing in needs the window). */
async function tuck(link: Link, page: NanoPage): Promise<void> {
  if (!nanoBackground(link.pleo) || link.signedIn === false) return;
  await showWindow(page, false); link.hidden = true;
}

/** Signed in = Gemini's box is there and no "Sign in" button. */
export async function signedIn(page: NanoPage): Promise<boolean> {
  return page.evaluate(() => {
    const signIn = [...document.querySelectorAll("a, button")].some((e) => /^\s*sign in\s*$/i.test(e.textContent ?? "") || /^sign in$/i.test(e.getAttribute("aria-label") ?? ""));
    const box = !!document.querySelector("rich-textarea [contenteditable=true], .ql-editor[contenteditable=true], [role=textbox][contenteditable=true]");
    return box && !signIn;
  }).catch(() => false);
}

/* ---------- one job on the page ---------- */
const EDITOR = "rich-textarea .ql-editor, .ql-editor[contenteditable=true], [role=textbox][contenteditable=true]";
const RESPONSE = "model-response, [data-test-id=model-response], .model-response";

/** Runs one job on Gemini's page and returns the pictures it made as bytes, plus its words. */
export async function driveOnce(page: NanoPage, job: { prompt: string; pictures: string[]; files?: string[]; fresh: boolean; chatUrl?: string }, url: string, setStep: (s: string) => void, waitMs = ANSWER_WAIT_MS): Promise<{ pictures: { mime: string; data: Buffer }[]; text: string; chatUrl: string; blocks: CodeBlock[]; tooBig: number }> {
  setStep("opening Gemini");
  await waitForJ(page, setStep);
  const into = job.chatUrl ? chatLink(job.chatUrl, url) : null;
  if (job.chatUrl && !into) throw new Error("that chat link is not one of Gemini's chats");
  if (into) { if (sameChat(page.url(), into)) { /* already there */ } else { setStep("opening the chat you picked"); await page.goto(into, { waitUntil: "domcontentloaded" }); } }
  else if (job.fresh || !page.url().includes(new URL(url).host)) await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(EDITOR, { timeout: 30_000 }).catch(() => { throw new Error("Gemini's typing box is not on the page (signed in?)"); });
  if (!(await signedIn(page))) throw new Error("not signed in: sign in to Google in the Gemini window, then try again");
  const before = await page.locator(RESPONSE).count();

  if (job.pictures.length) {
    setStep(`adding ${job.pictures.length} picture${job.pictures.length > 1 ? "s" : ""}`);
    await attach(page, job.pictures);
  }
  if (job.files?.length) { // 🧳 GEMPACK: text files (notes, code) beside the words
    setStep(`adding ${job.files.length} file${job.files.length > 1 ? "s" : ""}`);
    await attach(page, job.files, "text");
  }
  setStep("typing the words");
  const box = page.locator(EDITOR).first();
  await box.click();
  await page.keyboard.insertText(job.prompt);
  setStep("sending");
  const send = page.locator('button[aria-label*="Send" i]:not([disabled]), button.send-button:not([disabled])').first();
  const until = Date.now() + 60_000; // uploads must finish before Send is allowed
  while (!(await send.isVisible().catch(() => false)) || !(await send.isEnabled().catch(() => false))) {
    if (Date.now() > until) throw new Error("Gemini's Send button never woke (an upload stuck?)");
    await page.waitForTimeout(500);
  }
  await send.click();

  setStep("Gemini is making it");
  const t0 = Date.now();
  await page.waitForFunction(([sel, n]) => document.querySelectorAll(sel as string).length > (n as number), [RESPONSE, before] as const, { timeout: 60_000 }).catch(async () => { const o = outOfUsage(await page.evaluate(OUT_TEXT, RESPONSE).catch(() => "")); if (o) throw new GeminiOutError(o); throw new Error("Gemini did not start an answer"); });
  let quiet = 0, lastLen = -1;
  for (;;) {
    if (Date.now() - t0 > waitMs) throw new Error(`Gemini took longer than ${Math.round(waitMs / 60_000)} minutes`);
    await page.waitForTimeout(1000);
    const mins = Math.floor((Date.now() - t0) / 60_000);
    if (mins >= 1) setStep(`Gemini is still working (${mins} min of ${Math.round(waitMs / 60_000)})`);
    const s = await page.evaluate((sel) => {
      const all = document.querySelectorAll(sel); const last = all[all.length - 1] as HTMLElement | undefined;
      const stop = !!document.querySelector('button[aria-label*="Stop" i], button[aria-label*="Cancel" i], button.stop-button');
      const imgs = last ? [...last.querySelectorAll("img")].filter((i) => (i as HTMLImageElement).naturalWidth >= 200 && !(i as HTMLImageElement).src.startsWith("data:image/svg")).length : 0;
      const loading = !!last?.querySelector('[class*="loading" i], [class*="thinking" i][class*="active" i], mat-progress-spinner, mat-progress-bar');
      const rawText = (last?.innerText ?? "").trim();
      const onlyThinking = /^show thinking\s*$/i.test(rawText);
      return { len: rawText.length + imgs * 1000, stop, loading, onlyThinking };
    }, RESPONSE);
    if (s.len < 1000) { const o = outOfUsage(await page.evaluate(OUT_TEXT, RESPONSE).catch(() => "")); if (o) throw new GeminiOutError(o); } // ♊ NEONLEAD: out of usage is said at once, not after 15 minutes
    quiet = !s.stop && !s.loading && !s.onlyThinking && s.len === lastLen && s.len > 0 ? quiet + 1 : 0;
    lastLen = s.len;
    if (quiet >= 6) break;
  }

  setStep("saving the pictures");
  const last = page.locator(RESPONSE).last();
  /* ♊ GEMREVIEW fix: strip raw SVG/HTML code blocks and UI chrome from run.text so the 2 KB Claude context keeps real prose. */
  const text = (await last.evaluate((el) => {
    const clone = el.cloneNode(true) as HTMLElement;
    for (const btn of clone.querySelectorAll('button, [class*="copy-button" i]')) btn.remove();
    for (const pre of clone.querySelectorAll("pre")) {
      const c = (pre.textContent ?? "").trim().slice(0, 400).toLowerCase();
      if (/^(<\?xml|<!--|<svg|<!doctype html|<html)/.test(c)) {
        const note = document.createElement("span");
        note.textContent = " [drawing saved] ";
        (pre.closest("code-block") ?? pre).replaceWith(note);
      }
    }
    return (clone.innerText ?? clone.textContent ?? "").trim();
  }).catch(async () => (await last.innerText().catch(() => "")).trim())).slice(0, 60_000);
  const imgs = last.locator("img");
  const pictures: { mime: string; data: Buffer }[] = [];
  for (let i = 0, n = await imgs.count(); i < n; i++) {
    const img = imgs.nth(i);
    const ok = await img.evaluate((e) => (e as HTMLImageElement).naturalWidth >= 200 && !(e as HTMLImageElement).src.startsWith("data:image/svg")).catch(() => false);
    if (!ok) continue;
    const got = await img.evaluate(async (e) => { // full size where the page lets us read it
      const el = e as HTMLImageElement;
      const b64 = async (b: Blob) => { const buf = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let k = 0; k < buf.length; k += 0x8000) s += String.fromCharCode(...buf.subarray(k, k + 0x8000)); return btoa(s); };
      try {
        const r = await fetch(el.src, { credentials: "include" });
        if (r.ok) { const b = await r.blob(); return { mime: b.type || "image/png", b64: await b64(b) }; }
      } catch { /* a blob: address Gemini already let go of: draw it instead */ }
      try { // ♊ NEONLEAD (live run, 16 Dec): Gemini's pictures are blob: addresses that no longer fetch, but draw on a canvas at full size
        const c = document.createElement("canvas"); c.width = el.naturalWidth; c.height = el.naturalHeight;
        c.getContext("2d")!.drawImage(el, 0, 0);
        const b = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));
        return b ? { mime: "image/png", b64: await b64(b) } : null;
      } catch { return null; }
    }).catch(() => null);
    if (got && got.b64) pictures.push({ mime: got.mime, data: Buffer.from(got.b64, "base64") });
    else { // as shown, if the page will not hand it over; a minimised window cannot be photographed: that picture stays in Gemini, the answer is kept
      await img.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => null);
      const shot = await img.screenshot({ timeout: 15_000 }).catch(() => null);
      if (shot) pictures.push({ mime: "image/png", data: shot });
    }
  }
  setStep("saving the drawings");
  const { blocks, tooBig } = await readBlocks(last);
  return { pictures, text, chatUrl: page.url(), blocks, tooBig };
}

/** ♊ NEONLEAD: J's words in Gemini's box = he is typing there. Wait for him (his words are never cleared or sent). */
/** ♊ NEONLEAD: the words where Gemini says usage ran out: a short last answer, and any banner or alert. */
const OUT_TEXT = (sel: string) => {
  const all = document.querySelectorAll(sel); const last = all[all.length - 1] as HTMLElement | undefined;
  const lastText = (last?.innerText ?? "").trim();
  const bars = [...document.querySelectorAll('[role="alert"], [role="status"], mat-snack-bar-container, snack-bar-container, [class*="upsell" i], [class*="quota" i], [class*="limit" i]')].map((e) => (e as HTMLElement).innerText ?? "").join(" \n ");
  return (lastText.length < 1000 ? lastText : "") + " \n " + bars.slice(0, 3000);
};

export async function waitForJ(page: NanoPage, setStep: (s: string) => void, maxMs = TYPING_WAIT_MS): Promise<void> {
  const typed = () => page.evaluate((sel) => { const e = document.querySelector(sel); return !!e && !!(e.textContent ?? "").trim(); }, EDITOR).catch(() => false);
  const until = Date.now() + maxMs;
  while (await typed()) {
    if (Date.now() > until) throw new Error("you were typing in Gemini's box, so nothing was sent (it goes at the next press)");
    setStep("waiting: you are typing in Gemini");
    await page.waitForTimeout(2000);
  }
}

/* ---------- ♊ GEMREVIEW: the answer's svg and html code blocks ---------- */
export type CodeBlock = { lang: "svg" | "html"; code: string };
/**
 * The rendered page has no ``` fences: a code block is a <pre> (Gemini wraps it in <code-block> with the language
 * written in its header). Its language comes from that header, the code's class or data-language, or the code itself
 * (`<svg`, `<!doctype html`). Other languages are left in the text. Read only; nothing on the page is run.
 */
export async function readBlocks(last: import("playwright-core").Locator): Promise<{ blocks: CodeBlock[]; tooBig: number }> {
  return last.evaluate((el, [max, cap]) => {
    const blocks: { lang: "svg" | "html"; code: string }[] = [];
    let tooBig = 0;
    for (const pre of el.querySelectorAll("pre")) {
      if (blocks.length >= max) break;
      const codeEl = pre.querySelector("code") ?? pre;
      const code = (codeEl.textContent ?? "").trim();
      if (!code) continue;
      const box = pre.closest("code-block, [class*=code-block], [data-test-id*=code-block]");
      const head = box?.querySelector("[class*=decoration], [class*=header], [class*=language], [data-language]");
      const label = [codeEl.getAttribute("class"), codeEl.getAttribute("data-language"), pre.getAttribute("data-language"), head?.getAttribute("data-language"), head?.textContent?.slice(0, 40)].filter(Boolean).join(" ").toLowerCase();
      const start = code.slice(0, 600).toLowerCase();
      const lang = /^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/.test(start) || (/\bsvg\b/.test(label) && start.includes("<svg")) ? "svg"
        : /^(<!--[\s\S]*?-->\s*)*(<!doctype html|<html[\s>])/.test(start) || /\bhtml\b/.test(label) ? "html" : null;
      if (!lang) continue;
      if (new Blob([code]).size > cap) { tooBig++; continue; }
      blocks.push({ lang, code });
    }
    return { blocks, tooBig };
  }, [BLOCKS_MAX, BLOCK_MAX_BYTES] as const).catch(() => ({ blocks: [], tooBig: 0 }));
}

/** Pictures in through Gemini's own upload input; a paste into the box if that input is gone. */
async function attach(page: NanoPage, files: string[], kind: "image" | "text" = "image"): Promise<void> {
  const previews = async () => page.evaluate(() => document.querySelectorAll('uploader-file-preview, [data-test-id*="file-preview" i], .file-preview, .attachment-preview img, [class*="file-preview" i]').length).catch(() => 0);
  const had = await previews();
  const inputs = page.locator('input[type="file"]');
  let done = false;
  for (let i = 0, n = await inputs.count(); i < n && !done; i++) {
    const accept = (await inputs.nth(i).getAttribute("accept").catch(() => null)) ?? "";
    if (accept && !(kind === "image" ? /image|\*/ : /text|\.txt|\.md|(^|,)\s*\*/).test(accept)) continue;
    try { await inputs.nth(i).setInputFiles(files, { timeout: 5000 }); done = true; } catch { /* try the next input */ }
  }
  if (!done) { // open "Upload & tools" → "Upload files", catch the file chooser
    const tools = page.locator('button[aria-label*="Upload" i]').first();
    if (await tools.isVisible().catch(() => false)) {
      await tools.click().catch(() => null);
      const item = page.locator('button[aria-label*="Upload files" i], [role=menuitem]:has-text("Upload")').first();
      const chooser = page.waitForEvent("filechooser", { timeout: 6000 }).catch(() => null);
      await item.click({ timeout: 4000 }).catch(() => null);
      const fc = await chooser;
      if (fc) { await fc.setFiles(files); done = true; }
    }
  }
  if (!done) throw new Error("Gemini's upload is not on the page");
  const want = had + Math.max(1, files.length);
  const until = Date.now() + 45_000;
  while ((await previews()) < want && Date.now() < until) await page.waitForTimeout(400);
  if (kind === "text" && (await previews()) < had + 1) throw new Error("Gemini did not take the files"); // never the words without what they are about
}

/* ---------- which chat (🤖 GEMINIMAKE) ---------- */
/** A Gemini chat link, cleaned (no query or hash), when it is one of Gemini's own chats on the same site as `base`; else null. */
export function chatLink(u: unknown, base: string = GEMINI_URL): string | null {
  if (typeof u !== "string" || u.length > 400) return null;
  try {
    const x = new URL(u), b = new URL(base);
    if (x.origin !== b.origin || !/^(\/u\/\d{1,2})?\/app\/[A-Za-z0-9_-]{4,80}$/.test(x.pathname)) return null;
    return x.origin + x.pathname;
  } catch { return null; }
}
const sameChat = (a: string, b: string) => { try { const x = new URL(a), y = new URL(b); return x.origin === y.origin && x.pathname === y.pathname; } catch { return false; } };

/* ---------- the queue ---------- */
const newId = (d: Date) => `${d.toISOString().replace(/[-:T]/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 6)}`;
const extOf = (mime: string) => (/jpe?g/.test(mime) ? "jpg" : /webp/.test(mime) ? "webp" : "png");

export function readRuns(pleo: string, max = 30, keep: (r: NanoRun) => boolean = () => true): NanoRun[] {
  try {
    const lines = readFileSync(runsFile(pleo), "utf8").trim().split("\n").filter(Boolean);
    const byId = new Map<string, NanoRun>();
    for (const l of lines) { try { const r = JSON.parse(l) as NanoRun; byId.set(r.id, r); } catch { /* a cut line */ } }
    return [...byId.values()].filter(keep).slice(-max).reverse();
  } catch { return []; }
}
const logRun = (pleo: string, r: NanoRun) => { mkdirSync(nanoDir(pleo), { recursive: true }); appendFileSync(runsFile(pleo), JSON.stringify(r) + "\n"); };

/** A picture path a chat gave: absolute, or under the Pleo folder; a picture, and not too big. */
export function checkPicture(pleo: string, p: string): string | null {
  if (typeof p !== "string" || !p) return null;
  const abs = /^[A-Za-z]:[\\/]|^[\\/]/.test(p) ? normalize(p) : normalize(join(pleo, p));
  if (!/\.(png|jpe?g|webp|gif)$/i.test(abs)) return null;
  try { const s = statSync(abs); return s.isFile() && s.size <= PIC_MAX_BYTES ? abs : null; } catch { return null; }
}

/** Saves pictures the Builder sent ({mime, data base64}) so Gemini's upload can take them as files. */
export function savePasted(pleo: string, id: string, pics: unknown): string[] {
  if (!Array.isArray(pics)) return [];
  const dir = join(nanoDir(pleo), "in");
  mkdirSync(dir, { recursive: true });
  const out: string[] = [];
  pics.slice(0, NANO_PICS_MAX).forEach((p, i) => {
    const x = p as { mime?: unknown; data?: unknown; path?: unknown };
    if (typeof x?.path === "string") { const ok = checkPicture(pleo, x.path); if (ok) out.push(ok); return; }
    if (typeof x?.data !== "string" || typeof x.mime !== "string" || !/^image\/(png|jpe?g|webp|gif)$/.test(x.mime)) return;
    const buf = Buffer.from(x.data, "base64");
    if (!buf.length || buf.length > PIC_MAX_BYTES) return;
    const f = join(dir, `${id}-${i + 1}.${extOf(x.mime)}`);
    writeFileSync(f, buf); out.push(f);
  });
  return out;
}

/** Queues one job; resolves when it is done or failed. */
export function queueNano(pleo: string, job: { prompt: string; pictures: string[]; fresh: boolean; from: string; id?: string; chatUrl?: string; files?: string[]; title?: string }, deps: NanoDeps = {}): { run: NanoRun; done: Promise<NanoRun> } {
  const link = linkFor(pleo);
  const now = (deps.now ?? (() => new Date()))();
  const run: NanoRun = { id: job.id ?? newId(now), at: now.toISOString(), prompt: job.prompt.slice(0, NANO_PROMPT_MAX), picturesIn: job.pictures.map((p) => (normalize(p).toLowerCase().startsWith(normalize(pleo).toLowerCase() + sep) ? rel(pleo, p) : p)), fresh: job.chatUrl ? false : job.fresh, from: job.from, state: "waiting", pictures: [] };
  if (job.chatUrl) run.intoChat = job.chatUrl;
  if (job.title) run.title = job.title.slice(0, 200);
  if (job.files?.length) run.filesIn = job.files;
  link.queue.push(run);
  const done = new Promise<NanoRun>((resolve) => { (run as NanoRun & { _done?: (r: NanoRun) => void })._done = resolve; });
  void pump(pleo, deps);
  return { run, done };
}

/** ♊ NEONLEAD: only J's own sends (a Send, Send all, ＋ Models) queue the return send; Neon's rounds and Lead plans wait for their watcher. */
const pressedByJ = (r: NanoRun) => r.from !== "coordinator" && !(r.from === "neon" && !r.title?.startsWith("♊ Send all"));

async function pump(pleo: string, deps: NanoDeps): Promise<void> {
  const link = linkFor(pleo);
  if (link.current) return;
  const run = link.queue.shift();
  if (!run) return;
  link.current = run;
  const t0 = Date.now();
  const use = readUsage(pleo);
  if (isOut(use)) { // ♊ NEONLEAD: while out, nothing goes to Gemini; the press waits in the one queue
    run.state = "failed"; run.error = `Gemini is out of usage until ${plainTime(new Date(use.until!))}; it goes out by itself then`; run.out = use.until;
    if (pressedByJ(run)) queueForReturn(pleo, run.intoChat);
    run.ms = 0;
    const { _done, ...plain } = run as NanoRun & { _done?: (r: NanoRun) => void };
    logRun(pleo, plain); link.current = null; _done?.(plain); void pump(pleo, deps);
    return;
  }
  run.state = "working";
  let back: { page: NanoPage; url: string } | null = null; // ♊ GEMREVIEW2: a Lead plan leaves J's chat where it was
  try {
    const page = await nanoPage(pleo, deps);
    if (run.from === "coordinator" || run.from === "neon") back = { page, url: page.url() }; // ♊ NEONLEAD: Neon's round too
    if (nanoBackground(pleo) && !link.hidden) await tuck(link, page);
    const abs = run.picturesIn.map((p) => checkPicture(pleo, p)).filter((p): p is string => !!p);
    const got = await driveOnce(page, { prompt: run.prompt, pictures: abs, files: run.filesIn, fresh: run.fresh, chatUrl: run.intoChat }, deps.url ?? GEMINI_URL, (s) => { run.step = s; }, run.filesIn?.length ? FILES_WAIT_MS : ANSWER_WAIT_MS);
    link.signedIn = true;
    const dir = join(nanoDir(pleo), "pics");
    mkdirSync(dir, { recursive: true });
    run.pictures = got.pictures.map((p, i) => { const f = join(dir, `${run.id}-${i + 1}.${extOf(p.mime)}`); writeFileSync(f, p.data); return rel(pleo, f); });
    if (got.blocks.length) { // ♊ GEMREVIEW: each drawing a file beside pics/, only its path in runs.jsonl
      const cd = join(nanoDir(pleo), "code");
      mkdirSync(cd, { recursive: true });
      run.drawings = got.blocks.map((b, i) => { const f = join(cd, `${run.id}-${i + 1}.${b.lang}`); writeFileSync(f, b.code); return { lang: b.lang, path: rel(pleo, f), bytes: Buffer.byteLength(b.code) }; });
    }
    run.text = got.text; run.chatUrl = got.chatUrl; run.state = "done";
    markOk(pleo);
    if (!run.pictures.length) run.step = run.drawings?.length ? `Gemini answered in words and ${run.drawings.length} drawing${run.drawings.length > 1 ? "s" : ""} (open Review)` : "Gemini answered in words only (ask it to make or edit a picture)";
    if (got.tooBig) run.step = `${run.step ?? ""}${run.step ? " · " : ""}${got.tooBig} code block${got.tooBig > 1 ? "s" : ""} over ${BLOCK_MAX_BYTES >> 10} KB left out`;
  } catch (e) {
    run.state = "failed"; run.error = String((e as Error).message ?? e).split("\n")[0]!.slice(0, 400);
    if (e instanceof GeminiOutError) { markOut(pleo, e); if (pressedByJ(run)) queueForReturn(pleo, run.intoChat); run.out = e.until.toISOString(); }
    if (/not signed in/.test(run.error)) { link.signedIn = false; if (link.page) { await showWindow(link.page, true); link.hidden = false; } } // sign-in needs the window
  }
  if (back && !back.page.isClosed() && back.page.url() !== back.url && /\/app(\/|$)/.test(back.url)) await back.page.goto(back.url, { waitUntil: "domcontentloaded" }).catch(() => undefined);
  run.ms = Date.now() - t0;
  if (run.state === "done") run.step = run.pictures.length ? undefined : run.step;
  const { _done, ...plain } = run as NanoRun & { _done?: (r: NanoRun) => void };
  logRun(pleo, plain);
  link.current = null;
  _done?.(plain);
  void pump(pleo, deps);
}

/** What the Builder shows: the window, signed in or not, what runs now, the queue, the recent runs. */
export async function nanoState(pleo: string, deps: NanoDeps = {}, check = false) {
  const link = linkFor(pleo);
  const open = !!link.page && !link.page.isClosed();
  if (check && open && !link.current) link.signedIn = await signedIn(link.page!);
  const strip = (r: NanoRun) => { const { _done, ...x } = r as NanoRun & { _done?: unknown }; void _done; return x; };
  return {
    ok: true as const, open, signedIn: link.signedIn, background: nanoBackground(pleo), hidden: open && link.hidden, browser: !!(deps.openPage || browserExe(deps.env ?? process.env)),
    /* 🧳 GEMPACK: what chats prepared and J has not answered yet. Sent only by his press. */
    held: heldJobs(pleo),
    now: link.current ? strip(link.current) : null, waiting: link.queue.map(strip), runs: readRuns(pleo, 30, (r) => r.from !== "coordinator" && r.title !== "♊ Neon round") /* ♊ NEONLEAD: Neon's rounds are on its own row */ /* ♊ GEMREVIEW2: Lead plans are not J's pictures or chats */, said: link.said,
    /* 🤖 GEMINIMAKE: this Helper sends into a chat J picks (a Builder seeing no `chats` says to update the Helper), and the chat the window shows now. */
    chats: true as const, chatNow: open ? chatLink(link.page!.url(), deps.url ?? GEMINI_URL) : null,
    /* ♊ NEONLEAD: Gemini out of usage, and until when (agents/ext/nano/usage.json) */
    usage: readUsage(pleo),
  };
}

/** Opens (or brings back) the Gemini window: show = in front (to sign in or watch), else started and tucked away. */
export async function nanoOpen(pleo: string, deps: NanoDeps = {}, show = true) {
  const page = await nanoPage(pleo, deps);
  const link = linkFor(pleo);
  link.signedIn = await signedIn(page);
  if (show || !link.signedIn) { await showWindow(page, true); link.hidden = false; } else await tuck(link, page);
  return { ok: true as const, signedIn: link.signedIn, hidden: link.hidden,
    says: !link.signedIn ? "The Gemini window is open: sign in to Google there (once), then come back." : link.hidden ? "Gemini is running in the background, signed in." : "Gemini is open in front, signed in." };
}
/** Hides the window again (background), or turns background on/off. */
export async function nanoWindow(pleo: string, b: { hide?: unknown; background?: unknown }) {
  const link = linkFor(pleo);
  if (typeof b.background === "boolean") setNanoBackground(pleo, b.background);
  if (b.hide === true && link.page && !link.page.isClosed()) { if (link.signedIn === false) return { ok: false as const, error: "sign in first: the window stays up until Gemini is signed in" }; await showWindow(link.page, false); link.hidden = true; }
  return { ok: true as const, background: nanoBackground(pleo), hidden: link.hidden };
}

/* ---------- chats: jobs as files ---------- */
/** 🧳 GEMPACK: a job file a chat drops is put on J's waiting list; nothing is sent from here. */
export function watchNanoJobs(pleo: string, everyMs = 3000): () => void {
  const dir = join(nanoDir(pleo), "jobs");
  recoverHeld(pleo);
  const tick = () => {
    let names: string[] = [];
    try { names = readdirSync(dir); } catch { return; }
    for (const n of names) if (/^[a-z0-9-]{1,60}\.json$/i.test(n) && !existsSync(join(dir, n.replace(/\.json$/i, ".answer.json")))) holdFile(pleo, "nano", join(dir, n)); // half-written: next tick
  };
  const t = setInterval(tick, everyMs);
  t.unref?.();
  tick();
  return () => clearInterval(t);
}
