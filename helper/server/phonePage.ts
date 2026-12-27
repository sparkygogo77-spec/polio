/**
 * 📝 NOTES (J, 27 Dec 2026: "i dont have access to the notes panel"): his notes on a laptop or phone, over any page the door
 * gives (`/phone/home`, `/phone/quick`). A key in the corner opens one sheet: a box, Leave note, his recent notes and what was
 * answered. A note waits for the coordinator's next look and interrupts no chat. Away from the home page's own parts (its
 * panel, sandbox and rounds use that corner) the key is hidden.
 */
export const NOTES = `<style id="pn-css">
#pn-key{position:fixed;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:2147483000;min-width:96px;height:48px;padding:0 16px;border-radius:24px;border:1px solid #7d9dff;background:#2f55e6;color:#fff;font:700 16px/1 system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.45)}
#pn-key[hidden],#pn[hidden]{display:none}
#pn-key b{margin-left:8px;padding:2px 8px;border-radius:999px;background:#fff;color:#1c2f8a;font-size:14px}
[data-ph-page=home]{padding-bottom:76px!important}
#pn{position:fixed;right:0;bottom:0;z-index:2147483001;width:min(560px,100%);height:min(720px,100dvh);display:flex;flex-direction:column;box-sizing:border-box;padding:0 14px calc(10px + env(safe-area-inset-bottom));border:1px solid rgba(150,170,255,.3);border-radius:18px 18px 0 0;background:#120a2a;color:#eef1ff;font:16px/1.4 system-ui,sans-serif;box-shadow:0 0 40px rgba(0,0,0,.6)}
#pn *{box-sizing:border-box}
#pn header{display:flex;align-items:center;margin:0;padding:8px 0}
#pn h2{flex:1;margin:0;font-size:18px}
#pn button{min-width:48px;min-height:48px;padding:0 16px;border-radius:14px;border:1px solid rgba(150,170,255,.3);background:rgba(255,255,255,.07);color:#fff;font:700 16px/1 system-ui,sans-serif}
#pn button[type=submit]{background:#2f55e6;border-color:#7d9dff}
#pn button:disabled{opacity:.45}
#pn textarea{display:block;width:100%;min-height:92px;padding:12px;border-radius:14px;border:1px solid rgba(150,170,255,.3);background:rgba(0,0,0,.4);color:#fff;font:16px/1.35 system-ui,sans-serif;resize:vertical}
#pn form>div{display:flex;align-items:center;gap:10px;margin:8px 0}
#pn-said{flex:1;font-size:14px;color:#c3cbec}#pn-said.no{color:#ff9aa5}
#pn-list{flex:1 1 0;min-height:0;overflow:auto;overscroll-behavior:contain;border-top:1px solid rgba(150,170,255,.22)}
#pn article{padding:12px 0;border-bottom:1px solid rgba(150,170,255,.16);overflow-wrap:anywhere}
#pn p{margin:0;white-space:pre-wrap}
#pn small{font-size:14px;color:#c3cbec}
#pn .re{margin-top:6px;padding-left:10px;border-left:3px solid #7dffb0}
</style><script>(()=>{
  /* Both step out of the page until it stands: React expects only its own there. */
  const css = document.getElementById("pn-css");
  css.remove(); document.currentScript.remove();
  const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };
  const SEEN = "polio.phone.notes.seen", home = location.pathname === "/phone/home";
  const ago = (at) => { const m = Math.round((Date.now() - Date.parse(at)) / 60000); return !Number.isFinite(m) ? "" : m < 1 ? "now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago"; };
  let seen = ""; try { seen = localStorage.getItem(SEEN) || ""; } catch { /* a private window */ }
  const count = el("b", { "data-pn-new": "", hidden: "" }), key = el("button", { id: "pn-key", type: "button", "data-pn-open": "", hidden: "" }, "Notes", count);
  const text = el("textarea", { "aria-label": "Your note", placeholder: "Leave a note. It interrupts no one." }), send = el("button", { type: "submit", "data-pn-send": "" }, "Leave note"), said = el("span", { id: "pn-said", role: "status" });
  const form = el("form", {}, text, el("div", {}, said, send)), list = el("div", { id: "pn-list" }), shut = el("button", { type: "button", "aria-label": "Close notes" }, "×");
  const sheet = el("section", { id: "pn", role: "dialog", "aria-label": "Notes", hidden: "" }, el("header", {}, el("h2", {}, "Notes"), shut), form, list);
  let ready = false, last = "", fresh = "", reading = false;
  const place = () => { key.hidden = !ready || !sheet.hidden || (home && location.hash.length > 1); };
  const mark = () => { if (sheet.hidden || !fresh || fresh === seen) return; seen = fresh; count.hidden = true; try { localStorage.setItem(SEEN, seen); } catch { /* counted again next time */ } };
  function draw(notes) {
    const replies = notes.filter((n) => n.repliedAt), more = replies.filter((n) => n.repliedAt > seen).length;
    fresh = replies.reduce((m, n) => (n.repliedAt > m ? n.repliedAt : m), "");
    count.textContent = more + " new"; count.hidden = !more;
    list.replaceChildren(...(notes.length ? notes.map((n) => el("article", { "data-pn-note": n.at }, el("p", {}, n.text), el("small", {}, [ago(n.at), n.reply ? (n.done ? "done" : "answered") : n.read ? "read" : "waiting"].filter(Boolean).join(" · ")), ...(n.reply ? [el("p", { class: "re", "data-pn-reply": "" }, n.reply)] : []))) : [el("p", { style: "padding:14px 0" }, "No notes yet.")]));
    mark();
  }
  async function read() {
    if (reading) return;
    reading = true;
    try {
      const r = await fetch("/phone/notes", { cache: "no-cache", signal: AbortSignal.timeout(15000) });
      if (r.ok) { const t = await r.text(); if (t !== last) { last = t; draw(JSON.parse(t).notes); } }
      ready = r.status !== 401;
    } catch { /* the PC did not answer: the last list stays */ }
    reading = false; place();
  }
  const open = (on) => { sheet.hidden = !on; place(); if (on) { mark(); void read(); text.focus(); } else key.focus(); };
  key.addEventListener("click", () => open(true));
  shut.addEventListener("click", () => open(false));
  sheet.addEventListener("keydown", (e) => { if (e.key === "Escape") open(false); });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const words = text.value.trim();
    if (!words || send.disabled) return;
    send.disabled = true; said.className = ""; said.textContent = "Sending…";
    let why = "your PC did not answer";
    try { const r = await fetch("/phone/notes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: words }) }), j = await r.json(); why = r.ok && j.ok ? "" : j.error || "your PC answered " + r.status; } catch { /* why says it */ }
    send.disabled = false; said.className = why ? "no" : "";
    said.textContent = why ? "Not sent: " + why + "." : "Kept. It is read at the next look.";
    if (!why) { if (text.value.trim() === words) text.value = ""; void read(); }
  });
  const start = () => { document.body.append(css, key, sheet); void read(); setInterval(() => { if (document.visibilityState !== "hidden") void read(); }, 8000); };
  addEventListener("hashchange", place); addEventListener("popstate", place);
  if (document.readyState === "complete") start(); else addEventListener("load", start);
})()</script>`;

/**
 * 📱 PHONE 2: the page J's phone opens on this PC's Tailscale address (`phone.ts`). One file, no outside scripts:
 * the code entry until paired, then what waits on him: picture rounds (swipe, press for full screen, Pick under each,
 * None of these), checks (Looks right) and the chats' lines. Folded by default, one press per action, read every 8 s.
 * It holds no data itself; everything comes from the key-checked routes.
 */
export const PHONE_PAGE = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Polio · Phone</title>
<style>
:root{--ink:#eef1ff;--soft:rgba(220,226,255,.62);--edge:rgba(150,170,255,.22)}
*{box-sizing:border-box}
body{margin:0;min-height:100dvh;color:var(--ink);font:15px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;background:radial-gradient(120% 70% at 70% 0%,#2a1650 0%,#120a2a 45%,#05040d 100%) fixed}
main{max-width:520px;margin:0 auto;padding:16px 16px 80px}
header{display:flex;align-items:baseline;gap:8px;margin-bottom:8px}
h1{margin:0;font-size:20px;font-weight:800}
#reach{margin-left:auto;font-size:12px;color:#7dffb0}
section{border-top:1px solid var(--edge)}
.head{display:flex;width:100%;align-items:center;gap:8px;padding:14px 4px;background:none;border:0;color:var(--ink);font:700 16px/1.2 inherit;text-align:left}
.head span:first-child{flex:1}
.n{min-width:26px;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.08);text-align:center;font-size:13px}
.n.lit{background:#3f6bff}
.body{padding-bottom:14px}
.soft{color:var(--soft);font-size:13px}
.strip{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px}
figure{flex:0 0 86%;scroll-snap-align:center;margin:0}
.pic{display:block;width:100%;padding:0;border:1px solid var(--edge);border-radius:12px;background:#000;overflow:hidden}
.pic img{display:block;width:100%;aspect-ratio:4/3;object-fit:contain}
figcaption{display:flex;align-items:center;gap:10px;margin-top:8px}
figcaption span{flex:1;color:var(--soft);font-size:13px}
.press{padding:12px 16px;min-height:44px;border-radius:12px;border:1px solid var(--edge);background:linear-gradient(180deg,#4d7bff,#2f55e6);color:#fff;font:700 15px/1 inherit;box-shadow:0 0 14px rgba(70,110,255,.35)}
.press.quiet{background:rgba(255,255,255,.06);box-shadow:none;padding:8px 12px;min-height:36px;font-size:13px;margin-top:8px}
.press:disabled{opacity:.45}
.title{font-weight:700;font-size:14.5px;margin-bottom:8px}
.said{margin-top:8px;font-size:13px;color:#7dffb0}.said.no{color:#ff8a96}
.chat{display:flex;gap:10px;padding:8px 0}.dot{width:10px;height:10px;margin-top:5px;border-radius:999px;flex:0 0 auto}
#full{position:fixed;inset:0;z-index:5;background:rgba(0,0,0,.94);display:none;flex-direction:column}
#full.on{display:flex}#full .x{align-self:flex-end;margin:10px;width:44px;height:44px;border-radius:999px;border:1px solid var(--edge);background:rgba(255,255,255,.08);color:#fff;font-size:20px}
#full .strip{flex:1}#full .page{flex:0 0 100%;scroll-snap-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px}
#full img{max-width:100%;max-height:80vh;object-fit:contain}
#pair{display:none}#pair.on{display:block}#pair input{width:100%;font:800 28px/1 ui-monospace,monospace;letter-spacing:.3em;text-align:center;padding:14px;border-radius:12px;border:1px solid var(--edge);background:rgba(0,0,0,.4);color:#fff;margin:12px 0}
</style></head>
<body><main>
<header><h1>Waiting on you</h1><span id="reach"></span></header>
<a class="press" id="draw" href="/phone/pad" style="display:none;text-decoration:none;text-align:center;margin:0 0 12px">✒️ Draw on your PC</a>
<div id="pair"><p>Type the 6-digit code the Builder shows on your PC (Phone → Your phone).</p>
<input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="Code"><button class="press" id="pairgo" type="button">Pair this phone</button><div id="pairsaid" class="said no"></div></div>
<div id="lists"></div>
</main>
<div id="full" role="dialog"><button class="x" type="button" aria-label="Close">×</button><div class="strip"></div></div>
<script>
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, attrs = {}, kids = []) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } for (const k of kids) e.append(k); return e; };
  const pic = (p) => "/phone/file/" + p.split("/").map(encodeURIComponent).join("/");
  const COLOUR = { need: "#ff5a6e", work: "#3fb6ff", rest: "#ffcf3a", park: "#b483ff" };
  const DROP = "none: drop all, try again";
  let open = "rounds", last = "", sent = {};
  async function post(path, body) {
    try { const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" }); const j = await r.json().catch(() => null); return r.ok && j && j.ok ? { ok: true } : { ok: false, words: "Not sent: " + ((j && j.error) || r.status) + "." }; }
    catch { return { ok: false, words: "Not sent: the PC did not answer." }; }
  }
  function fold(id, title, count, fill) {
    const s = el("section", { "data-phone-fold": id, "data-open": open === id ? "1" : "0" });
    const n = el("span", { class: "n" + (count ? " lit" : ""), "data-phone-count": id, text: String(count) });
    s.append(el("button", { class: "head", type: "button", "aria-expanded": String(open === id), onclick: () => { open = open === id ? "" : id; last = ""; read(); } }, [el("span", { text: title }), n, el("span", { class: "soft", text: open === id ? "⌄" : "›" })]));
    if (open === id) { const b = el("div", { class: "body" }); fill(b); s.append(b); }
    return s;
  }
  function full(r, at) {
    const f = $("#full"), strip = $(".strip", f);
    strip.replaceChildren(...r.options.map((o) => el("div", { class: "page" }, [el("img", { src: pic(o.picture), alt: o.label }), el("div", { text: o.key.toUpperCase() + " · " + o.label })])));
    f.dataset.phoneFull = r.id; f.classList.add("on");
    requestAnimationFrame(() => { strip.scrollLeft = at * strip.clientWidth; });
  }
  $("#full .x").addEventListener("click", () => $("#full").classList.remove("on"));
  function round(r) {
    const a = el("article", { "data-phone-round": r.id, style: "margin:0 0 18px" });
    a.append(el("div", { class: "title", text: r.title }));
    const said = el("div", { class: "said", "data-phone-said": "" });
    const vote = async (option, btns) => {
      btns.forEach((b) => (b.disabled = true));
      const s = await post("/phone/vote", { round: r.id, option });
      said.textContent = s.ok ? (option === DROP ? "Sent: none of these." : "Sent: " + option.toUpperCase() + ". The coordinator reads it on your next message.") : s.words;
      said.className = "said" + (s.ok ? "" : " no"); said.dataset.phoneSaid = s.ok ? "ok" : "no";
      if (s.ok) sent[r.id] = said.textContent; else btns.forEach((b) => (b.disabled = false));
    };
    const btns = [];
    const strip = el("div", { class: "strip", "data-phone-strip": "" }, r.options.map((o, i) => {
      const b = el("button", { class: "press", type: "button", "data-phone-pick": o.key, text: "Pick " + o.key.toUpperCase(), onclick: () => vote(o.key, btns) });
      btns.push(b);
      return el("figure", { "data-phone-option": o.key }, [el("button", { class: "pic", type: "button", "aria-label": "Full screen " + o.key, onclick: () => full(r, i) }, [el("img", { src: pic(o.picture), alt: o.label })]), el("figcaption", {}, [el("span", { text: o.label }), b])]);
    }));
    const none = el("button", { class: "press quiet", type: "button", "data-phone-drop": r.id, text: "None of these", onclick: () => vote(DROP, btns.concat(none)) });
    btns.push(none);
    a.append(strip, none, said);
    return a;
  }
  function draw(f) {
    const rounds = f.rounds.filter((r) => !sent[r.id]);
    const lists = $("#lists");
    lists.replaceChildren(
      fold("rounds", "Pictures to pick", rounds.length, (b) => { if (!rounds.length) b.append(el("div", { class: "soft", text: "Nothing to pick." })); rounds.forEach((r) => b.append(round(r))); Object.values(sent).forEach((w) => b.append(el("div", { class: "said", "data-phone-said": "ok", text: w }))); }),
      fold("checks", "To look at", f.checks.length, (b) => { if (!f.checks.length) b.append(el("div", { class: "soft", text: "Nothing to look at." })); f.checks.forEach((c) => { const d = el("div", { "data-phone-check": c.id, style: "margin-bottom:14px" }); if (c.picture) d.append(el("img", { src: pic(c.picture), alt: "", style: "display:block;width:100%;border-radius:12px;border:1px solid var(--edge);background:#000;margin-bottom:8px" })); const btn = el("button", { class: "press", type: "button", "data-phone-tick": c.id, text: "Looks right", onclick: async () => { btn.disabled = true; const s = await post("/phone/check", { id: c.id }); btn.textContent = s.ok ? "Ticked" : "Looks right"; if (!s.ok) { btn.disabled = false; d.append(el("div", { class: "said no", text: s.words })); } } }); d.append(el("div", { style: "display:flex;gap:10px;align-items:center" }, [el("span", { style: "flex:1;font-size:13.5px", text: c.what }), btn])); b.append(d); }); }),
      fold("chats", "Chats", f.chats.length, (b) => f.chats.forEach((c) => b.append(el("div", { class: "chat", "data-phone-chat": c.badge }, [el("span", { class: "dot", style: "background:" + (COLOUR[c.state] || "#888") + ";box-shadow:0 0 8px " + (COLOUR[c.state] || "#888") }), el("div", {}, [el("div", { style: "font-weight:700;font-size:14px", text: c.badge }), ...c.lines.map((l) => el("div", { class: "soft", text: l }))])])))),
    );
  }
  async function read() {
    let r = null;
    try { r = await fetch("/phone/feed", { cache: "no-store", credentials: "same-origin" }); } catch { $("#reach").textContent = "PC not reached"; $("#reach").style.color = "#ff8a96"; return; }
    if (r.status === 401) { $("#pair").classList.add("on"); $("#lists").replaceChildren(); $("#reach").textContent = "Not paired"; $("#reach").style.color = "#ffcf3a"; return; }
    $("#pair").classList.remove("on"); $("#draw").style.display = "block";
    const j = await r.json().catch(() => null);
    if (!j || !j.ok) { $("#reach").textContent = "PC not reached"; return; }
    /* 📱 PHONEBUILD: paired, and the Builder is open to this phone: its home is the page he came for. */
    if (j.builder && !location.pathname.endsWith("/quick")) { location.replace("/phone/home"); return; }
    $("#reach").textContent = "PC on"; $("#reach").style.color = "#7dffb0"; $("#reach").dataset.phoneReach = "ok";
    const key = JSON.stringify(j);
    if (key !== last && !document.activeElement?.closest?.("[data-phone-round]")) { last = key; draw(j); }
  }
  $("#pairgo").addEventListener("click", async () => {
    const s = await post("/phone/pair", { code: $("#code").value.replace(/\\D/g, "") });
    $("#pairsaid").textContent = s.ok ? "" : s.words;
    if (s.ok) { last = ""; read(); }
  });
  const scanned = /^#code=(\\d{6})$/.exec(location.hash);
  if (scanned) { history.replaceState(null, "", "/phone"); post("/phone/pair", { code: scanned[1] }).then((s) => { if (s.ok) location.href = "/phone/pad"; else { $("#pairsaid").textContent = s.words; read(); } }); } else read();
  setInterval(() => { if (document.visibilityState !== "hidden") read(); }, 8000);
})();
</script>${NOTES}</body></html>`;

/**
 * ✒️ PENPHONE: the drawing pad (`/phone/pad`): the sandbox open on the PC, live, filling the phone held either way. The
 * page only shows the picture and sends moves; what they mean is worked out in the Builder (`src/features/phone/pen/`).
 * Its own ink shows under the pen at once, before the PC's picture comes back. A picture: 4 bytes its number, 4 bytes the
 * last move it has in it, then the JPEG.
 */
export const PAD_PAGE = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="robots" content="noindex"><meta name="mobile-web-app-capable" content="yes"><meta name="theme-color" content="#05040d"><title>Polio · Pen</title>
<style>
:root{--ink:#eef1ff;--edge:rgba(150,170,255,.28)}
*{box-sizing:border-box;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
html,body{margin:0;height:100%;overflow:hidden;overscroll-behavior:none;color:var(--ink);font:15px/1.3 system-ui,sans-serif;background:radial-gradient(120% 70% at 70% 0%,#2a1650 0%,#120a2a 45%,#05040d 100%)}
#app{position:fixed;inset:0;display:grid;grid-template-rows:auto minmax(0,1fr) auto;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
#bar,#foot{display:flex;gap:6px;padding:6px;align-items:center;min-width:0}
button,a.k{min-width:44px;height:44px;padding:0 12px;border-radius:12px;border:1px solid var(--edge);background:rgba(255,255,255,.06);color:var(--ink);font:700 14px/1 inherit;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap}
#bar>*{flex:1 1 44px;flex-direction:column;gap:2px;height:48px;padding:0 2px;font-size:11px}#bar b{font-size:17px;line-height:1}
button[aria-pressed=true]{background:rgba(61,139,255,.34);border-color:#3d8bff}
#view{position:relative;overflow:hidden;touch-action:none}
#view canvas{position:absolute;touch-action:none}
#say{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;font-weight:700;pointer-events:none}
#what{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}
#words{flex:1;min-width:0;height:44px;border-radius:12px;border:1px solid var(--edge);background:rgba(0,0,0,.4);color:#fff;padding:0 12px;font:15px inherit;-webkit-user-select:text;user-select:text}
#ms{font-size:12px;color:#7dffb0}
#wheel{position:absolute;width:0;height:0;display:none;pointer-events:none}
#wheel.on{display:block}
#wheel div{position:absolute;width:74px;height:56px;margin:-28px 0 0 -37px;border-radius:14px;border:1px solid var(--edge);background:rgba(16,9,36,.94);display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11px;text-align:center;line-height:1.1}
#wheel div b{font-size:18px}#wheel div.on{background:#2f55e6;border-color:#8fb0ff}
@media (orientation:landscape) and (max-height:520px){#app{grid-template-rows:minmax(0,1fr);grid-template-columns:auto minmax(0,1fr) auto}#bar{flex-direction:column;overflow-y:auto;width:72px}#bar>*{flex:1 1 40px;width:100%;min-height:40px}#foot{flex-direction:column-reverse;width:150px}#words{flex:0 0 44px;width:100%}#what{flex:0 0 auto;width:100%;white-space:normal}#ms{order:-1}}
</style></head>
<body><div id="app">
<div id="bar"><button data-pad-key="draw" aria-pressed="true"><b>✎</b>Draw</button><button data-pad-key="move" aria-pressed="false"><b>✥</b>Move</button><button data-pad-key="rub" aria-pressed="false"><b>⌫</b>Rub out</button><button data-pad-key="turn" aria-pressed="false"><b>⟳</b>Turn</button><button data-pad-key="undo"><b>↶</b>Undo</button><button id="full"><b>⛶</b>Full</button><a class="k" id="alone" href="https://polio-two.vercel.app/phone/draw" aria-label="Draw without the PC"><b>☾</b>Alone</a></div>
<div id="view"><canvas id="pic"></canvas><canvas id="ink"></canvas><div id="say" data-pad-say="">Reaching your PC…</div><div id="wheel"></div></div>
<div id="foot"><input id="words" maxlength="500" placeholder="Words for this note" aria-label="Words for this note"><span id="what"></span><span id="ms"></span></div>
</div>
<script>
(() => {
  const $ = (s) => document.querySelector(s), view = $("#view"), pic = $("#pic"), ink = $("#ink"), say = $("#say"), wheel = $("#wheel");
  const KEYS = [["draw","✎","Draw"],["move","✥","Move"],["bigger","⬈","Bigger piece"],["next","＋","New note"],["undo","↶","Undo"],["smaller","⬋","Smaller piece"]];
  const pg = pic.getContext("2d"), ig = ink.getContext("2d");
  let ws = null, q = 0, sent = [], state = { tool: "draw" }, penSeen = false, box = { x: 0, y: 0, w: 1, h: 1 }, shape = 16 / 9, tries = 0, gone = false, lags = [], wiped = 0;
  const out = (v) => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(v)); return true; } return false; };
  function lay() {
    const W = view.clientWidth, H = view.clientHeight, w = Math.min(W, H * shape), h = w / shape;
    box = { x: (W - w) / 2, y: (H - h) / 2, w, h };
    const d = Math.min(3, devicePixelRatio || 1);
    for (const c of [pic, ink]) { c.style.left = box.x + "px"; c.style.top = box.y + "px"; c.style.width = w + "px"; c.style.height = h + "px"; }
    ink.width = Math.round(w * d); ink.height = Math.round(h * d); ig.setTransform(d, 0, 0, d, 0, 0); ig.lineCap = "round";
    showWheel();
  }
  new ResizeObserver(lay).observe(view);
  function showWheel() {
    const w = state.wheel; wheel.className = w ? "on" : "";
    if (!w) return;
    const R = 84, x = box.x + w.x * box.w, y = box.y + w.y * box.h;
    wheel.style.left = x + "px"; wheel.style.top = y + "px";
    wheel.replaceChildren(...KEYS.map(([id, icon, name], i) => { const a = i / KEYS.length * 2 * Math.PI, e = document.createElement("div"), b = document.createElement("b"); b.textContent = icon; e.append(b, name); e.dataset.wheel = id; e.className = w.on === id ? "on" : ""; e.style.left = Math.sin(a) * R + "px"; e.style.top = -Math.cos(a) * R + "px"; return e; }));
  }
  function show() {
    document.querySelectorAll("[data-pad-key]").forEach((b) => { if (b.dataset.padKey !== "undo") b.setAttribute("aria-pressed", String(b.dataset.padKey === state.tool)); });
    $("#what").textContent = state.said || (state.tool === "move" && state.what ? state.what + (state.of > 1 ? " · " + state.size + " of " + state.of : "") : state.notes ? state.notes + (state.notes === 1 ? " note" : " notes") : "");
    if (document.activeElement !== $("#words")) $("#words").value = state.words || "";
    $("#words").style.borderColor = state.note || "";
    showWheel();
  }
  const words = (t) => { say.textContent = t; say.style.display = t ? "flex" : "none"; };
  async function join() {
    if (gone) return;
    const may = await fetch("/phone/pad/may", { cache: "no-store" }).then((r) => (r.status === 401 ? { pair: true } : r.json()), () => null);
    if (may && may.pair) { location.href = "/phone"; return; }
    if (!may) { words("Your PC did not answer. Is it on, with Tailscale connected on both?"); return again(); }
    if (!may.draw) { words("Drawing is off. On the PC: Phone, Your phone, Draw from your phone."); return again(); }
    const s = ws = new WebSocket("ws://" + location.host + "/phone/pad/live");
    s.binaryType = "arraybuffer";
    s.onopen = () => { tries = 0; giveKept(); };
    s.onmessage = (e) => { if (typeof e.data === "string") hear(JSON.parse(e.data)); else picture(e.data); };
    s.onclose = () => { if (ws === s) { ws = null; if (!gone) words("Reaching your PC…"); again(); } };
  }
  const again = () => setTimeout(() => { if (!ws) join(); }, Math.min(5000, 500 * 2 ** tries++));
  function hear(m) {
    if (m.lost) { gone = true; words("Another phone took over. Reload to take it back."); return; }
    if (m.sandbox === false) words("Open a sandbox in the Builder on your PC.");
    if (m.sandbox === true && !pic.width) words("Waiting for the picture…");
    if (m.state) { if (m.state.hidden) words("Bring the Builder to the front on your PC."); else if (state.hidden) words(""); state = m.state; show(); }
    if (m.kept) kept(m.kept);
  }
  let busy = false, next = null;
  async function picture(buf) {
    if (busy) { if (next) out({ ack: new DataView(next).getUint32(0) }); next = buf; return; }
    busy = true;
    const v = new DataView(buf), n = v.getUint32(0), has = v.getUint32(4);
    try {
      const b = await createImageBitmap(new Blob([new Uint8Array(buf, 8)], { type: "image/jpeg" }));
      if (pic.width !== b.width || pic.height !== b.height) { pic.width = b.width; pic.height = b.height; shape = b.width / b.height; lay(); }
      pg.drawImage(b, 0, 0); b.close(); if (!state.hidden) words("");
      if (has >= wiped && wiped) { ig.clearRect(0, 0, box.w, box.h); wiped = 0; }
      const now = performance.now();
      while (sent.length && sent[0][0] <= has) { const s = sent.shift(); if (s[0] === has) { lags.push(now - s[1]); if (lags.length > 30) lags.shift(); } }
      if (lags.length) { const ms = Math.round([...lags].sort((a, b) => a - b)[lags.length >> 1]); $("#ms").textContent = ms + " ms"; $("#ms").dataset.ms = ms; }
    } catch { /* a broken picture: the next one comes */ }
    out({ ack: n }); busy = false;
    if (next) { const x = next; next = null; picture(x); }
  }
  /* ---- the pen and the fingers */
  const last = new Map(), touches = new Set();
  const KIND = { pointerdown: "d", pointermove: "m", pointerup: "u", pointercancel: "c" };
  function on(e) {
    e.preventDefault();
    if (document.activeElement === $("#words")) $("#words").blur();
    const r = ink.getBoundingClientRect(), pen = e.pointerType === "pen" || e.pointerType === "mouse";
    if (e.type === "pointerdown") try { view.setPointerCapture(e.pointerId); } catch { /* gone already */ }
    const at = (p, k) => ({ k, id: e.pointerId, pen, x: (p.clientX - r.left) / r.width, y: (p.clientY - r.top) / r.height, p: p.pressure, b: p.buttons, t: e.timeStamp, w: (p.width || 0) / r.width });
    const few = e.type === "pointermove" && e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    const s = (few.length ? few : [e]).map((p) => at(p, KIND[e.type]));
    if (out({ s, q: ++q })) { sent.push([q, performance.now()]); if (sent.length > 400) sent.shift(); }
    /* his own ink at once, until the PC's picture has it */
    if (pen) penSeen = true;
    else { if (e.type === "pointerdown") touches.add(e.pointerId); else if (e.type !== "pointermove") touches.delete(e.pointerId); }
    /* a second finger means the view: the line the first one began goes */
    if (!penSeen && touches.size > 1) { last.clear(); ig.clearRect(0, 0, box.w, box.h); }
    const hand = pen || (!penSeen && touches.size <= 1);
    if (!hand || state.tool !== "draw" || state.wheel || (e.buttons & 34)) { last.delete(e.pointerId); return; }
    if (e.type === "pointerdown") { ig.clearRect(0, 0, box.w, box.h); wiped = 0; }
    for (const p of s) {
      const now = [p.x * box.w, p.y * box.h], was = last.get(e.pointerId);
      if (was && p.k === "m") { ig.strokeStyle = state.note || "#ff3b6b"; ig.lineWidth = 1.5 + (pen ? p.p : 0.4) * 9; ig.beginPath(); ig.moveTo(...was); ig.lineTo(...now); ig.stroke(); }
      last.set(e.pointerId, now);
    }
    if (e.type === "pointerup" || e.type === "pointercancel") { last.delete(e.pointerId); wiped = q; }
  }
  for (const k in KIND) view.addEventListener(k, on);
  for (const k of ["contextmenu", "touchstart", "touchmove", "selectstart"]) view.addEventListener(k, (e) => e.preventDefault(), { passive: false });
  document.querySelectorAll("[data-pad-key]").forEach((b) => b.addEventListener("click", () => out({ press: b.dataset.padKey })));
  $("#full").addEventListener("click", () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); });
  $("#words").addEventListener("input", (e) => out({ words: e.target.value }));
  $("#words").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.target.blur(); out({ press: "next" }); } });
  /* ---- marks he made while the PC was off: handed over by the phone's own sandbox page, which opened this one */
  /* the live site, or the same page through this PC's own Builder door (phone-door, the same key) */
  const HOMES = ["https://polio-two.vercel.app", "http://" + location.hostname + ":47823"];
  let giving = null, home = "";
  addEventListener("message", (e) => { if (e.source !== window.opener || !HOMES.includes(e.origin) || !Array.isArray(e.data?.notes)) return; home = e.origin; giving = e.data.notes; giveKept(); });
  $("#alone").href += "#pc=" + location.host;
  const giveKept = () => { if (giving?.length) out({ notes: giving }); };
  function kept(ids) { if (home) window.opener?.postMessage({ kept: ids }, home); giving = giving?.filter((n) => !ids.includes(n.id)); $("#what").textContent = ids.length ? ids.length + (ids.length === 1 ? " note is" : " notes are") + " on your PC" : "Your PC has no room for more notes yet"; }
  if (window.opener) for (const h of HOMES) window.opener.postMessage({ ready: true }, h);
  join();
})();
</script></body></html>`;
