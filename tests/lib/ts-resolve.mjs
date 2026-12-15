/**
 * 🧺 SWEEPUP: lets a Node test import the app's TypeScript as Next does: extensionless paths, folder index files
 * and the "@/" alias (src/). Node strips the types itself. Use: node --import ./tests/lib/ts-resolve.mjs tests/x.mjs
 */
import { register } from "node:module";
register("./ts-resolve-hooks.mjs", import.meta.url);
