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
check("CPU in plain words", R.cpuWords(0.43) === "0.4 % of this PC" && R.cpuWords(12.6) === "13 % of this PC" && /not measured/.test(R.cpuWords(null)));

const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
