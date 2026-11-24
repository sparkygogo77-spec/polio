#!/usr/bin/env node
/**
 * 🗂️ HEADER step 5 (J, 23 Nov 2026: "another button in the top of the coordinator, they shouldn't [look] like folders
 * though, that queues a job of exactly this of old disregarded questions to rehash on with an est of the cost").
 *
 * The stand-in has three open questions over a day old: two about SHELF, one about LAMP (three questions, two chats).
 *   1. the head has a Rehash pill (a button, not a folder) with the count 3;
 *   2. a press asks first: "3 old questions from 2 chats, about 40k tokens. Queue it?" (12k + 4k × 3 + 8k × 2);
 *   3. Cancel and Escape write nothing; Queue posts one press { kind: "rehash", questions: 3, chats: 2, estTokens: 40000 };
 *   4. with no question over a day old the pill shows 0 and cannot be pressed.
 *
 *   node --import file:///<Pleo>/shared/pw-args.mjs tests/header-rehash.mjs http://localhost:3164
 *
 * Covers: src/features/agents/inbox/rehash.ts, src/features/agents/inbox/HeadButtons.tsx, src/features/agents/AgentsManager.tsx
 */
import { checker, open } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3164").replace(/\/$/, "");
const { check, done } = checker();

/* Pure: the estimate and the words. */
const { rehashOf, rehashWords, REHASH_TUNE } = await import("../src/features/agents/inbox/rehash.ts");
const day = 24 * 3600_000, now = Date.parse("2026-11-23T12:00:00Z");
const D = (id, about, hoursAgo, answer = "") => ({ id, about, question: id, asked: new Date(now - hoursAgo * 3600_000).toISOString(), answer, options: [] });
const feed = { questions: [D("a", "shelf", 30), D("b", "shelf", 25), D("c", "lamp", 48), D("young", "shelf", 2), D("done", "lamp", 50, "a")], coordinators: [] };
const r = rehashOf(feed, now);
check("only open questions over a day old count, by the chat they are about", r.questions === 3 && r.chats === 2, JSON.stringify(r));
check("the estimate is BASE + PER_QUESTION × Q + PER_CHAT × C", r.estTokens === REHASH_TUNE.BASE + 3 * REHASH_TUNE.PER_QUESTION + 2 * REHASH_TUNE.PER_CHAT && REHASH_TUNE.OLD_AFTER_MS === day, String(r.estTokens));
check("the confirm's words", rehashWords(r) === "3 old questions from 2 chats, about 40k tokens. Queue it?", rehashWords(r));
check("none old: nothing to queue", rehashOf({ questions: [D("young", "shelf", 2)], coordinators: [] }, now).estTokens === 0);

/* The Builder. */
/* The Helper keeps a rehash press with its three numbers, and refuses one without them. */
const { pressLanes } = await import("../helper/server/lanes.ts");
const { mkdtempSync, readFileSync } = await import("node:fs");
const { tmpdir } = await import("node:os");
const { join } = await import("node:path");
const pf = join(mkdtempSync(join(tmpdir(), "rehash-")), "console-presses.json");
const ok = pressLanes(pf, { kind: "rehash", target: "old-questions", questions: 3, chats: 2, estTokens: 40000 });
const kept = (() => { try { return JSON.parse(readFileSync(pf, "utf8")); } catch { return []; } })();
check("the Helper takes a rehash press and keeps its numbers", ok.ok === true && kept.length === 1 && kept[0].kind === "rehash" && kept[0].questions === 3 && kept[0].chats === 2 && kept[0].estTokens === 40000, JSON.stringify({ ok, kept }));
const bad = [{ questions: "3", chats: 2, estTokens: 1 }, { questions: 3, chats: -1, estTokens: 1 }, { questions: 3, chats: 2, estTokens: 1.5 }, { questions: 3, chats: 2 }].map((x) => pressLanes(pf, { kind: "rehash", target: "old-questions", ...x }));
check("…and refuses one whose numbers are missing, negative or not whole", bad.every((r) => r.ok === false && r.status === 400), JSON.stringify(bad.map((r) => r.ok)));

const { page, errors, close, posts, handovers } = await open(BASE, { old: true });
const pill = page.locator("[data-head-rehash]");
check("1. the head has a Rehash pill with the count of old questions", (await pill.count()) === 1 && (await pill.getAttribute("data-head-rehash")) === "3" && (await pill.evaluate((b) => b.tagName === "BUTTON" && !b.querySelector("svg path[d^='M2 4.2']"))), String(await pill.getAttribute("data-head-rehash").catch(() => null)));
check("…not shaped like a folder: a round pill", (await pill.evaluate((b) => parseFloat(getComputedStyle(b).borderRadius) >= 11).catch(() => false)));
await pill.click();
const words = await page.locator("[data-head-rehash-words]").textContent().catch(() => "");
check("2. a press asks first, with the numbers", words === "3 old questions from 2 chats, about 40k tokens. Queue it?", words);
await page.locator("[data-head-rehash-cancel]").click();
await pill.click();
await page.keyboard.press("Escape");
await page.waitForTimeout(200);
check("3. Cancel and Escape close it and write nothing", (await page.locator("[data-head-rehash-confirm]").count()) === 0 && !posts.some((p) => p.body.kind === "rehash"));
await pill.click();
await page.locator("[data-head-rehash-queue]").click();
await page.waitForSelector("[data-head-rehash-said]", { timeout: 10_000 }).catch(() => {});
const sent = posts.filter((p) => p.body.kind === "rehash");
check("…Queue posts one rehash press to the Helper with the counts and the estimate", sent.length === 1 && sent[0].path === "/lanes/press" && sent[0].body.questions === 3 && sent[0].body.chats === 2 && sent[0].body.estTokens === 40000 && !!sent[0].body.target, JSON.stringify(sent));
const said = await page.locator("[data-head-rehash-said]").textContent().catch(() => "");
const saved = (() => { try { return JSON.parse(readFileSync(join(handovers, "console-presses.json"), "utf8")); } catch { return []; } })().filter((x) => x.kind === "rehash");
check("…the Helper saves it for the coordinator and the pill says it is queued", /^Queued/.test(said) && saved.length === 1 && saved[0].questions === 3 && saved[0].estTokens === 40000 && saved[0].from === "builder", JSON.stringify({ said, saved }));
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await close();

/* 4. With nothing old. */
const fresh = await open(BASE);
const p2 = fresh.page.locator("[data-head-rehash]");
check("4. with no question over a day old the pill shows 0 and cannot be pressed", (await p2.getAttribute("data-head-rehash")) === "0" && (await p2.isDisabled()));
await fresh.close();
process.exit(done());
