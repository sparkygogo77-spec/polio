#!/usr/bin/env node
/**
 * 🧩 CPANELLEFT (J, 8 Dec), no server:
 *   - "I need to be able to prompt fix each update": every What's new line has a Fix key whose words go to the chat that made it;
 *   - "put the picture inline … instead of the "picture 1"": a sent line's `[picture N]` is drawn as the picture, and
 *     the big view fills the workspace ("it is minimized in the workspace");
 *   - "i should be able to see the age of the question": the big question view says how long ago it was asked.
 *   node tests/cpanelleft-fix.mjs
 * Red on base: fixTarget.ts does not exist, pictureRuns is not exported, no age in RoundSwap.
 */
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const src = (p) => { try { return readFileSync(new URL(p, ROOT), "utf8"); } catch { return ""; } };
const load = (p) => import(new URL(p, ROOT).href).catch((e) => ({ __err: e.message }));

/* 1-4: the Fix press */
const F = await load("src/features/whatsnew/fixTarget.ts");
check("1. The fix module is there", !F.__err && typeof F.fixPress === "function", F.__err ?? "ok");
if (!F.__err) {
  check("2. An entry file names its lane; an old entry names none", F.laneOfEntry("20261206-1900-map2") === "MAP2" && F.laneOfEntry("20261210-0905-cpanel5b") === "CPANEL5B" && F.laneOfEntry(undefined) === "");
  const coords = [{ chats: [{ id: "local_old", code: "MAP2" }] }, { chats: [{ id: "local_a", code: "OTHER" }, { id: "local_new", code: "map2", emoji: "🗺" }] }];
  const ch = F.chatOfLane(coords, "MAP2");
  check("3. The newest chat with that code is the one told", ch?.id === "local_new");
  const p = F.fixPress("The map turns with your view", "it does not turn when I look left", "MAP2", ch);
  check("4. The press is a say to that chat, with the line and J's words", p.kind === "say" && p.target === "local_new" && p.text.includes("The map turns with your view") && p.text.includes("it does not turn when I look left"), p.text);
  const q = F.fixPress("x", "y", "GONE", null);
  check("5. A lane with no chat now still goes out, by its code word", q.target === "GONE");
}
const mn = src("src/features/whatsnew/MergeNews.tsx");
check("6. Every added and taken-away line on the What's new card carries the Fix key", (mn.match(/<FixLine /g) ?? []).length === 2 && /entry: m\.id/.test(mn));
const fx = src("src/features/whatsnew/FixLine.tsx");
check("7. The Fix box keeps its presses and keys (the card does not clear or run the line)", /onClick=\{stop\}/.test(fx) && /onKeyDown=\{stop\}/.test(fx) && /lanes\/press/.test(fx));

/* 8-10: pictures inline */
const T = await load("src/features/agents/panel/textPrefs.ts");
if (T.__err || typeof T.pictureRuns !== "function") check("8. pictureRuns is there", false, T.__err ?? "missing");
else {
  const r = T.pictureRuns("[picture 1] make the map fill [picture 2] the box [picture 9]", (n) => n <= 2);
  check("8. Each [picture N] that came with the message is cut out for its picture, in place", JSON.stringify(r) === JSON.stringify([{ pic: 1 }, { text: "make the map fill" }, { pic: 2 }, { text: " " }, { text: "the box [picture 9]" }]), JSON.stringify(r));
}
const ct = src("src/features/agents/panel/ChatText.tsx");
check("9. J's sent lines draw the picture where its name was", /pictureRuns\(l\.text/.test(ct) && /data-you-pic-inline/.test(ct) && /inlined\.has\(k\)/.test(ct));
const lp = src("src/features/agents/panel/LinePicture.tsx");
check("10. The big view fills the workspace (not the picture's own small size)", /data-void-picture-full=""[^>]*width: "100%", height: "100%", objectFit: "contain"/.test(lp));

/* 11: question age */
const rs = src("src/features/agents/RoundSwap.tsx");
check("11. The big question view shows how long ago it was asked", /function AskAge/.test(rs) && /<AskAge at=\{askTime\(slide\)\}/.test(rs) && /data-swap-age/.test(rs));

done();
