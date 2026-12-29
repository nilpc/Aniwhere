import { readFileSync, writeFileSync } from "node:fs";
const read = (file, encoding = "utf8") =>
  readFileSync("apps/web/public/" + file, encoding);
const css = read("site.css").replace(
  /\/(hero|atlas|scenes)\.png/g,
  (_, name) => "data:image/png;base64," + read(name + ".png", "base64"),
);
const js = read("site.js").replace(
  /fetch\(root\.dataset\.catalog\s*\|\|\s*["']\/catalog.json["']\)/,
  "Promise.resolve({json:()=>" + read("catalog.json") + "})",
);
if (js.includes("fetch(")) throw Error("Unexpected remote dependency");
writeFileSync(
  "Aniwhere.html",
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Aniwhere</title><style>' +
    css +
    '</style></head><body><div id="ani"></div><script type="module">' +
    js +
    "</script></body></html>",
);
