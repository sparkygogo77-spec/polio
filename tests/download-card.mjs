/**
 * 📥 DOWNLOAD (J, 21 Nov): a chat's finished file downloads from the coordinator panel, and the Builder asks first.
 *
 * Part 1, no browser: the Helper serves only a file named on a row's `files` list, under handovers/open/, as an
 * attachment with its size; any other path (not listed, `..`, outside open/, a listed file that is gone) is refused.
 * Part 2, the Builder (skipped without a URL): the chat's message shows a download card (name, size, version);
 * pressing it shows the Builder's own ask (Save / Cancel); Cancel saves nothing, Save downloads; expanding shows
 * the versions newest first.
 *
 *   node tests/download-card.mjs                         # part 1 only
 *   LANES_FILE=<printed path> node tests/download-card.mjs http://localhost:3094   # both (the dev server must read that LANES_FILE)
 */
import { rmSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

import { makePleo } from "./lib/download-pleo.mjs";

function get(port, path, origin) {
  return new Promise((resolve, reject) => {
    const r = request({ host: "127.0.0.1", port, path, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts).toString("utf8") }));
    });
    r.on("error", reject); r.end();
  });
}

async function partOne() {
  console.log("Part 1: the Helper's download route");
  const L = await import("../helper/server/lanes.ts");
  const Sv = await import("../helper/server/server.ts");
  const Pa = await import("../helper/server/pairing.ts");
  const { dir, lanesFile } = makePleo();
  try {
    const feed = L.forBuilder(JSON.parse((await import("node:fs")).readFileSync(lanesFile, "utf8")));
    const files = feed.coordinators[0].chats[0].files;
    check("the feed carries the chat's files, only the ones inside handovers/open/", files?.length === 2 && files.every((f) => f.path.startsWith("handovers/open/")), JSON.stringify(files?.map((f) => f.path)));
    const helper = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, lanes: { file: lanesFile, beats: join(dir, "beats") } });
    const B = "https://polio-two.vercel.app";
    try {
      const ok = await get(helper.port, "/lanes/download/handovers/open/demo/setup-2.zip", B);
      check("a listed file downloads, as an attachment with its size", ok.status === 200 && ok.body === "PK-two-bigger" && ok.headers["content-length"] === "13" && /^attachment;/.test(ok.headers["content-disposition"] ?? "") && ok.headers["access-control-allow-origin"] === B, `${ok.status} ${ok.headers["content-disposition"]}`);
      check("its type is a zip's", ok.headers["content-type"] === "application/zip", ok.headers["content-type"]);
      const refused = {
        "a file in open/ that no chat lists": "/lanes/download/handovers/open/demo/secret.zip",
        "a listed path outside handovers/open/": "/lanes/download/handovers/notes.md",
        "a listed path that climbs with ..": "/lanes/download/handovers/open/../notes.md",
        "an escaped climb": "/lanes/download/handovers/open/demo/..%2F..%2Fnotes.md",
        "lanes.json itself": "/lanes/download/handovers/lanes.json",
        "a path with a backslash": "/lanes/download/handovers/open/demo%5Csetup-1.zip",
      };
      for (const [what, path] of Object.entries(refused)) {
        const r = await get(helper.port, path, B);
        check(`refused: ${what}`, r.status === 404 && !r.body.includes("outside open") && !r.body.includes("not listed"), `${r.status}`);
      }
      rmSync(join(dir, "handovers", "open", "demo", "setup-1.zip"));
      const gone = await get(helper.port, "/lanes/download/handovers/open/demo/setup-1.zip", B);
      check("refused: a listed file that is gone", gone.status === 404, `${gone.status}`);
      const other = await get(helper.port, "/lanes/download/handovers/open/demo/setup-2.zip", "https://evil.example");
      check("refused: another site's page", other.status === 403, `${other.status}`);
    } finally { await helper.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

await partOne();
const url = process.argv[2];
if (url) {
  const { partTwo } = await import("./download-card-ui.mjs");
  await partTwo(url.replace(/\/$/, ""), check);
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
