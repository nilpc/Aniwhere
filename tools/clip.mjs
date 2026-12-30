import { createReadStream, statSync } from "node:fs";
import { pipeline } from "node:stream";

const preview = new URL("../infra/fixtures/neon-ronin.mp4", import.meta.url);
export function serveClip(req, res, clip = preview, type = "video/mp4") {
  const size = statSync(clip).size;
  const range = req.headers.range;
  let start = 0, end = size - 1;
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Type", type);
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || !(match[1] || match[2])) return invalid();
    if (!match[1]) start = Math.max(0, size - Number(match[2]));
    else {
      start = Number(match[1]);
      if (match[2]) end = Math.min(end, Number(match[2]));
    }
    if (start > end || start >= size) return invalid();
    res.statusCode = 206;
    res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
  }
  res.setHeader("Content-Length", end - start + 1);
  if (req.method === "HEAD") return res.end();
  pipeline(createReadStream(clip, { start, end }), res, () => {});
  function invalid() {
    res.writeHead(416, { "Content-Range": "bytes */" + size });
    res.end();
  }
}
