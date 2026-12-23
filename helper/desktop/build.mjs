// The same TSX and Tailwind styles as Builder, in a new folder each time: build/neon/v-<stamp>/, named by current.json.
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { readFile, writeFile } from "node:fs/promises";
import { bundle, root } from "./bundle.mjs";

export const out = join(root, "build/neon");

export async function build(to = out) {
  return bundle({
    out: to, entry: join(import.meta.dirname, "panel.tsx"), js: "panel.js",
    async styles(dir) {
      const [{ default: tailwind }, { default: postcss }] = await Promise.all([import("@tailwindcss/postcss"), import("postcss")]);
      const from = join(root, "src/app/globals.css");
      const made = await postcss([tailwind({ base: root })]).process(await readFile(from, "utf8"), { from });
      await writeFile(join(dir, "panel.css"), made.css.replaceAll('url("/construct/', 'url("../../../public/construct/'));
      return { files: ["panel.css"], sources: [from, ...made.messages.filter((m) => m.type === "dependency").map((m) => m.file)] };
    },
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`Built ${(await build()).version}`);
