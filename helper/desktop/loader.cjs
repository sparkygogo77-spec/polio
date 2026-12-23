const { transform } = require("next/dist/build/swc");

module.exports = function (source) {
  if (this.resourcePath.endsWith(".css")) {
    return `document.head.appendChild(document.createElement("style")).textContent = ${JSON.stringify(source)}`;
  }
  const done = this.async();
  // Builder's public assets are relative to the app document under file:.
  transform(source.replaceAll("`/orb/orb-", "`../../public/orb/orb-"), {
    filename: this.resourcePath,
    jsc: {
      target: "es2022",
      parser: { syntax: "typescript", tsx: this.resourcePath.endsWith(".tsx") },
      transform: { react: { runtime: "automatic" } },
    },
  }).then(({ code }) => done(null, code), done);
};
