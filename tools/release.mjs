import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {randomBytes} from "node:crypto";
const cwd=fileURLToPath(new URL("../",import.meta.url));
const env={...process.env,PUBLIC_ORIGIN:"",RESTIC_REPOSITORY:"",RESTIC_PASSWORD:"",
  BACKUP_ACCESS_KEY_ID:"",BACKUP_SECRET_ACCESS_KEY:"",PUBLISH_INPUT:"./infra",COMPOSE_PROJECT_NAME:"aniwhere-phase5",WEB_PORT:"3505",MEDIA_PORT:"3578"};
const run=(bin,...args)=>execFileSync(bin,args,{cwd,env,stdio:"inherit",timeout:900000});
const node=(...args)=>run(process.execPath,...args);
const compose=(...args)=>run("docker","compose",...args);
const test=(name,...args)=>node("tools/test-"+name,...args);
if (!process.env.npm_execpath) throw Error("Use npm run check");
function activeImages() {
  return ["api","web"].map(service=>{
    try {
      return execFileSync("docker",["inspect","aniwhere-phase5-"+service+"-1","--format","{{.Image}}"],
        {encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim();
    } catch {return null;}
  });
}
function retainPrevious(prior) {
  if (env.PREVIOUS_API || env.PREVIOUS_WEB) {
    if (!env.PREVIOUS_API || !env.PREVIOUS_WEB) throw Error("Provide both previous image references");
    return;
  }
  if (prior.every(Boolean)) {
    const suffix=randomBytes(5).toString("hex");
    for (const [i,service] of ["api","web"].entries()) {
      const ref="aniwhere-rollback-"+service+":"+suffix;
      run("docker","tag",prior[i],ref);
      env["PREVIOUS_"+service.toUpperCase()]=ref;
    }
    console.log("Previous staging pair",env.PREVIOUS_API,env.PREVIOUS_WEB);
  }
}
node(process.env.npm_execpath,"run","lint","--","--error-on-warnings");
for (const project of [".","apps/api","apps/web"])
  node(process.env.npm_execpath,"audit","--prefix",project,"--audit-level=high","--fetch-retries=1");
node("apps/web/node_modules/typescript/bin/tsc","-p","apps/web","--noEmit","--incremental","false");
node("tools/bundle.mjs");
node("tools/test.mjs");
for (const testName of ["media","markers","viewer","alerts"]) test(testName+".mjs");
compose("--profile","ops","config","--quiet");
const previous=activeImages();
retainPrevious(previous);
compose("--profile","ops","build");
const candidate=["api","web"].map(name=>execFileSync("docker",["image","inspect",
  env.COMPOSE_PROJECT_NAME+"-"+name,"--format","{{.Id}}"],{encoding:"utf8"}).trim());
if (!process.env.PREVIOUS_API && previous.every((id,i)=>id===candidate[i])) {
  delete env.PREVIOUS_API;
  delete env.PREVIOUS_WEB;
}
compose("up","-d","--wait","--force-recreate");
test("operations.cjs");
compose("run","--rm","--no-deps","-T","publisher","publish","sample.json");
test("edge.cjs");
test("phase5.cjs");
compose("run","--rm","--no-deps","-T","snapshot","drill");
compose("run","--rm","--no-deps","-T","publisher","inventory");
const rollback=env.PREVIOUS_API && env.PREVIOUS_WEB;
if (!rollback) console.warn("No distinct previous release. Set PREVIOUS_API and PREVIOUS_WEB for a rollback drill.");
test("recovery.cjs",...(rollback?["--rollback"]:[]));
test("stack.mjs");
for (const testName of ["phase1","phase2","phase3","phase4","frontend","responsive","performance"]) {
  test(testName+".cjs",...(testName==="phase3"?["--restart"]:[]));
}
node("tools/monitor.mjs");
console.log("Staging checks complete");
