#!/usr/bin/env node
/**
 * 🎬 SESSIONS (J, 6 Dec): Home's Start session writes a session-start press (a note with target session:<id> on an older
 * Helper); the summary page is a workspace route that draws a session's record, with 6 Dec's as its sample.
 *
 *   node tests/sessions.mjs          (Node only, no server)
 *
 * Red on base: src/features/sessions/ does not exist and Home has no Start session.
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const read = (p) => { try { return fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8"); } catch { return ""; } };

let f = null;
try { f = await import("../src/features/sessions/format.ts"); } catch (e) { check("0. The record's format exists", false, String(e.message).slice(0, 120)); }
const sample = (() => { try { return JSON.parse(read("src/features/sessions/sample.json")); } catch { return null; } })();
check("0b. The sample is 6 Dec's session", sample?.id === "2026-12-06-1524" && sample?.startedAt === "2026-12-06T23:24:22.548Z", String(sample?.id));

if (f && sample) {
  const d = f.readSession(sample);
  check("1. The sample reads as a session", !!d && d.chats.length >= 20 && d.items.length >= 20, d ? `${d.chats.length} chats, ${d.items.length} items` : "null");
  check("1b. It has created, animated and learned, and every project J works in", ["created", "animated", "learned"].every((w) => d.items.some((i) => i.what === w)) && ["Builder", "Mod", "Models"].every((p) => d.items.some((i) => i.project === p)));
  check("1c. A model card carries its file and clips (a loop on hover)", d.items.some((i) => i.what === "animated" && i.model?.path.endsWith(".glb") && i.model.clips.length > 0));
  check("1d. Merges, picks and the carried list come through", d.merges.length > 0 && d.picks.length > 0 && d.carried.length > 0 && d.carried.every((c) => ["chat", "prepared", "question", "round", "check"].includes(c.kind)));
  check("1e. Not a session: null (no id or no start)", f.readSession({ id: "x" }) === null && f.readSession(null) === null && f.readSession({ startedAt: "2026-12-06T00:00:00Z" }) === null);
  const junk = f.readSession({ id: "s", startedAt: "2026-12-06T10:00:00Z", items: [{ what: "boom", title: "x" }, { what: "learned", title: "" }, { what: "learned", title: "ok", project: "Nope" }], chats: [{ id: "a" }] });
  check("1f. Bad items are dropped, unknown projects fall to Builder", junk.items.length === 1 && junk.items[0].project === "Builder" && junk.chats.length === 0, JSON.stringify(junk.items));
  const s = { startedAt: "2026-12-06T10:00:00Z", closedAt: "2026-12-06T12:00:00Z", chats: [] };
  const bar = f.barOf({ started: "2026-12-06T11:00:00Z", ended: null }, s);
  check("2. A chat's bar runs from its start to the close", Math.abs(bar.left - 0.5) < 1e-9 && Math.abs(bar.width - 0.5) < 1e-9, JSON.stringify(bar));
  check("2b. Spans read in hours and minutes", f.spanWords("2026-12-06T10:00:00Z", "2026-12-06T15:36:00Z") === "5 h 36 min" && f.spanWords("2026-12-06T10:00:00Z", "2026-12-06T10:40:00Z") === "40 min");
  const id = f.sessionIdOf(new Date(2026, 11, 6, 15, 24).getTime());
  check("2c. A session's id is its local start, the same as the close script makes", id === "2026-12-06-1524", id);
}

const start = read("src/features/sessions/start.ts");
const home = read("src/features/home/HomeLayer.tsx");
const reg = read("src/features/index.ts");
const feat = read("src/features/sessions/index.ts");
const page = read("src/features/sessions/SessionPage.tsx");
check("3. Start writes a session-start press, and a note with target session:<id> when the Helper is older", /kind: "session-start", target: `session:\$\{id\}`/.test(start) && /kind: "note", target: `session:\$\{id\}`/.test(start) && /does not know the press/.test(start));
check("3b. Home has the one Start session control", (home.match(/<StartSession \/>/g) ?? []).length === 1);
check("4. The page is a workspace route (a tab, Mark up on it) and the feature is registered", /path: "\/session\/:id"[^}]*workspace: true/.test(feat) && /\bsessions\]/.test(reg));
check("4b. The page reads the Helper's sessions file, else the sample", /lanes\/file\/sessions\//.test(read("src/features/sessions/live.ts")) && /SAMPLE/.test(read("src/features/sessions/live.ts")));
check("4c. Created, animated and learned columns; merges, picks and carried", ["created", "animated", "learned"].every((w) => page.includes(`what="${w}"`)) && /data-session-merges/.test(page) && /data-session-picks/.test(page) && /data-session-carried=/.test(page));

process.exit(done());
