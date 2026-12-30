import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {randomBytes} from "node:crypto";

// Never attach to a persistent project or load a public destination.
const project="aniwhere-rehearsal-"+randomBytes(8).toString("hex");
const origin="https://localhost:3643";
const env={...process.env,COMPOSE_PROJECT_NAME:project,DB_PASSWORD:randomBytes(32).toString("hex"),
  PUBLIC_ORIGIN:origin,EDGE_PORT:"3643",RESTIC_REPOSITORY:"",RESTIC_PASSWORD:"",
  BACKUP_ACCESS_KEY_ID:"",BACKUP_SECRET_ACCESS_KEY:"",PUBLISH_INPUT:"./infra"};
const compose=(...args)=>execFileSync("docker",["compose","-p",project,"-f","compose.yaml","-f","infra/edge.yaml",...args],
  {env,encoding:"utf8",timeout:600000,maxBuffer:8*1024*1024,stdio:["ignore","pipe","pipe"]}).trim();
const run=(service,...args)=>compose("exec","-T",service,...args);
const config=JSON.parse(compose("config","--format","json"));
for (const name of ["web","media","api","migrate","edge"])
  assert.equal(config.services[name].environment.PUBLIC_ORIGIN,origin);
for (const name of ["web","media","api","db"]) assert.ok(!config.services[name].ports?.length);
assert.deepEqual(config.services.edge.ports.map(p=>p.host_ip),["127.0.0.1"]);
try {
  compose("build","api","web","migrate");
  compose("up","-d","--wait","--no-build","edge");
  const inventory=()=>run("db","psql","-U","aniwhere","-Atqc",
    "SELECT (SELECT count(*) FROM titles),(SELECT count(*) FROM episodes),(SELECT count(*) FROM episode_media)");
  assert.equal(inventory(),"0|0|0");
  for (const service of ["api","web"]) run(service,"test","!","-e","/app/catalog.json");
  run("web","test","!","-e","/app/out");
  assert.deepEqual(run("web","ls","public").split("\n").sort(),["site.css","site.js","streaming.js","viewer.js"]);
  run("media","test","!","-e","/app/infra/fixtures");
  compose("run","--rm","--no-deps","-T","migrate","--rotate");
  compose("up","--no-deps","-d","--wait","--force-recreate","api");
  assert.equal(inventory(),"0|0|0");
  assert.equal(run("web","node","-e","fetch('http://127.0.0.1:3000/api/catalog').then(r=>r.json()).then(v=>console.log(JSON.stringify(v)))"),"[]");
  compose("stop","api");
  assert.equal(run("web","node","-e","fetch('http://127.0.0.1:3000/api/catalog').then(async r=>console.log(r.status,r.headers.get('cache-control'),(await r.text()).length))"),"503 no-store 0");
  console.log("Catalog failed closed during an API outage");
  console.log("Fresh HTTPS loopback stack, origin agreement, private ports, demo exclusion and rotation passed");
} finally {
  compose("down","--volumes","--timeout","5");
}
