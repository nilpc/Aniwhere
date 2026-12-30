import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const origin = "http://127.0.0.1:"+(process.env.WEB_PORT || 3000);
const username = "test_" + randomBytes(9).toString("hex");
const password = randomBytes(24).toString("hex");
const cwd = fileURLToPath(new URL("../", import.meta.url));
function database(sql) {
  return execFileSync("docker", [
    "compose", "exec", "-T", "db", "psql", "-XAtq", "-v", "ON_ERROR_STOP=1",
    "-U", "aniwhere", "-d", "aniwhere",
  ], { cwd, input: sql, encoding: "utf8", timeout: 15000 }).trim();
}
async function get(path) {
  const response = await fetch(origin + path, {signal: AbortSignal.timeout(8000)});
  assert.equal(response.status, 200, path + " returned HTTP " + response.status);
  return response;
}
let cookie = "";
async function viewer(action, fields = {}, expected = 200) {
  const response = await fetch(origin + "/api/viewer", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(12000),
    headers: { origin, cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...fields }),
  });
  assert.equal(response.status, expected, action + " returned HTTP " + response.status);
  if (expected !== 200) return;
  const session = response.headers.get("set-cookie");
  if (session) cookie = session.split(";")[0];
  return response.json();
}

const catalog = await (await get("/api/catalog")).json();
assert.equal(catalog.find(x => x.id === 5)?.seasons?.[1]?.[1], "The Last Signal");
assert.equal((await fetch(origin+"/media/neon-ronin.m3u8")).status,404);
console.log("Catalog, episode guide and public fixture exclusion passed.");
assert.equal(database("SELECT 1;"), "1");
assert.equal(await viewer("load"), null);
let created = false;
try {
  await viewer("register", { username, password });
  created = true;
  const user = await viewer("load");
  assert.equal(user.username, username);
  assert.equal(user.profiles.length, 3);
  const state = { progress: { 5: 6.25 }, saved: [2, 5], captions: true };
  const write = {username, slot: 0, revision: 0, state};
  await viewer("save", {...write,username:[username]},400);
  await viewer("save", {...write,username:undefined},400);
  assert.equal((await viewer("save", write)).revision, 1);
  await viewer("save", {...write, state: {}}, 409);
  const prior = cookie;
  await viewer("logout");
  cookie = prior;
  assert.equal(await viewer("load"), null);
  cookie = "";
  await viewer("login", {username, password});
  const { profiles } = await viewer("load");
  assert.deepEqual(profiles[0].state, state);
  assert.deepEqual(profiles[1].state, {});
  assert.deepEqual(profiles[2].state, {});
  await viewer("logout");
  console.log("Sign-in, sign-out, progress, profile isolation and stale-write protection passed.");
} finally {
  // Only remove the randomly named account created by this run.
  if (created) {
    assert.equal(database("DELETE FROM viewers WHERE username='" + username + "' RETURNING username;"), username);
    console.log("Temporary test account removed.");
  }
}
