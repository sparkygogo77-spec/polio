import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runApp, toFront } from "./app.mjs";

let pinning;
await runApp({
  pipe: "Neon-C-Panel", label: "Neon C Panel",
  out: join(import.meta.dirname, "../../build/neon"),
  buildScript: fileURLToPath(new URL("./build.mjs", import.meta.url)),
  open: async () => (await import("./host.mjs")).openPanel(),
  async focus(page) {
    await toFront(page);
    pinning ??= import("./host.mjs").then(host => host.floatWindow(page.context()))
      .catch(() => {}).finally(() => { pinning = undefined; });
  },
});
