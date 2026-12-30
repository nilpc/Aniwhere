import { createServer } from "node:http";
import { readFileSync, statSync } from "node:fs";
import { serveClip } from "../tools/clip.mjs";

const port = process.env.WEB_PORT || "3000";
const publicOrigin=process.env.PUBLIC_ORIGIN;
if (publicOrigin && (!publicOrigin.startsWith("https://") || new URL(publicOrigin).origin!==publicOrigin))
  throw Error("Invalid public origin");
const origins = new Set(publicOrigin ? [publicOrigin] : ["localhost", "127.0.0.1"].map(host => `http://${host}:${port}`));
const media = new URL("../infra/fixtures/", import.meta.url);
const files = new Map();
for (const name of publicOrigin ? [] : ["neon-ronin", "blade-in-rain"]) {
  const clip = new URL(name + ".mp4", media);
  statSync(clip);
  files.set("/" + name + ".mp4", {clip});
  for (const [ext, type, base] of [
    ["m3u8","application/vnd.apple.mpegurl",media],
    ["vtt","text/vtt; charset=utf-8",import.meta.url],
    ["jpg","image/jpeg",import.meta.url],
  ]) {
    const file = name + "." + ext;
    files.set("/" + file, {type, body:readFileSync(new URL(file, base))});
  }
}

createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Cache-Control", "private, no-store");
  const origin = req.headers.origin;
  res.setHeader("Vary", "Origin");
  if (origin && !origins.has(origin)) return res.writeHead(403).end();
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
  }
  if (req.method === "OPTIONS") {
    return res.writeHead(204, {
      "Access-Control-Allow-Methods": "GET, HEAD",
      "Access-Control-Allow-Headers": "Range",
    }).end();
  }
  if (!["HEAD", "GET"].includes(req.method)) return res.writeHead(405).end();
  if (req.url === "/health") return res.end("ready");
  const path = /^\/api\/stream\/([a-f0-9-]{36})\/([a-z0-9.-]+)$/.exec(req.url);
  if (!path) return res.writeHead(404).end();
  const [,id,name] = path;
  const file = files.get("/" + name);
  const object = /^([a-f0-9-]{36})-[a-z0-9-]+\.(m3u8|ts|mp4|vtt|jpg)$/.exec(name);
  if (!file && !object) return res.writeHead(404).end();
  const token = /(?:^|;\s*)aniwhere_login=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie ?? "")?.[1];
  if (!token) return res.writeHead(401).end();
  try {
    const result = await fetch("http://api:3001/media", {
      method:"POST", signal:AbortSignal.timeout(4000),
      headers:{"Content-Type":"application/json","X-Session":token},
      body:JSON.stringify({id,file:name}),
    });
    if (!result.ok) return res.writeHead(result.status === 401 ? 401 : 503).end();
  } catch { return res.writeHead(503).end(); }
  if (object) {
    const type = {m3u8:"application/vnd.apple.mpegurl",ts:"video/mp2t",mp4:"video/mp4",
      vtt:"text/vtt; charset=utf-8",jpg:"image/jpeg"}[object[2]];
    try {
      return serveClip(req,res,"/home/node/objects/" + object[1] + "/" + name,type);
    } catch { return res.writeHead(503).end(); }
  }
  if (file.clip) return serveClip(req, res, file.clip);
  res.writeHead(200, {"Content-Type":file.type}).end(file.body);
}).listen(3078, "0.0.0.0");
