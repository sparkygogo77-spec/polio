// This document is local. Only the desktop host can reach the Helper.
if (window.panelRequest) {
  window.fetch = async (input, options) => {
    const request = new Request(input, options);
    const url = new URL(request.url);
    if (url.origin !== "http://127.0.0.1:47821") return new Response(null, { status: 404 });
    // The panel probes the dock when health fails. Never fake a response
    // on that path or an unplugged Helper will look connected.
    if (url.pathname === "/dock") throw new TypeError("No browser dock in the desktop window");
    request.signal.throwIfAborted();
    const body = request.method === "POST" ? await request.text() : undefined;
    const { status, text } = await window.panelRequest(url.pathname + url.search, request.method, body);
    request.signal.throwIfAborted();
    return new Response(text, { status, headers: { "Content-Type": "application/json" } });
  };
  // The build current.json names now. It stays this window's until J reloads.
  window.appVersion().then((build) => {
    if (!/^v-[\dTZ-]+$/.test(build?.version)) throw new Error("No build yet");
    const from = "../../build/neon/" + build.version + "/";
    window.appBuild = build.version;
    const style = Object.assign(document.createElement("link"), { rel: "stylesheet", href: from + "panel.css" });
    // Styles first, so the panel never shows bare.
    style.onload = style.onerror = () => document.head.appendChild(Object.assign(document.createElement("script"), { src: from + "panel.js" }));
    document.head.appendChild(style);
  }).catch(() => { document.querySelector("#panel p").textContent = "This window has no finished build. Close it and open it again."; });
}
