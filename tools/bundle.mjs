import { components } from "../apps/web/compile.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";

let motion = "";
if (existsSync("apps/web/node_modules/esbuild")) {
  const requireWeb = createRequire(new URL("../apps/web/package.json", import.meta.url));
  const { outputFiles } = await requireWeb("esbuild").build({
    entryPoints: ["apps/web/components/offline.tsx"],
    bundle: true,
    minify: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    legalComments: "inline",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  motion = "<script data-animation>" + outputFiles[0].text + "</script>";
} else {
  console.warn("Using CSS and Canvas. Install apps/web dependencies for full motion.");
}
const read = (file, encoding = "utf8") =>
  readFileSync("apps/web/public/" + file, encoding);
const css = read("site.css").replace(
  /\/(hero|atlas|scenes|season)\.webp/g,
  (_, name) => "data:image/webp;base64," + read(name + ".webp", "base64"),
);
const js =
  components.replace(/^export /gm, "") +
  "\n" +
  read("site.js")
    .replace(/^import\s*\{[^}]+\}\s*from\s*["']\.\/streaming.js["'];?/, "")
    .replace(
      /fetch\(root\.dataset\.catalog\s*\|\|\s*["']\/catalog.json["']\)/,
      "Promise.resolve({json:()=>" + read("catalog.json") + "})",
    );
if (js.includes("fetch(")) throw Error("Unexpected remote dependency");
writeFileSync(
  "Aniwhere.html",
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Aniwhere</title><style>' +
    css +
    '</style></head><body><div id="ani" data-promo="data:video/mp4;base64,' +
    readFileSync("infra/fixtures/neon-ronin.mp4", "base64") + '"></div>' +
    motion +
    '<script type="module">' +
    js +
    "</script></body></html>",
);
