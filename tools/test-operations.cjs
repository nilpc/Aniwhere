const {execFileSync}=require("node:child_process");
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const {web,database,temporary,cleanup}=require("./test-accounts.cjs");
assert.equal(process.env.COMPOSE_PROJECT_NAME,"aniwhere-phase5");
assert.equal(web,"http://127.0.0.1:3505");
function run(...args) {
  return execFileSync("docker",["compose",...args],{encoding:"utf8",timeout:120000}).trim();
}
function appKeyId() {
  return run("exec","-T","api","node","-e",
    "console.log(require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync(process.env.PG_PASSWORD_FILE)).digest('hex'))");
}
async function main() {
  assert.equal(database(`SELECT count(*) FROM pg_roles WHERE rolname IN
    ('aniwhere_app','aniwhere_publish','aniwhere_backup') AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole`),"3");
  assert.equal(database(`SELECT has_table_privilege('aniwhere_app','episode_media','UPDATE')
    OR has_table_privilege('aniwhere_publish','viewers','SELECT')
    OR has_table_privilege('aniwhere_backup','viewer_sessions','DELETE')
    OR has_schema_privilege('aniwhere_app','public','CREATE')`),"f");
  assert.equal(database("SELECT count(*) FROM available_titles"),"0");
  assert.equal(database("BEGIN; UPDATE titles SET rights_until=now()+interval '1 hour' WHERE id=5; SELECT count(*) FROM available_titles WHERE id=5; ROLLBACK;"),"1");
  assert.equal(database("SELECT count(*) FROM available_media WHERE assets IS NULL"),"0");
  const old=appKeyId();
  run("run","--no-deps","--rm","-T","migrate","--rotate");
  run("up","--no-deps","--force-recreate","-d","--wait","api");
  assert.notEqual(appKeyId(),old);
  console.log("Database grants, licensing default, fixture exclusion and credential rotation passed");
  const account=temporary();
  const bucket="login:"+createHash("sha256").update(account.username).digest("hex");
  const post=(data,origin=web)=>fetch(web+"/api/viewer",{method:"POST",headers:{origin,"Content-Type":"application/json"},body:JSON.stringify(data)});
  try {
    assert.equal((await post({action:"load"},"https://example.org")).status,403);
    assert.equal((await post({action:"load",padding:"x".repeat(17000)})).status,413);
    database("INSERT INTO auth_limits VALUES('"+bucket+"',8,now()+interval '1 minute')");
    assert.equal((await post({action:"login",...account})).status,429);
    database("UPDATE auth_limits SET resets_at=now()-interval '1 minute' WHERE bucket='"+bucket+"'");
    assert.equal((await post({action:"login",...account})).status,401);
    const response=await fetch(web+"/api/catalog");
    assert.equal(response.status,200);
    assert.equal(response.headers.get("x-content-type-options"),"nosniff");
    assert.equal(response.headers.get("x-frame-options"),"DENY");
    assert.equal((await fetch(web+"/metrics")).status,404);
    const stats=JSON.parse(run("exec","-T","api","node","-e","fetch('http://127.0.0.1:3001/metrics').then(r=>r.text()).then(console.log)"));
    assert.ok(stats.totals.viewer_limited>=1 && stats.totals.viewer_denied>=1);
    console.log("Request bounds, origin, quota, expiry, response headers and private counters passed");
  } finally {
    database("DELETE FROM auth_limits WHERE bucket='"+bucket+"'");
    cleanup();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
