import { stripTypeScriptTypes } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
const raw = readFileSync(
  new URL("./components/streaming.ts", import.meta.url),
  "utf8",
);
export const components = stripTypeScriptTypes(raw);
writeFileSync(new URL("./public/streaming.js", import.meta.url), components);
