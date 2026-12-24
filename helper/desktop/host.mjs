import { createRequire } from "node:module";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { LIVE_SITE } from "../server/phoneDoor.ts";
import { transcribe } from "./speech.mjs";
import { historyStamp, predict } from "./predict.mjs";
import { readCurrent } from "./versions.mjs";

// Some shared Builder worktrees omit the browser packages. The installed
// Helper already ships the same driver, so the tray can still reopen Neon.
const require = createRequire(import.meta.url);
const roots = [import.meta.dirname];
if (process.env.LOCALAPPDATA) roots.push(join(process.env.LOCALAPPDATA, "Programs", "Polio Helper", "polio"));
export const { chromium } = require(require.resolve("playwright-core", { paths: roots }));

const documentUrl = new URL("./index.html", import.meta.url).href;
const builds = join(import.meta.dirname, "../../build/neon");
const helper = "http://127.0.0.1:47821";
// A local panel may read the dashboard and save feedback, never run a command,
// drive a browser, access pairing credentials or install/update the Helper.
const reads = new Set([
  "/health", "/lanes", "/lanes/pc", "/lanes/usage", "/lanes/tokens", "/lanes/groupchat",
  "/lanes/watch", "/lanes/marks", "/lanes/peek", "/lanes/agent-chats", "/lanes/agent-chats/read", "/lanes/live", "/lanes/timeline", "/lanes/kits",
  "/lanes/verdicts", "/lanes/chats", "/lanes/load", "/lanes/running", "/lanes/doc", "/lanes/looks",
  "/lanes/ideas", "/projects/models", "/limits", "/limits/usage", "/live/lag", "/feed/status",
  "/lanes/file/inspiration-manifest.json", "/ext/nano/neon", "/ext/nano/neon/inbox",
]);
const writes = new Set([
  "/lanes/press", "/lanes/answer", "/lanes/ask", "/lanes/archive", "/lanes/name", "/lanes/groupchat",
  "/ext/nano/neon/wake", // Queue review writes a note to Neon's existing inbox.
  "/limits", // Chats at once picker.
]);

export async function panelRequest(path, method, body) {
  const routes = method === "GET" ? reads : method === "POST" ? writes : null;
  const route = typeof path === "string" ? path.split("?")[0] : "";
  if (!routes?.has(route) || path.includes("#") || (method === "POST" && path !== route)) {
    return { status: 403, text: '{"error":"Open Builder for this action."}' };
  }
  if (method === "POST" && route === "/limits") {
    // C122 Fable Low: a body that is not JSON (or is "null") threw here, and the page saw a broken call, not a refusal.
    let chatSlots;
    try { chatSlots = JSON.parse(body)?.chatSlots; } catch { /* refused below */ }
    if (!Number.isInteger(chatSlots)) return { status: 400, text: '{"error":"Choose a chat count."}' };
    body = JSON.stringify({ chatSlots });
  }
  const response = await fetch(helper + path, {
    method, redirect: "error", signal: AbortSignal.timeout(15000),
    headers: { origin: LIVE_SITE, "content-type": "application/json" },
    body: method === "POST" ? body : undefined,
  });
  let text = await response.text();
  if (route === "/lanes/tokens" && response.ok) {
    // Reuse the panel's existing five-second poll for timestamp-keyed replies.
    try {
      const data = JSON.parse(text);
      if (data && typeof data === "object") { data.neonRevision = historyStamp(); text = JSON.stringify(data); }
    } catch { /* an answer that is not JSON goes to the page as it came */ }
  }
  if (route === "/lanes/groupchat" && response.ok) {
    // Older tray writers put the task ID in "code". The panel expects an
    // array of file changes there. Adapt both the poll and post response.
    try {
      const data = JSON.parse(text), list = (data?.state ?? data)?.messages;
      for (const message of Array.isArray(list) ? list : []) {
        if (!message || typeof message !== "object") continue;
        message.fromId ??= message.from;
        if (typeof message.code === "string") {
          message.task ??= message.code;
          delete message.code;
        }
      }
      text = JSON.stringify(data);
    } catch { /* an answer that is not JSON goes to the page as it came */ }
  }
  return { status: response.status, text };
}

/** The build to open, for a page: its name only. */
export const versionOf = (out) => { const c = readCurrent(out); return c && { version: c.version }; };

export async function attach(page, request = panelRequest, prediction = predict, version = () => versionOf(builds)) {
  const local = fn => ({ frame }, ...args) => {
    if (frame !== page.mainFrame() || frame.url() !== documentUrl) throw new Error("Local panel only");
    return fn(...args);
  };
  await page.exposeBinding("appVersion", local(version));
  await page.exposeBinding("panelRequest", local(request));
  await page.exposeBinding("panelTranscribe", local(transcribe));
  await page.exposeBinding("panelPredict", local(prediction));
  await page.exposeBinding("panelCancel", local(disable => prediction.cancel?.(disable)));
  page.on("close", () => prediction.cancel?.(true));
  await page.goto(documentUrl);
}

// A tab activation alone can leave the native app behind another window.
// Show and pin only the browser process that owns this dedicated profile.
export async function floatWindow(context) {
  const session = await context.browser().newBrowserCDPSession();
  const { processInfo } = await session.send("SystemInfo.getProcessInfo");
  await session.detach();
  const pid = processInfo.find(p => p.type === "browser")?.id;
  if (!Number.isInteger(pid)) throw new Error("No panel window");
  const pin = `
    $ErrorActionPreference = 'Stop'
    Add-Type -Name NeonWindow -Namespace Polio -MemberDefinition '
      [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hgt, uint flags);
      [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int index);
      [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
      [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
      [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr h, int command);
      [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    '
    $handle = (Get-Process -Id ${pid}).MainWindowHandle
    if ($handle -eq [IntPtr]::Zero) { throw 'No Neon window yet' }
    if ([Polio.NeonWindow]::IsIconic($handle)) { [void][Polio.NeonWindow]::ShowWindowAsync($handle, 9) }
    [void][Polio.NeonWindow]::SetForegroundWindow($handle)
    if (![Polio.NeonWindow]::SetWindowPos($handle, [IntPtr](-1), 0, 0, 0, 0, 19)) { throw 'Cannot float panel' }
    Start-Sleep -Milliseconds 150
    $active = [Polio.NeonWindow]::GetForegroundWindow() -eq $handle
    if (([Polio.NeonWindow]::GetWindowLong($handle, -20) -band 8) -eq 0) { throw "Panel $handle not pinned. Foreground $active" }
    Write-Output "Pinned $handle, foreground $active"
  `;
  // Keep just the last result for diagnosing a launch from the hidden tray.
  const log = new URL("../../build/neon/window.log", import.meta.url);
  try {
    const result = await promisify(execFile)("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", pin], { windowsHide: true, timeout: 10000 });
    await writeFile(log, result.stdout.trim()).catch(() => {});
  } catch (error) {
    await writeFile(log, error.stderr || error.message).catch(() => {});
    throw error;
  }
}

/** An app window of its own in the first Chromium browser on this PC, with its own profile. */
export async function openApp({ url, profile, size, ready }) {
  const paths = ["BraveSoftware/Brave-Browser/Application/brave.exe", "Microsoft/Edge/Application/msedge.exe", "Google/Chrome/Application/chrome.exe"];
  const executablePath = paths.flatMap(p => [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA]
    .filter(Boolean).map(dir => join(dir, p))).find(existsSync);
  if (!executablePath) throw new Error("This window needs Brave, Edge or Chrome.");
  const context = await chromium.launchPersistentContext(join(process.env.LOCALAPPDATA, "Polio Helper", profile), {
    executablePath, headless: false, chromiumSandbox: true, viewport: null,
    ignoreDefaultArgs: ["about:blank", "--enable-automation"],
    args: ["--app=" + url, "--window-size=" + size],
  });
  try {
    const page = context.pages().find(p => p.url() === url) ?? context.pages()[0];
    await ready(page);
    await page.bringToFront();
    return page;
  } catch (error) {
    await context.close();
    throw error;
  }
}

export async function openPanel() {
  const page = await openApp({ url: documentUrl, profile: "NeonPanel", size: "530,870", ready: page => attach(page) });
  const context = page.context();
  // Windows can decline to raise an application started in the background.
  // In that case pin it on its first real activation.
  void floatWindow(context).catch(async () => {
    await page.waitForFunction(() => document.hasFocus(), null, { timeout: 0 });
    await floatWindow(context);
  }).catch(() => {});
  return page;
}
