const {execFileSync,spawnSync}=require("node:child_process");
const {randomBytes}=require("node:crypto");
const {readFileSync}=require("node:fs");
const assert=require("node:assert/strict");
const {database,web}=require("./test-accounts.cjs");

assert.equal(process.env.COMPOSE_PROJECT_NAME,"aniwhere-phase5");
assert.equal(web,"http://127.0.0.1:3505");
const docker=(args,options={})=>execFileSync("docker",args,{timeout:120000,...options});
const exec=["compose","exec","-T","db"];
const scratch="restore_"+randomBytes(6).toString("hex");
const psql=[...exec,"psql","-XAtq","-U","aniwhere","-d",scratch,"-v","ON_ERROR_STOP=1"];
const read=input=>docker(psql,{input,encoding:"utf8"}).trim();

function testErasure() {
  const script=readFileSync("infra/erase-viewer.sql","utf8");
  const name="test_"+randomBytes(9).toString("hex");
  const digest=randomBytes(32).toString("hex");
  const insert="INSERT INTO viewers(username,password_hash) VALUES ('"+name+"','disabled') RETURNING erasure_id";
  const id=read(insert);
  assert.match(id,/^[0-9a-f-]{36}$/);
  const erase=()=>read("\\set erasure_id "+id+"\n"+script);
  const user="SELECT id FROM viewers WHERE username='"+name+"'";
  const bucket=" 'login:'||encode(sha256(convert_to('"+name+"','UTF8')),'hex')";
  read(`INSERT INTO profiles(viewer_id,slot) SELECT id,0 FROM (${user}) v;
    INSERT INTO episode_progress(viewer_id,slot,episode_key) SELECT id,0,'neon-ronin-s1e1' FROM (${user}) v;
    INSERT INTO viewer_sessions(digest,viewer_id) SELECT '${digest}',id FROM (${user}) v;
    INSERT INTO playback_sessions(session_digest,slot,episode_key) VALUES ('${digest}',0,'neon-ronin-s1e1');
    INSERT INTO auth_limits VALUES (${bucket},1,now()+interval '1 minute');`);
  const viewer=read(user);
  assert.match(viewer,/^\d+$/);
  const counts=()=>read(`SELECT (SELECT count(*) FROM viewers WHERE id=${viewer}),
    (SELECT count(*) FROM profiles WHERE viewer_id=${viewer}),
    (SELECT count(*) FROM episode_progress WHERE viewer_id=${viewer}),
    (SELECT count(*) FROM viewer_sessions WHERE viewer_id=${viewer}),
    (SELECT count(*) FROM playback_sessions WHERE session_digest='${digest}'),
    (SELECT count(*) FROM auth_limits WHERE bucket=${bucket})`);
  const before=docker([...exec,"pg_dump","-Fc","-U","aniwhere",scratch],{maxBuffer:32*1024*1024});
  for (let pass=0;pass<2;pass++) {
    if (pass) docker([...exec,"pg_restore","--clean","-e","-1","-U","aniwhere","-d",scratch],{input:before});
    assert.equal(counts(),"1|1|1|1|1|1");
    assert.equal(erase(),"1");
    assert.equal(counts(),"0|0|0|0|0|0");
  }
  const replacement=read(insert);
  assert.equal(erase(),"0");
  assert.equal(read("SELECT erasure_id FROM viewers WHERE username='"+name+"'"),replacement);
  console.log("Viewer deletion, pre-deletion restore, replay and username reuse passed");
}

function restore() {
  const expected=database("SELECT count(*) FROM episode_media");
  const dump=docker([...exec,"pg_dump","-Fc","-U","aniwhere","aniwhere"],{maxBuffer:32*1024*1024});
  docker([...exec,"createdb","-U","aniwhere",scratch]);
  try {
    docker([...exec,"pg_restore","-e","-1","-U","aniwhere","-d",scratch],{input:dump});
    assert.equal(read("SELECT count(*) FROM episode_media"),expected);
    assert.equal(read("SELECT count(*) FROM titles WHERE published"),"12");
    assert.equal(read("SELECT count(*) FROM episode_media WHERE published"),"2");
    const migration=readFileSync("apps/api/006.sql","utf8");
    const broken=spawnSync("docker",psql,{input:"BEGIN; CREATE TABLE migration_probe(i int);"+migration+" SELECT 1/0; COMMIT;",encoding:"utf8"});
    assert.match(broken.stderr,/division by zero/);
    assert.equal(read("SELECT to_regclass('migration_probe') IS NULL"),"t");
    read("BEGIN;"+migration+"COMMIT;");
    assert.equal(read("SELECT count(*) FROM episode_media"),expected);
    testErasure();
    console.log("Backup restored in an isolated database, failed migration rolled back and retry passed");
  } finally { docker([...exec,"dropdb","-U","aniwhere",scratch]); }
}

async function check() {
  const response=await fetch(web+"/api/catalog",{signal:AbortSignal.timeout(8000)});
  assert.equal(response.status,200);
  assert.equal((await response.json()).find(t=>t.id===5).samples.length,2);
  assert.equal((await fetch(web+"/title/5")).status,200);
}
async function rollback() {
  const {PREVIOUS_API,PREVIOUS_WEB}=process.env;
  assert.ok(PREVIOUS_API && PREVIOUS_WEB,"Set previous local images for rollback");
  const image=name=>docker(["image","inspect",name,"--format","{{.Id}}"],{encoding:"utf8"}).trim();
  const current=service=>docker(["inspect","aniwhere-phase5-"+service+"-1","--format","{{.Image}}"],{encoding:"utf8"}).trim();
  const prior=[image(PREVIOUS_API),image(PREVIOUS_WEB)];
  const active=[current("api"),current("web")];
  assert.notDeepEqual(prior,active,"Rollback requires a different release");
  const args=["up","-d","--wait","--no-build","--force-recreate","--no-deps","api","web"];
  try {
    docker(["compose","-f","compose.yaml","-f","infra/rollback.yaml",...args],{stdio:"pipe"});
    assert.deepEqual([current("api"),current("web")],prior);
    await check();
  } finally {
    docker(["compose",...args],{stdio:"pipe"});
    assert.deepEqual([current("api"),current("web")],active);
    await check();
  }
  console.log("Local image IDs",JSON.stringify({prior,active}));
  console.log("Prior API and web images and restored candidate passed catalog and title smoke checks");
}
restore();
if (process.argv.includes("--rollback")) rollback().catch(e=>{console.error(e);process.exitCode=1;});
