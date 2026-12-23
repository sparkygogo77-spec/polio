// Polio Studio: a window of its own beside the C Panel. `npm run studio` (add `-- --fresh` to build first).
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { runApp } from "../desktop/app.mjs";

await runApp({
  pipe: "Studio", label: "Polio Studio",
  out: join(import.meta.dirname, "../../build/studio"),
  buildScript: fileURLToPath(new URL("./build.mjs", import.meta.url)),
  open: async () => (await import("./host.mjs")).openStudio(),
});
