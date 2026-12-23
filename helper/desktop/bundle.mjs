// Bundles a desktop window with the tools Next already ships: no Next server and no extra port.
import { createRequire } from "node:module";
import { existsSync, statSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { publish, stampOf } from "./versions.mjs";

const require = createRequire(import.meta.url);
export const root = join(import.meta.dirname, "../..");
const here = import.meta.dirname;

/**
 * `entry` becomes <out>/v-<stamp>/<js>; `styles(dir)` may add more files and answers { files, sources }. Only a whole
 * build is named in current.json, in one swap; a failed one is cleared away and the last good one stays.
 */
export async function bundle({ out, entry, js, styles }) {
  const began = new Date(), version = stampOf(began), dir = join(out, version);
  const swc = require("next/dist/build/swc");
  await swc.loadBindings();
  await mkdir(dir, { recursive: true });
  try {
    const extra = styles ? await styles(dir) : { files: [], sources: [] };
    const read = await pack({ dir, entry, js });
    const file = join(dir, js), made = await swc.minify(await readFile(file, "utf8"), { compress: true, mangle: true, module: false, sourceMap: false });
    await writeFile(file, made.code);
    const sources = [...new Set([...read, ...extra.sources].map((f) => relative(root, f).replaceAll("\\", "/"))
      .filter((f) => !f.startsWith("..") && !/^[a-z]:/i.test(f) && !f.includes("node_modules/") && !f.startsWith("build/")
        && statSync(join(root, f), { throwIfNoEntry: false })?.isFile()))].sort();
    await publish(out, { version, builtAt: began.toISOString(), files: [js, ...extra.files], sources });
    return { version, dir, sources };
  } catch (error) {
    await rm(dir, { recursive: true, force: true });
    throw error;
  }
}

/** Answers with every file the bundler read. */
function pack({ dir, entry, js }) {
  const { webpack } = require("next/dist/compiled/webpack/webpack");
  /* The Builder's own context, once it is there, so its message line and this window share one. */
  const tools = join(root, "src/features/agents/panel/terminalTools.ts");
  return new Promise((resolve, reject) => {
    webpack({
      mode: "production", context: root, entry,
      output: { path: dir, filename: js },
      resolve: {
        extensions: [".tsx", ".ts", ".js", ".mjs", ".json"],
        alias: { "@/features$": join(here, "features.ts"), "@": join(root, "src"), "@site": join(root, "site.config.ts") },
      },
      module: { rules: [{ test: /\.(tsx?|css)$/, loader: join(here, "loader.cjs") }] },
      performance: { hints: false },
      optimization: { minimize: false, concatenateModules: false }, // made small by bundle() above, with Next's own tool
      plugins: [
        new webpack.DefinePlugin({ "process.env": "{}" }),
        new webpack.optimize.LimitChunkCountPlugin({ maxChunks: 1 }),
        ...(existsSync(tools) ? [new webpack.NormalModuleReplacementPlugin(/^\.\/terminalTools$/, tools)] : []),
      ],
    }, (error, stats) => {
      if (error) return reject(error);
      if (stats.hasErrors()) return reject(new Error(stats.toString({ all: false, errors: true })));
      resolve([...stats.compilation.fileDependencies]);
    });
  });
}
