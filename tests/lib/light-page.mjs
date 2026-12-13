/**
 * 📏 SIZECHART: one Builder part in a page of its own, with no dev server: the part's real code bundled (next's own
 * webpack, types stripped by typescript) into one script the test hands to the browser. For a PC too short of memory to
 * hold a dev server. It proves the part, not the Builder round it: say so when you use it.
 *
 *   const js = await bundle("tests/lib/sizechart-light.tsx");   // a string
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url)), req = createRequire(path.join(root, "package.json"));
export async function bundle(entry) {
  const webpack = req("next/dist/compiled/webpack/webpack-lib"), out = fs.mkdtempSync(path.join(os.tmpdir(), "light-page-"));
  const loader = path.join(out, "ts-loader.cjs");
  fs.writeFileSync(loader, `const ts=require(${JSON.stringify(req.resolve("typescript"))});module.exports=function(s){return ts.transpileModule(s,{fileName:this.resourcePath,compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,isolatedModules:true}}).outputText}`);
  const stats = await new Promise((res, rej) => webpack({
    mode: "development", devtool: false, target: "web", context: root, entry: path.join(root, entry), cache: false,
    output: { path: out, filename: "page.js", publicPath: "/" },
    resolve: { extensions: [".tsx", ".ts", ".mjs", ".js", ".json"], alias: { "@site": path.join(root, "site.config.ts"), "@": path.join(root, "src") }, modules: [path.join(root, "node_modules"), "node_modules"], fallback: { fs: false, path: false, module: false } },
    module: { rules: [{ test: /\.tsx?$/, use: [loader] }, { test: /\.css$/, type: "asset/source" }, { test: /\.m?js$/, resolve: { fullySpecified: false } }] },
    plugins: [new webpack.DefinePlugin({ "process.env.NODE_ENV": '"development"', "process.env": "({})" }), new webpack.optimize.LimitChunkCountPlugin({ maxChunks: 1 })],
  }, (e, s) => (e ? rej(e) : res(s))));
  const bad = stats.compilation.errors;
  if (bad.length) { fs.rmSync(out, { recursive: true, force: true }); throw new Error(`${bad.length} bundle errors: ${bad.slice(0, 5).map((b) => b.message.slice(0, 260)).join("\n")}`); }
  const js = fs.readFileSync(path.join(out, "page.js"), "utf8");
  fs.rmSync(out, { recursive: true, force: true });
  return js;
}
