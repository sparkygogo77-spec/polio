/**
 * Node has no `require.context`, the bundlers' way to read a whole folder (`src/features/whatsnew/merges.ts`,
 * `src/features/version/updates.ts`). A test that loads the Builder's files through jiti imports this first:
 *
 *   import "./lib/require-context.mjs";
 *
 * It reads the real folder, next to the file that asks, and gives what the bundlers give: `keys()` as "./name", and the
 * file for a key. Only a `require` has it (jiti makes one per file, with `resolve` and `cache`); no other function does.
 */
import { readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

/** The file that called `require.context`. */
function askedFrom(below) {
  const was = Error.prepareStackTrace, o = {};
  try {
    Error.prepareStackTrace = (_e, sites) => sites;
    Error.captureStackTrace(o, below);
    const f = o.stack[0]?.getFileName();
    if (!f) throw new Error("require.context: the file that asks is not known");
    return f.startsWith("file:") ? fileURLToPath(f) : f;
  } finally { Error.prepareStackTrace = was; }
}

Object.defineProperty(Function.prototype, "context", {
  configurable: true,
  get() {
    if (typeof this.resolve !== "function" || !("cache" in this)) return undefined;
    const load = this;
    return function context(dir, deep = true, match = /^\.\/.*$/) {
      const at = join(dirname(askedFrom(context)), dir);
      const keys = readdirSync(at, { withFileTypes: true, recursive: deep })
        .filter((f) => f.isFile())
        .map((f) => `./${relative(at, join(f.parentPath, f.name)).replaceAll("\\", "/")}`)
        .filter((k) => match.test(k)).sort();
      const ctx = (k) => { if (!keys.includes(k)) throw new Error(`Cannot find module '${k}'`); return load(join(at, k)); };
      return Object.assign(ctx, { keys: () => [...keys] });
    };
  },
  /* A function that is given a `context` of its own keeps it, as before. */
  set(value) { Object.defineProperty(this, "context", { value, writable: true, enumerable: true, configurable: true }); },
});
