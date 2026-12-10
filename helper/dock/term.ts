/**
 * 🎛 STUDIO: the terminal page the Builder's Studio tab frames (helper/server/studio.ts, GET /dock/term).
 * Same origin as the dock, so it uses the dock's pairing token (this frame's storage, a Bearer header, never a URL).
 * Every press is J's (`by: "j"`). Reads the open terminal a few times a second while the page is visible, the others
 * every few seconds (which also keeps them from being stopped as idle).
 */
const KEY = "polio-helper-token";
const token = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } };

type Chunk = { seq: number; kind: "out" | "err" | "in" | "note"; text: string };
type TermView = { id: string; folder: string; started: number; alive: boolean; exit: number | null };
type Kept = { view: TermView; seq: number; html: string; history: string[]; at: number };

const $ = <T extends Element>(sel: string) => document.querySelector(sel) as T;
const tabs = $<HTMLElement>("[data-term-tabs]");
const newBox = $<HTMLElement>(".new");
const folderSel = $<HTMLSelectElement>("[data-term-folder]");
const newBtn = $<HTMLButtonElement>("[data-term-new]");
const termScreen = $<HTMLElement>("[data-term-screen]");
const out = $<HTMLPreElement>("[data-term-out]");
const empty = $<HTMLElement>("[data-term-empty]");
const form = $<HTMLFormElement>("[data-term-form]");
const input = $<HTMLInputElement>("[data-term-input]");
const run = $<HTMLButtonElement>("[data-term-run]");
const ps = $<HTMLElement>("[data-term-ps]");

const terms = new Map<string, Kept>();
let active: string | null = null;
let paired = true;
let first = true;

const esc = (s: string) => s.replace(/[&<>]/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&gt;"));
// eslint-disable-next-line no-control-regex
const plain = (s: string) => s.replace(/\u001b\[[0-9;?]*[A-Za-z]/g, "").replace(/\u001b\][^\u0007]*\u0007/g, "").replace(/\r(?!\n)/g, "");
const MAX_HTML = 400_000;

async function call(path: string, post?: Record<string, unknown>): Promise<any> {
  const t = token();
  if (!t) { paired = false; draw(); return null; }
  try {
    const r = await fetch(path, post ? { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${t}` }, body: JSON.stringify({ by: "j", ...post }) } : { headers: { authorization: `Bearer ${t}` } });
    if (r.status === 401) { paired = false; draw(); return null; }
    paired = true;
    return await r.json();
  } catch { return null; }
}

function draw() {
  for (const b of [...tabs.querySelectorAll(".tab")]) b.remove();
  if (!paired) {
    empty.hidden = false;
    empty.textContent = "Pair this browser with the Polio Helper first (Agents → the Helper dock), then press New terminal.";
  }
  for (const [id, k] of terms) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "tab"; b.dataset.termTab = id;
    b.setAttribute("aria-selected", String(id === active));
    b.innerHTML = `<span class="dot${k.view.alive ? "" : " off"}"></span>${esc(k.view.folder)}<span class="x" title="Close this terminal (stops what runs in it)" data-term-close>×</span>`;
    b.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).closest("[data-term-close]")) { void close(id); return; }
      active = id; draw(); void pull(id);
    });
    tabs.insertBefore(b, newBox);
  }
  const k = active ? terms.get(active) : undefined;
  if (k) {
    empty.hidden = true;
    out.innerHTML = k.html;
    ps.textContent = `PS ${k.view.folder}>`;
    input.disabled = run.disabled = !k.view.alive;
  } else {
    out.innerHTML = "";
    if (paired) { empty.hidden = false; empty.textContent = terms.size ? "Pick a terminal above." : "No terminal open. Pick a folder and press New terminal."; }
    ps.textContent = "PS>";
    input.disabled = run.disabled = true;
  }
  termScreen.scrollTop = termScreen.scrollHeight;
}

async function pull(id: string) {
  const k = terms.get(id);
  if (!k) return;
  const r = await call(`/studio/term/${encodeURIComponent(id)}?after=${k.seq}`);
  k.at = Date.now();
  if (!r) return;
  if (r.ok === false) { if (r.error === "no such terminal") { terms.delete(id); if (active === id) active = terms.keys().next().value ?? null; draw(); } return; }
  const wasAlive = k.view.alive;
  k.view = r.term; k.seq = r.seq;
  if (!r.chunks.length && wasAlive === k.view.alive) return;
  for (const c of r.chunks as Chunk[]) k.html += c.kind === "out" ? esc(plain(c.text)) : `<span class="${c.kind}">${esc(plain(c.text))}</span>`;
  if (k.html.length > MAX_HTML) k.html = k.html.slice(-MAX_HTML).replace(/^[^<]*>/, "");
  if (id !== active) { if (wasAlive !== k.view.alive) draw(); return; }
  const atBottom = termScreen.scrollHeight - termScreen.scrollTop - termScreen.clientHeight < 40;
  out.innerHTML = k.html;
  if (atBottom) termScreen.scrollTop = termScreen.scrollHeight;
  if (wasAlive !== k.view.alive) draw();
}

async function list() {
  const r = await call("/studio/term");
  if (!r || r.ok === false) { if (paired && !r) { empty.hidden = false; empty.textContent = "The Polio Helper isn't answering. Is it running? An old Helper needs Update Polio Helper for terminals."; } return; }
  const keep = folderSel.value;
  folderSel.innerHTML = (r.folders as string[]).map((f) => `<option value="${esc(f)}">${esc(f === "Pleo" ? "Pleo (the working folder)" : f)}</option>`).join("");
  if (keep && (r.folders as string[]).includes(keep)) folderSel.value = keep;
  const before = [...terms.keys()].join() + active;
  for (const v of r.terms as TermView[]) if (!terms.has(v.id)) terms.set(v.id, { view: v, seq: 0, html: "", history: [], at: 0 });
  for (const id of [...terms.keys()]) if (!(r.terms as TermView[]).some((v) => v.id === id)) terms.delete(id);
  if (!active || !terms.has(active)) active = terms.keys().next().value ?? null;
  if (first || before !== [...terms.keys()].join() + active) draw();
  first = false;
}

async function open() {
  newBtn.disabled = true;
  const r = await call("/studio/term", { folder: folderSel.value || "Pleo" });
  newBtn.disabled = false;
  if (!r) return;
  if (r.ok === false) { empty.hidden = false; empty.textContent = r.error; return; }
  terms.set(r.term.id, { view: r.term, seq: 0, html: "", history: [], at: 0 });
  active = r.term.id; draw(); void pull(r.term.id); input.focus();
}

async function close(id: string) {
  await call(`/studio/term/${encodeURIComponent(id)}/stop`, {});
  terms.delete(id);
  if (active === id) active = terms.keys().next().value ?? null;
  draw();
}

let back = -1;
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const k = active ? terms.get(active) : undefined;
  if (!k || !k.view.alive) return;
  const text = input.value;
  input.value = ""; back = -1;
  if (text.trim()) k.history.push(text);
  await call(`/studio/term/${encodeURIComponent(k.view.id)}/in`, { text });
  void pull(k.view.id);
});
input.addEventListener("keydown", (e) => {
  const k = active ? terms.get(active) : undefined;
  if (!k || !k.history.length || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
  e.preventDefault();
  back = e.key === "ArrowUp" ? (back < 0 ? k.history.length - 1 : Math.max(0, back - 1)) : back < 0 ? -1 : back + 1;
  if (back >= k.history.length) back = -1;
  input.value = back < 0 ? "" : k.history[back]!;
});
newBtn.addEventListener("click", () => void open());

async function loop() {
  if (document.visibilityState !== "hidden") {
    if (active) await pull(active);
    const now = Date.now();
    for (const [id, k] of terms) if (id !== active && now - k.at > 5_000) await pull(id);
  }
  setTimeout(loop, active && terms.get(active)?.view.alive ? 350 : 2_000);
}
void list().then(loop);
setInterval(() => { if (document.visibilityState !== "hidden") void list(); }, 15_000);
export {};
