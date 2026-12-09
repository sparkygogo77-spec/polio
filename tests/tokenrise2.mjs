/**
 * 📈 TOKENRISE2 (J, 8 Dec 2026: "it should grow icon size based on how heavy it is on my pc by GB or MB but update
 * frequently"; "the tokens/usage or GB of ram or compute being taken on my pc"): each chat's memory and CPU, live, in
 * the Usage page's race.
 *
 * Part 1, no browser, no real program touched:
 *   · helper/pcguard/load.ts: a chat = its program + the jobs it started; memory summed; CPU from two reads as a share
 *     of the whole PC; a pid now held by another program is not the chat; one read serves callers for 2 s; the first
 *     read looks twice so CPU is there at once;
 *   · the guard (fake PC) answers load() from a look's jobs; the Helper's GET /lanes/load gives it, with no pid;
 *   · riseMath.ts: the CPU ring, CPU words, the memory split, the heaviest chat.
 * Part 2 (with a Builder URL), the Helper faked in the page: memory and CPU reach the icon within a read (3 s); the
 * ring and the pane show CPU; an older Helper falls back to memory only; the race's parts and the Usage page's
 * sections never overlap at three widths, and the pane stays inside the race (job 3).
 *
 *   node tests/tokenrise2.mjs
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/tokenrise2.mjs http://localhost:3683
 * Covers: helper/pcguard/load.ts, helper/pcguard/guard.ts, helper/server/server.ts, src/features/usage/riseMath.ts,
 * src/features/usage/TokenRise.tsx, tests/lib/no-overlap.mjs
 */
import { request } from "node:http";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const L = await import("../helper/pcguard/load.ts");
const { PcGuard } = await import("../helper/pcguard/guard.ts");
const R = await import("../src/features/usage/riseMath.ts");

/* ------------------------------------------------------------ load.ts */
{
  const sessions = [
    { pid: 100, chat: "local_a", name: "ALPHA" },
    { pid: 200, chat: "local_b", name: "BETA" },
    { pid: 300, chat: "local_gone", name: "GONE" },
    { pid: 400, chat: "local_reused", name: "OLD" },
  ];
  const jobs = [
    { kind: "server", owner: 100, pids: [110, 111] },
    { kind: "bash", owner: 100, pids: [120] },
    { kind: "bash", owner: 100, pids: [130] },
    { kind: "server", owner: 999, pids: [900] },
  ];
  const trees = L.chatTrees(sessions, jobs, new Set([100, 200]));
  check("a chat's tree is its program and the jobs it started", trees.length === 4 && trees[0].jobs.length === 3 && trees[1].jobs.length === 0 && L.pidsOf(trees).sort((a, b) => a - b).join() === "100,110,111,120,130,200,300,400");
  const s = (pid, name, mb, cpuMs) => ({ pid, name, mb, cpuMs });
  const first = [s(100, "claude", 300, 10_000), s(110, "cmd", 5, 0), s(111, "node", 2500, 50_000), s(120, "bash", 20, 100), s(130, "bash", 25, 100), s(200, "claude", 250, 4_000), s(400, "notepad", 30, 0)];
  const a = L.loadOf(trees, first, new Map(), 1_000_000, 16);
  const A = a.chats.find((c) => c.chat === "local_a");
  check("memory: the chat program plus its jobs", A.mb === 300 + 5 + 2500 + 20 + 25 && A.ownMb === 300, String(A.mb));
  check("its jobs by kind: one test server, two shells", A.parts.length === 2 && A.parts[0].kind === "server" && A.parts[0].n === 1 && A.parts[0].mb === 2505 && A.parts[1].kind === "bash" && A.parts[1].n === 2 && A.parts[1].mb === 45, JSON.stringify(A.parts));
  check("a chat whose program is gone is left out", !a.chats.some((c) => c.chat === "local_gone"));
  check("a pid now held by another program is not that chat", !a.chats.some((c) => c.chat === "local_reused"));
  check("CPU is not guessed from one read", A.cpu === null);
  // one second later: chat used 800 ms, its server 1600 ms, of 16 cores × 1000 ms → 2400 / 16000 = 15 %
  const second = first.map((x) => (x.pid === 100 ? { ...x, cpuMs: 10_800 } : x.pid === 111 ? { ...x, cpuMs: 51_600 } : x));
  const b = L.loadOf(trees, second, a.next, 1_001_000, 16);
  const B = b.chats.find((c) => c.chat === "local_a"), Bb = b.chats.find((c) => c.chat === "local_b");
  check("CPU: processor time since the last read, as a share of the whole PC", B.cpu === 15 && Bb.cpu === 0, `${B.cpu} / ${Bb.cpu}`);
  const back = L.loadOf(trees, second.map((x) => (x.pid === 100 ? { ...x, cpuMs: 5 } : x)), b.next, 1_002_000, 16);
  check("a counter that went backwards (a new program on that pid) gives no CPU", back.chats.find((c) => c.chat === "local_a").cpu === null);

  /* the live read: first read looks twice, then one read serves every caller for 2 s */
  let clock = 5_000_000, looks = 0, waited = 0;
  let cpu100 = 0;
  const live = new L.LiveLoad({
    trees: () => trees, cores: 16, clock: () => clock,
    sample: async () => { looks++; cpu100 += 1600; return [s(100, "claude", 300, cpu100), s(200, "claude", 250, 0)]; },
    wait: async (ms) => { waited += ms; clock += ms; },
  });
  const r1 = await live.read();
  check("the first read looks twice, 0.7 s apart, so CPU shows at once", looks === 2 && waited === L.WARM_MS && r1.ok && r1.chats[0].cpu !== null, `looks ${looks}, cpu ${r1.ok && r1.chats[0].cpu}`);
  clock += 1_000;
  const [r2, r3] = await Promise.all([live.read(), live.read()]);
  check("within 2 s every caller gets that same read (no new look)", looks === 2 && r2 === r1 && r3 === r1);
  clock += 1_500;
  const r4 = await live.read();
  check("after 2 s the next read looks again (once)", looks === 3 && r4 !== r1 && r4.ok && r4.at === clock);
  check("one read is fresh: FRESH_MS ≤ 2 s", L.FRESH_MS <= 2_000);
  const off = new L.LiveLoad({ trees: () => trees, cores: 16, clock: () => clock, sample: async () => null, wait: async () => {} });
  const r5 = await off.read();
  check("a PC that can't be read says so", r5.ok === false && /could not read/.test(r5.error));
}

/* ------------------------------------------------------------ the guard, a fake PC, and GET /lanes/load */
const CHAT = "C:\\Users\\Josh\\AppData\\Roaming\\Claude\\claude-code\\2.1.0\\claude.exe";
const SNAP = "\"C:\\Program Files\\Git\\bin\\bash.exe\" -c \"source /c/Users/Josh/.claude/shell-snapshots/snapshot-bash-1.sh && ";
const T0 = Date.parse("2026-12-09T10:00:00Z");
const proc = (pid, ppid, name, cmd, extra = {}) => ({ pid, ppid, name, path: name === "claude.exe" ? CHAT : null, cmd, mb: 50, cpuMs: 1000, startMs: T0 - 600_000 + pid, ...extra });
let clock = T0, cpu = 0;
const sampled = [];
const guard = new PcGuard({
  read: async () => ({ procs: [
    proc(100, 1, "claude.exe", "claude"),
    proc(110, 100, "bash.exe", `${SNAP} npx next dev --webpack -p 3100"`),
    proc(111, 110, "node.exe", "node next dev --webpack -p 3100", { mb: 900 }),
  ], socks: [{ port: 3100, state: "Listen", pid: 111 }] }),
  sessions: () => [{ pid: 100, sessionId: "s1", chat: "local_a", name: "📈 ALPHA", status: "busy", since: clock }],
  labels: () => [], memory: () => ({ freeMb: 20000, totalMb: 32000 }),
  stop: async () => true, alive: () => true, log: () => {}, nowFile: null, dropLabel() {},
  limits: () => ({ slots: 2, floorMb: 3072 }), clock: () => clock,
  later: () => ({ cancel() {} }),
  cores: 16,
  sample: async (pids) => { sampled.push([...pids].sort((a, b) => a - b).join()); clock += 1000; cpu += 3200; return pids.map((pid) => ({ pid, name: pid === 100 ? "claude" : pid === 111 ? "node" : "bash", mb: pid === 111 ? 2400 : 300, cpuMs: pid === 100 ? cpu : 0 })); },
});
await guard.look();
const gl = await guard.load();
const ga = gl.ok ? gl.chats[0] : null;
check("the guard's live read: the chat with the test server its last look found", !!ga && ga.chat === "local_a" && ga.mb === 300 + 300 + 2400 && ga.parts.some((p) => p.kind === "server" && p.n === 1) && sampled[0] === "100,110,111", JSON.stringify(gl).slice(0, 200));
check("and CPU at once", !!ga && ga.cpu !== null && ga.cpu > 0, String(ga?.cpu));
const noLive = new PcGuard({ ...guard.deps, sample: undefined });
check("a guard with no live reader says so instead of guessing", (await noLive.load()).ok === false);

function call(port, method, path, origin) {
  return new Promise((resolve, reject) => {
    const r = request({ host: "127.0.0.1", port, path, method, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const t = Buffer.concat(parts).toString("utf8"); let j = null; try { j = JSON.parse(t); } catch {} resolve({ status: res.statusCode, headers: res.headers, body: j }); });
    });
    r.on("error", reject); r.end();
  });
}
{
  const dir = mkdtempSync(join(tmpdir(), "tokenrise2-"));
  const lanesFile = join(dir, "handovers", "lanes.json");
  try { (await import("node:fs")).mkdirSync(join(dir, "handovers"), { recursive: true }); writeFileSync(lanesFile, "[]"); } catch {}
  const Sv = await import("../helper/server/server.ts");
  const Pa = await import("../helper/server/pairing.ts");
  const B = "https://polio-two.vercel.app";
  const start = (g) => Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B, lanes: { file: lanesFile, beats: join(dir, "beats") }, ...(g ? { guard: g } : {}) });
  const h = await start(guard);
  try {
    clock += 5_000;
    const r = await call(h.port, "GET", "/lanes/load", B);
    const c = r.body?.chats?.[0];
    check("GET /lanes/load: each chat's memory and CPU for the Builder", r.status === 200 && r.body.ok === true && c?.chat === "local_a" && c.mb === 3000 && typeof c.cpu === "number" && r.body.cores === 16, `${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
    check("and no pid, path or command leaves", !!c && !("pid" in c) && !/claude-code|bash\.exe|next dev/.test(JSON.stringify(r.body)));
    check("the Builder's page may read it (CORS for the Builder only)", r.headers["access-control-allow-origin"] === B);
  } finally { await h.close(); }
  const old = await start(null);
  try {
    const r = await call(old.port, "GET", "/lanes/load", B);
    check("a Helper with no guard answers 404 (the race falls back to memory only)", r.status === 404);
  } finally { await old.close(); rmSync(dir, { recursive: true, force: true }); }
}

/* ------------------------------------------------------------ riseMath.ts */
check("the ring: nothing at no CPU, a fifth at 1 %, full at a quarter of the PC", R.ringFrac(null) === 0 && R.ringFrac(0) === 0 && Math.abs(R.ringFrac(1) - 0.2) < 1e-9 && R.ringFrac(25) === 1 && R.ringFrac(80) === 1);
check("CPU in plain words", R.cpuWords(0.43) === "0.4 % of this PC" && R.cpuWords(12.6) === "13 % of this PC" && /not measured/.test(R.cpuWords(null)));
check("memory split in plain words", R.partsWords(310, [{ kind: "server", n: 1, mb: 2150 }, { kind: "bash", n: 2, mb: 40 }]) === "chat 310 MB · test server 2.1 GB · 2 shells 40 MB" && R.partsWords(310, []) === "");
check("the heaviest chat: most memory, then CPU", R.heaviest([{ id: "a", mb: 300, cpu: 9 }, { id: "b", mb: 2000, cpu: 1 }, { id: "c", mb: null, cpu: null }]).id === "b" && R.heaviest([{ id: "x", mb: null }]) === null);
{
  const st = (at) => [{ at, tokens: 1000 }];
  const two = R.riseLay([{ id: "a", live: true, mb: 1000, steps: st(T0 - 60_000) }, { id: "b", live: true, mb: 1000, steps: st(T0 - 60_000) }], [], 900, 300, T0).icons;
  check("two working icons at the same height sit apart far enough that their CPU rings don't touch", Math.abs(two[0].x - two[1].x) >= two[0].r + two[1].r + 12 - 0.01, `${Math.abs(two[0].x - two[1].x).toFixed(1)} apart, radii ${two[0].r}+${two[1].r}`);
}

/* ------------------------------------------------------------ part 2: the page */
const URL_BASE = process.argv[2];
if (URL_BASE) {
  const { open } = await import("./header-lib.mjs");
  const { USAGE_PANELS, RISE_PANELS, panelBoxes, overlaps, describe } = await import("./lib/no-overlap.mjs");
  const { page, close } = await open(URL_BASE.replace(/\/$/, ""));
  const M = 60_000, now = Date.now();
  const steps = (from, n, each) => Array.from({ length: n }, (_, i) => ({ at: from + (i + 1) * M, tokens: each, out: 100, kind: "tool", what: `step ${i}`, turn: 1 }));
  const tchat = (id, st) => ({ id, total: st.reduce((a, s) => a + s.tokens, 0), out: 0, at: st.at(-1).at, turns: [{ n: 1, at: st[0].at, by: "J", tokens: 0, steps: st.length }], steps: st });
  const read = { ok: true, now, chats: [tchat("local_a", steps(now - 30 * M, 20, 150_000)), tchat("local_b", steps(now - 30 * M, 10, 150_000))] };
  const u = (id, kind, n, code, emoji, colour, live, from) => ({ id, kind, n, code, name: code, emoji, colour, runBy: null, from: new Date(from).toISOString(), to: null, contextEnd: null, contextPeak: null, compactions: 0, tokens: null, live });
  const usage = [u("local_c75", "coordinator", 75, "C75", "🧭", "#ffb86b", true, now - 40 * M), u("local_a", "lane", null, "ALPHA", "🅰️", "#ff6bd6", true, now - 30 * M), u("local_b", "lane", null, "BETA", "🅱️", "#6bff9e", true, now - 30 * M)];
  /* the Helper, faked in the page: what /lanes/load says now (changed below), or 404 for an older Helper */
  const fake = { mb: 800, own: 300, cpu: 2, old: false, loads: 0 };
  const cors = { "access-control-allow-origin": "*", "content-type": "application/json" };
  await page.route("http://127.0.0.1:47821/lanes/load", (route) => {
    fake.loads++;
    if (fake.old) return route.fulfill({ status: 404, headers: cors, body: JSON.stringify({ ok: false, error: "not found" }) });
    return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ ok: true, at: Date.now(), cores: 16, everyMs: 2000, chats: [
      { chat: "local_a", name: "ALPHA", mb: fake.mb, ownMb: fake.own, parts: [{ kind: "server", n: 1, mb: fake.mb - fake.own }], cpu: fake.cpu },
      { chat: "local_b", name: "BETA", mb: 150, ownMb: 150, parts: [], cpu: 0.4 },
    ] }) });
  });
  await page.route("http://127.0.0.1:47821/lanes/chats", (route) => route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ ok: true, now: Date.now(), updated: new Date().toISOString(), stale: false, watcher: "on", idleLimitMin: 5, idleWithWorkLimitMin: 5,
    chats: [{ pid: 5, chat: "local_a", name: "ALPHA", status: "busy", idleMin: 0, mb: 640, running: [], startedAt: null, stopsAt: null }], servers: [] }) }));
  const attr = (id, a) => page.locator(`[data-rise-icon="${id}"]`).getAttribute(a);
  const openRace = async () => {
    const key = page.locator("[data-graphs-key]").first();
    await key.waitFor({ timeout: 120_000 });
    await key.click();
    await page.locator("[data-token-rise]").waitFor({ timeout: 60_000 });
    await page.evaluate(({ r, u }) => { window.__tokengraph.seed(r); window.__tokenrise.seed({ usage: u }); }, { r: read, u: usage });
    await page.locator('[data-rise-icon="local_b"]').waitFor({ timeout: 10_000 });
  };
  try {
    await openRace();
    await page.waitForFunction(() => document.querySelector('[data-rise-icon="local_a"]')?.getAttribute("data-rise-cpu") === "2", null, { timeout: 8_000 }).catch(() => {});
    const r0 = Number(await attr("local_a", "data-rise-r"));
    check("page: the Helper's live memory and CPU reach the icon", (await attr("local_a", "data-rise-cpu")) === "2" && Math.abs(r0 - R.iconR(800)) < 0.11, `cpu ${await attr("local_a", "data-rise-cpu")}, r ${r0}`);
    /* the chat gets heavy: within one read (3 s) the icon grows and its ring fills */
    fake.mb = 3000; fake.cpu = 20;
    const t0 = Date.now();
    await page.waitForFunction(() => document.querySelector('[data-rise-icon="local_a"]')?.getAttribute("data-rise-cpu") === "20", null, { timeout: 10_000 }).catch(() => {});
    const took = Date.now() - t0;
    const r1 = Number(await attr("local_a", "data-rise-r"));
    check("page: a new reading shows within a few seconds (one read every 3 s)", (await attr("local_a", "data-rise-cpu")) === "20" && took <= 4_500, `${took} ms`);
    check("page: more memory, a bigger icon", r1 > r0 && Math.abs(r1 - R.iconR(3000)) < 0.11, `${r0} → ${r1}`);
    const ring = Number(await page.locator('[data-rise-icon="local_a"] [data-rise-ring]').getAttribute("data-rise-ring"));
    check("page: the CPU ring is lit to match (20 % → 0.89 of the way round)", Math.abs(ring - R.ringFrac(20)) < 0.01, String(ring));
    check("page: the heaviest chat is named", (await page.locator("[data-rise-heavy]").getAttribute("data-rise-heavy")) === "local_a" && /2\.9 GB.*20 % CPU/.test((await page.locator("[data-rise-heavy]").textContent()) ?? ""), (await page.locator("[data-rise-heavy]").textContent()) ?? "");
    await page.waitForTimeout(1300); /* let the glide finish */
    const ic = page.locator('[data-rise-icon="local_a"]');
    const ib = await ic.boundingBox();
    await page.mouse.move(ib.x + ib.width / 2, ib.y + ib.height / 2);
    const pane = page.locator('[data-rise-pane="local_a"]');
    await pane.waitFor({ timeout: 5_000 }).catch(() => {});
    const text = (await pane.textContent().catch(() => "")) ?? "";
    check("page: the pane gives memory, its split and CPU now", /2\.9 GB/.test(text) && /chat 300 MB · test server 2\.6 GB/.test(text) && /20 % of this PC/.test(text) && /read \d+ s ago/.test(text), text.slice(0, 200));
    /* job 3: nothing overlaps, at three widths, with the pane open */
    await ic.click();
    const bad = [];
    for (const w of [1400, 1000, 720]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(500);
      const o1 = overlaps(await panelBoxes(page, USAGE_PANELS)), o2 = overlaps(await panelBoxes(page, RISE_PANELS));
      const box = await page.evaluate(() => {
        const r = (sel) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return b ? [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v)) : null; };
        return { p: r("[data-rise-pane]"), s: r("[data-rise-stage]"), page: r("[data-graphs-page]") };
      });
      const { p, s } = box;
      const inside = !!p && !!s && p[0] >= s[0] - 1 && p[2] <= s[2] + 1 && p[1] >= s[1] - 1 && p[3] <= s[3] + 1;
      if (o1.length || o2.length || !inside) bad.push(`${w}px: ${describe([...o1, ...o2])}${inside ? "" : ` pane outside the race ${JSON.stringify(box)}`}`);
    }
    check("job 3 (page): the Usage page's sections and the race's parts never overlap; the pane stays inside the race", !bad.length, bad.join(" | "));
    await page.setViewportSize({ width: 1400, height: 900 });
    /* an older Helper (no /lanes/load): memory from chats-now.json, and the pane says how to get CPU */
    fake.old = true;
    await page.locator("[data-graphs-close]").click();
    await openRace();
    await page.waitForFunction(() => document.querySelector('[data-rise-icon="local_a"]')?.getAttribute("data-rise-r") === String(Math.min(40, Math.round((9 + 0.5 * Math.sqrt(640)) * 10) / 10)), null, { timeout: 10_000 }).catch(() => {});
    await page.waitForTimeout(1300);
    const ib2 = await page.locator('[data-rise-icon="local_a"]').boundingBox();
    await page.mouse.move(ib2.x + ib2.width / 2, ib2.y + ib2.height / 2);
    const t2 = (await page.locator('[data-rise-pane="local_a"]').textContent().catch(() => "")) ?? "";
    check("page: an older Helper still gives memory, and the pane says to update it for CPU", /640 MB/.test(t2) && /update the Polio Helper/.test(t2) && (await attr("local_a", "data-rise-cpu")) === "", t2.slice(0, 200));
  } catch (e) {
    check("the Usage page's race", false, String(e).slice(0, 1500));
  } finally { await close(); }
}

const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
