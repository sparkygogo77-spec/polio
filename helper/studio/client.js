// The build current.json names now. It stays this window's until J presses "Update ready".
window.appVersion?.().then((build) => {
  if (!/^v-[\dTZ-]+$/.test(build?.version)) throw new Error("No build yet");
  window.appBuild = build.version;
  document.head.appendChild(Object.assign(document.createElement("script"), { src: "../../build/studio/" + build.version + "/studio.js" }));
}).catch(() => { document.querySelector("#studio p").textContent = "Studio has no finished build. Close it and open it again."; });
