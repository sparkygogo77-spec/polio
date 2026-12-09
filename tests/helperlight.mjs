/**
 * 🪶 HELPERLIGHT (J, 8 Dec 2026: "i have not run the coordiantor or started a task since yesterday why do i have cpu
 * usage"; "i dont want it running with the polio helper"): an idle Polio Helper starts nothing on its own.
 *   · no 15-minute owners.json rebuild (git against every branch on GitHub) unless a lane is held or running here;
 *   · no idle watch (main.ts passes keep: false; tests/sweep.mjs covers /lanes/chats starting nothing).
 *   node tests/helperlight.mjs
 * Red on base: the interval called rebuildOwners unconditionally and main.ts kept the watch.
 */
import { readFileSync } from "node:fs";

const main = readFileSync(new URL("../helper/server/main.ts", import.meta.url), "utf8");
const queue = readFileSync(new URL("../helper/coordinator/queue.ts", import.meta.url), "utf8");
let failed = 0;
const check = (name, ok) => { console.log(`${ok ? "  ok  " : " FAIL "} ${name}`); if (!ok) failed++; };

const interval = main.match(/setInterval\(([^\n]*rebuildOwners[^\n]*)\)/)?.[1] ?? "";
check("the 15-minute owners rebuild only runs while a lane is held or running", /coordinator\.busy\(\)/.test(interval) && /15 \* 60_000/.test(interval));
check("the queue says when it is busy (a lane held or running)", /busy\(\): boolean \{ return this\.live\(\)\.length > 0; \}/.test(queue));
check("the Helper does not keep the idle watch", /chats: \{ keep: false \}/.test(main) && !/chats: \{ keep: true \}/.test(main));
console.log(failed ? `${failed} failed` : "3/3 passed");
process.exit(failed ? 1 : 0);
