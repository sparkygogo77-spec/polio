// build/studio/v-<stamp>/studio.js, named by current.json once it is whole. The styles ride in the script.
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { bundle, root } from "../desktop/bundle.mjs";

export const build = (out = join(root, "build/studio")) => bundle({ out, entry: join(import.meta.dirname, "studio.tsx"), js: "studio.js" });

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`Built ${(await build()).version}`);
