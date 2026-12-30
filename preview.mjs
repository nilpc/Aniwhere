import http from "node:http";
import { readFile } from "node:fs/promises";
import "./apps/web/compile.mjs";
import { serveClip } from "./tools/clip.mjs";
const files = {
  "/media/neon-ronin.m3u8": "application/vnd.apple.mpegurl",
  "/season.webp": "image/webp",
  "/streaming.js": "text/javascript",
  "/site.js": "text/javascript",
  "/site.css": "text/css",
  "/catalog.json": "application/json",
  "/hero.webp": "image/webp",
  "/scenes.webp": "image/webp",
  "/atlas.webp": "image/webp",
};
http
  .createServer(async (req, res) => {
    const url = req.url.split("?")[0];
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (url === "/media/neon-ronin.mp4") return serveClip(req, res);
    if (url === "/") {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.end(
        '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Aniwhere</title><link rel="stylesheet" href="/site.css"><div id="ani"></div><script type="module" src="/site.js"></script></html>',
      );
    }
    if (Object.hasOwn(files, url)) {
      res.setHeader("Content-Type", files[url]);
      return res.end(
        await readFile(new URL(url.startsWith("/media/") ? "./infra/fixtures/neon-ronin.m3u8" : "./apps/web/public" + url, import.meta.url)),
      );
    }
    res.writeHead(404).end();
  })
  .listen(3077, "127.0.0.1", () => console.log("http://127.0.0.1:3077"));
