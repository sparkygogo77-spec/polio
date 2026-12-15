/**
 * 🧺 LEFTOVERS item 1 (👍 VERDICT's "Not done"): the places that still had the old one-press Choose now carry the shared
 * (🎚 RATESEND2) Pick keys are gone everywhere: a 10 is the pick and nothing goes until Send.
 *   1. the in-chat question (QuestionInChat)        data-chat-question-choose
 *   2. the swap view's bottom strip (RoundSwap)     data-swap-choose, Pick alone; the rating is the rail (⭐ RATEPLUS)
 *   3. the Feed tiles (FeedView, on the PC)         data-feed-pick
 *   4. the hub's question box (ModPage)             data-hub-choose
 *   5. the C-Panel round boxes (AgentsManager)      data-manager-round-choose
 *   6. the C-Panel question page (AgentsManager)    data-manager-choose
 *   7. VerdictButtons takes `up`
 * Source-level (no server): node tests/leftovers-verdict.mjs. The browser side runs in tests/round-swap.mjs (two-press Pick).
 */
import fs from "node:fs";

let fail = 0;
const check = (name, ok, info = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : ` ${info}`}`); if (!ok) fail++; };
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

const places = [
  ["1. in-chat question", "src/features/agents/coordpanel/QuestionInChat.tsx", "data-chat-question-choose"],
  ["3. Feed tiles", "src/features/feed/FeedView.tsx", "data-feed-pick"],
  ["4. hub question", "src/features/hub/ModPage.tsx", "data-hub-choose"],
  ["5. C-Panel round boxes", "src/features/agents/AgentsManager.tsx", "data-manager-round-choose"],
  ["6. C-Panel question page", "src/features/agents/AgentsManager.tsx", "data-manager-choose"],
];
/* 🎚 RATESEND (J, 13 Dec: "remove the pick buttons, lets go to ratings, 10 is a pick"): no place keeps a Pick key. */
for (const [name, file, attr] of places) {
  const src = read(file);
  check(`${name}: no Pick key (${attr} gone from VerdictButtons)`, !new RegExp(`pickAttrs=\\{\\{ "${attr}"`).test(src), file);
}
check("5. the round box has no one-press Choose button left", !/data-manager-round-choose=\{o\.key\}/.test(read("src/features/agents/AgentsManager.tsx")));
const swap = read("src/features/agents/RoundSwap.tsx");
check("2. the swap strip has no Pick key, and the rating stands beside the picture", !/data-verdict-button="pick" data-swap-choose=/.test(swap) && /<RateRail\b/.test(swap));
check("8. the phone page marks a 10 and sends on Send only", /data-phone-send=/.test(read("src/features/phone/PhonePage.tsx")) && !/data-phone-pick=/.test(read("src/features/phone/PhonePage.tsx")));

console.log(fail ? `\n${fail} failed` : "\nall passed");
process.exit(fail ? 1 : 0);
