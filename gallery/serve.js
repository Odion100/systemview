// The Component Library app's own process (RFC-080 slice 6). An app is a URL served by its own
// process (autobot apps.md); this is that process — a tiny static server for the gallery surface
// and the self-contained components bundle it loads. It relies on NOTHING else (not the hub): the
// shell launches it, `/health` says when it is up. Registered as a built-in in autobot's app
// registry.
//
//   node gallery/serve.js [port]     (default 3600)
const http = require("http");
const fs = require("fs");
const path = require("path");

// 3700 — 3600 is already the relative-scale-sim app. apps.json ports in use: 3000 systemview,
// 3200 blink, 3300 workers, 3400 bustudio, 3600 relative-scale-sim.
const PORT = Number(process.argv[2] || process.env.GALLERY_PORT || 3700);
const GALLERY = __dirname;
const BUILD = path.resolve(__dirname, "..", "components.build");
const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".map": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

const server = http.createServer((req, res) => {
  const url = (req.url || "/").split("?")[0];
  if (url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: true, app: "library" }));
  }
  // The compiled bundle (and its code-split chunks) live under /lib/; everything else is a gallery
  // file. Each is served only from its own directory — a path escaping its base is refused.
  const underLib = url.startsWith("/lib/");
  const base = underLib ? BUILD : GALLERY;
  const rel = url === "/" || url === "/index.html" ? "index.html" : underLib ? url.slice(5) : url.replace(/^\//, "");
  const resolved = path.resolve(base, rel);
  if (resolved !== base && !resolved.startsWith(base + path.sep)) {
    res.writeHead(403);
    return res.end("forbidden");
  }
  fs.readFile(resolved, (err, buf) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("not found");
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(resolved)] || "application/octet-stream" });
    res.end(buf);
  });
});

server.on("error", (err) => {
  // A failed bind must be LOUD, not silent — a gallery that "started" on a taken port but answers
  // someone else's app is worse than a crash (measured: 3600 was already relative-scale-sim).
  console.error(`[library] could not listen on ${PORT}: ${err.code || err.message}`);
  process.exit(1);
});
server.listen(PORT, () => console.log(`[library] gallery served on http://localhost:${PORT}`));
