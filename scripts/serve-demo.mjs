// Serves the demo chat at http://localhost:8787  Usage: npm run demo
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const port = Number(process.env.PORT) || 8787;
createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  if (path !== "/" && path !== "/index.html") { res.writeHead(404).end("Not found"); return; }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(await readFile(new URL("../demo/index.html", import.meta.url)));
}).listen(port, "127.0.0.1", () => console.log(`SafeHer demo chat: http://localhost:${port}`));
