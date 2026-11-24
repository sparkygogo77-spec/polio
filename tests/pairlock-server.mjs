/**
 * 🔐 PAIRLOCK (J, 23 Nov): the Helper's writes need the pairing token; reads stay open.
 *
 * A Helper over a Pleo folder in temp. From the Builder page (its Origin, no token), every write answers 401
 * `{ error: "pair first" }` and changes nothing; the reads (/health, /lanes, /limits GET) answer 200. From the relay
 * frame (the Helper's own origin) without a token: 401; with the token from pairing: 200, and the write lands. The
 * relay page itself is served, framed only by the Builder.
 *
 *   node tests/pairlock-server.mjs
 * Covers: helper/server/server.ts (WRITES behind the token, /dock/relay), helper/dock/relay.html
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const B = "https://polio-two.vercel.app";

const dir = mkdtempSync(join(tmpdir(), "pleo-pairlock-"));
mkdirSync(join(dir, "handovers"), { recursive: true }); mkdirSync(join(dir, "agents"), { recursive: true });
writeFileSync(join(dir, "agents", "limits.json"), JSON.stringify({ heavySlots: 1, chatSlots: 5 }));
const chat = { id: "one", name: "one", code: "ONE", emoji: "🧪", state: "working", sentAt: "2026-11-23T09:00:00Z", lastSeen: "2026-11-23T10:00:00Z", note: "" };
const lanes = { updated: "2026-11-23T10:00:00Z", coordinators: [{ id: "c25", name: "Coordinator 25", chats: [chat] }],
  decisions: [{ id: "q1", from: "c25", text: "Which?", options: [{ key: "a", label: "A" }, { key: "b", label: "B" }], at: "2026-11-23T10:00:00Z" }] };
const lanesFile = join(dir, "handovers", "lanes.json");
writeFileSync(lanesFile, JSON.stringify(lanes, null, 1));

function call(port, method, path, { origin, token, body } = {}) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : JSON.stringify(body);
    const r = request({ host: "127.0.0.1", port, path, method, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const t = Buffer.concat(parts).toString("utf8"); let j = null; try { j = JSON.parse(t); } catch {} resolve({ status: res.statusCode, headers: res.headers, body: j, text: t }); });
    });
    r.on("error", reject); if (data) r.write(data); r.end();
  });
}

const Sv = await import("../helper/server/server.ts");
const Pa = await import("../helper/server/pairing.ts");
const shown = [];
const pairing = new Pa.Pairing({ show: (c) => shown.push(c) });
const helper = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing, port: 0, builderOrigin: B, lanes: { file: lanesFile, beats: join(dir, "handovers", "beats") } });
const port = helper.port, DOCK = `http://127.0.0.1:${port}`;

/* Each write, with a body the route takes when paired. */
const WRITES = [
  ["/lanes/press", { kind: "say", target: "one", text: "hello" }],
  ["/lanes/name", { id: "one", code: "TWO", emoji: "🧪" }],
  ["/lanes/archive", { id: "one", archived: true }],
  ["/lanes/ask", { id: "q1", ask: "other options please" }],
  ["/lanes/answer", { id: "q1", answer: "a" }],
  ["/limits", { chatSlots: 7 }],
];
try {
  console.log("Unpaired, from the Builder page");
  const before = readFileSync(lanesFile, "utf8");
  for (const [p, b] of WRITES) {
    const r = await call(port, "POST", p, { origin: B, body: b });
    check(`${p}: 401 "pair first"`, r.status === 401 && r.body?.error === "pair first" && r.headers["access-control-allow-origin"] === B, `${r.status} ${JSON.stringify(r.body)}`);
  }
  check("nothing written to lanes.json", readFileSync(lanesFile, "utf8") === before);
  check("the chat limit unchanged", JSON.parse(readFileSync(join(dir, "agents", "limits.json"), "utf8")).chatSlots === 5);
  for (const p of ["/health", "/lanes", "/limits"]) {
    const r = await call(port, "GET", p, { origin: B });
    check(`read ${p}: 200 unpaired`, r.status === 200, String(r.status));
  }
  const h = await call(port, "GET", "/health", { origin: B });
  check("/health says paired: false", h.body?.paired === false);
  const pre = await call(port, "OPTIONS", "/lanes/press", { origin: B });
  check("a write's preflight still answers, so the Builder reads the 401", pre.status === 204);

  console.log("The relay page");
  const rp = await call(port, "GET", "/dock/relay");
  check("GET /dock/relay is served, framed only by the Builder", rp.status === 200 && rp.text.includes("relay.ts") && String(rp.headers["content-security-policy"]).includes(`frame-ancestors ${B}`), String(rp.status));
  const rt = await call(port, "GET", "/dock/relay.ts");
  check("and its script", rt.status === 200 && rt.text.includes("polio-relay"));

  console.log("From the relay frame (the Helper's own origin)");
  const nt = await call(port, "POST", "/lanes/press", { origin: DOCK, body: WRITES[0][1] });
  check("no token: 401", nt.status === 401, String(nt.status));
  await call(port, "POST", "/pair/start", { origin: DOCK });
  const pr = await call(port, "POST", "/pair", { origin: DOCK, body: { code: shown.at(-1) } });
  const token = pr.body?.token;
  check("paired", pr.status === 200 && typeof token === "string");
  const wrong = await call(port, "POST", "/lanes/press", { origin: DOCK, token: "nope", body: WRITES[0][1] });
  check("a wrong token: 401", wrong.status === 401, String(wrong.status));
  for (const [p, b] of WRITES) {
    const r = await call(port, "POST", p, { origin: DOCK, token, body: b });
    check(`${p}: 200 with the token`, r.status === 200 && r.body?.ok === true, `${r.status} ${JSON.stringify(r.body)}`);
  }
  check("the chat limit moved to 7", JSON.parse(readFileSync(join(dir, "agents", "limits.json"), "utf8")).chatSlots === 7);
  const still = await call(port, "POST", "/lanes/press", { origin: B, token, body: WRITES[0][1] });
  check("the Builder page is still refused, token or not", still.status === 401, String(still.status));
} finally {
  await helper.close?.();
  rmSync(dir, { recursive: true, force: true });
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
