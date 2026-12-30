import {assess} from "./alerts.mjs";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const cwd=fileURLToPath(new URL("../",import.meta.url));
function compose(...args) {
  return execFileSync("docker",["compose",...args],{cwd,encoding:"utf8",timeout:15000,stdio:["ignore","pipe","pipe"]}).trim();
}
try {
  const healthy=compose("ps","--format","{{.Service}} {{.Health}}").split(/\r?\n/);
  const metrics=JSON.parse(compose("exec","-T","api","node","-e",
    "fetch('http://127.0.0.1:3001/metrics').then(r=>r.text()).then(console.log)"));
  const mediaFree=Number(compose("exec","-T","media","node","-e",
    "const f=require('node:fs').statfsSync('/home/node');console.log(Math.floor(100*f.bavail/f.blocks))"));
  const databaseFree=100-Number(compose("exec","-T","db","sh","-c",
    "df -P /var/lib/postgresql/data | tail -1").split(/\s+/)[4].replace("%",""));
  const alerts=assess(healthy,metrics,mediaFree,databaseFree);
  console.log(JSON.stringify({at:new Date(),...metrics,mediaFreePercent:mediaFree,databaseFreePercent:databaseFree,alerts}));
  if (alerts.length) process.exitCode=1;
} catch {
  console.error("Could not inspect all private service health signals");
  process.exitCode=1;
}
