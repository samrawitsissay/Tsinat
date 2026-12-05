// Serves the demo chat at http://localhost:8787  Usage: npm run demo
//
// With FAKE_CASES=1 it also pretends to be the Tsinat cases server
// (POST /rest/v1/cases), so the end-to-end test can check "Get help from
// Tsinat" without a real Supabase project. GET /__cases lists what arrived.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const port = Number(process.env.PORT) || 8787;
const fakeCases = process.env.FAKE_CASES === "1";
const cases = [];
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, GET, OPTIONS" };

createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  if (fakeCases && path === "/rest/v1/cases") {
    if (req.method === "OPTIONS") { res.writeHead(204, cors).end(); return; }
    if (req.method !== "POST" || req.headers.apikey !== "test-anon-key") { res.writeHead(401, cors).end("bad key"); return; }
    let body = "";
    for await (const chunk of req) body += chunk;
    cases.push(JSON.parse(body));
    res.writeHead(201, cors).end();
    return;
  }
  if (fakeCases && path === "/__cases") { res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(cases)); return; }
  if (path !== "/" && path !== "/index.html") { res.writeHead(404).end("Not found"); return; }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(await readFile(new URL("../demo/index.html", import.meta.url)));
}).listen(port, "127.0.0.1", () => console.log(`SafeHer demo chat: http://localhost:${port}`));
