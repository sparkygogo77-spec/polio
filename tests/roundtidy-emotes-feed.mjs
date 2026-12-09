// 🗳 ROUNDTIDY: every clip in a real feed with the emote it gets (a look-over, not a pass/fail). node tests/roundtidy-emotes-feed.mjs <lanes.json>
import fs from "node:fs";
import { emoteOf } from "../src/features/rounds/clipEmote.ts";
const j = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const seen = new Map();
for (const r of j.iterations ?? []) for (const o of r.options ?? []) if (o?.clip && !seen.has(o.clip)) seen.set(o.clip, `${emoteOf(o.clip, o.label ?? "")?.emoji} ${emoteOf(o.clip, o.label ?? "")?.id}  ← ${o.clip} (${String(o.label ?? "").slice(0, 30)})`);
console.log([...seen.values()].join("\n"));
