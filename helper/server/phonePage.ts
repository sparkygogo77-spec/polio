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
main{max-width:520px;margin:0 auto;padding:16px 16px 40px}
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
    $("#pair").classList.remove("on");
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
  read(); setInterval(() => { if (document.visibilityState !== "hidden") read(); }, 8000);
})();
</script></body></html>`;
