// Opens one desktop window and stays until it is closed. Shared by the C Panel and Polio Studio.
import { spawn } from "node:child_process";
import { userInfo } from "node:os";
import { join } from "node:path";
import { claim } from "./singleton.mjs";
import { isStale, readCurrent } from "./versions.mjs";

const root = join(import.meta.dirname, "../..");

/** What to do about the build before a window opens. Pure but for reading file times. */
export function buildPlan(out, { fresh = false, from = root } = {}) {
  const current = readCurrent(out);
  if (!current || fresh) return "first"; // nothing whole to show yet, or asked for with --fresh
  return isStale(from, current) ? "beside" : "none";
}

/** Puts a window that is already open in front, out of the taskbar if need be. */
export async function toFront(page) {
  const session = await page.context().newCDPSession(page);
  try {
    const { windowId, bounds } = await session.send("Browser.getWindowForTarget");
    if (bounds.windowState === "minimized") await session.send("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
    await page.bringToFront();
  } finally { await session.detach(); }
}

/**
 * `pipe` makes it the only one: a second launch puts the first one in front. With changed source the last good build opens
 * at once and the new one is made in a process of its own (this one answers the window's every call); the window then says
 * "Update ready" and waits for J.
 */
export async function runApp({ pipe, label, out, buildScript, open, focus = toFront }) {
  let page, closing = false, builder;
  const owner = await claim(String.raw`\\.\pipe\Polio-${pipe}-${userInfo().username}`, async () => {
    if (closing || page?.isClosed()) return false;
    if (page) await focus(page);
    return !closing && !page?.isClosed();
  });
  if (!owner) return;
  try {
    console.log(`Opening ${label}…`);
    const plan = buildPlan(out, { fresh: process.argv.includes("--fresh") });
    if (plan !== "none") {
      builder = spawn(process.execPath, [buildScript], { cwd: root, windowsHide: true, stdio: "inherit" });
      const built = new Promise((done, fail) => builder.once("error", fail).once("exit", (code) => (code === 0 ? done() : fail(new Error(`${label} did not build (exit ${code})`)))));
      if (plan === "first") await built;
      else built.catch((e) => console.error(`${e.message}. The last good build stays open.`));
    }
    page = await open();
    console.log(`${label} is open. Close the window to exit.`);
    if (!page.isClosed()) await page.waitForEvent("close", { timeout: 0 });
  } finally {
    closing = true;
    builder?.kill();
    try { await page?.context().close(); } finally { owner.close(); }
  }
}
