const assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const https=require("node:https");
const {web,database,temporary,cleanup}=require("./test-accounts.cjs");
assert.equal(process.env.COMPOSE_PROJECT_NAME,"aniwhere-phase5");
assert.equal(web,"http://127.0.0.1:3505");
const origin="https://localhost:3543";
const edge=(...args)=>execFileSync("docker",["compose","-f","compose.yaml","-f","infra/edge.yaml",...args],{
  encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:120000,
  env:{...process.env,PUBLIC_ORIGIN:origin,EDGE_PORT:"3543"}});
let ca,cookie="";
function request(path,data,expected=200,headers={}) {
  return new Promise((resolve,reject)=>{
    const req=https.request(origin+path,{family:4,ca,method:data?"POST":"GET",timeout:10000,
      headers:{origin,cookie,"Content-Type":"application/json","X-Profile":"0",...headers}},res=>{
      const chunks=[];
      res.on("data",chunk=>chunks.push(chunk));
      res.on("end",()=>{
        if (res.statusCode!==expected) return reject(Error("Unexpected HTTPS status "+res.statusCode+" expected "+expected));
        const bytes=Buffer.concat(chunks);
        resolve({body:bytes.toString(),size:bytes.length,headers:res.headers});
      });
    });
    req.on("error",reject);
    req.on("timeout",()=>req.destroy(Error("TLS timeout")));
    req.end(data?JSON.stringify(data):undefined);
  });
}
async function run() {
  assert.equal(database("SELECT rights_until IS NULL FROM titles WHERE id=5"),"t");
  const args=["up","-d","--wait","--no-build","--no-deps","--force-recreate","media","api","web"];
  try {
    edge(...args,"edge");
    ca=edge("exec","-T","edge","cat","/data/caddy/pki/authorities/local/root.crt");
    for (const service of ["web","api","media","db"]) {
      const id=edge("ps","-q",service).trim();
      assert.equal(execFileSync("docker",["port",id],{encoding:"utf8"}).trim(),"");
    }
    for (const path of ["/hero.webp","/atlas.png","/scenes.webp","/season.png","/_next/image?url=/hero.webp&w=640&q=75"])
      await request(path,null,404);
    const catalog=async()=>{
      const result=await request("/api/catalog");
      assert.match(result.headers["cache-control"],/no-store/);
      return JSON.parse(result.body);
    };
    assert.equal((await catalog()).length,0);
    const account=temporary();
    const fakeIP="192.0.2.44";
    const auth=await request("/api/viewer",{action:"register",...account},200,{"X-Real-IP":fakeIP});
    const key=require("node:crypto").createHash("sha256").update(fakeIP).digest("hex");
    assert.equal(database("SELECT count(*) FROM auth_limits WHERE bucket='client:"+key+"'"),"0");
    const header=auth.headers["set-cookie"].find(h=>h.startsWith("aniwhere_login="));
    for (const flag of ["Secure","HttpOnly","SameSite=Strict"]) assert.ok(header.toLowerCase().includes(flag.toLowerCase()));
    cookie=header.split(";")[0];
    const play="/api/playback/neon-ronin-s1e3";
    await request(play,{},404);
    database("UPDATE titles SET rights_until=now()+interval '2 minutes' WHERE id=5");
    assert.equal((await catalog())[0].samples.length,1);
    const grant=JSON.parse((await request(play,{})).body);
    assert.equal(new URL(grant.manifest).origin,origin);
    const manifest=new URL(grant.manifest).pathname;
    const response=await request(manifest);
    assert.ok(response.body.startsWith("#EXTM3U"));
    assert.match(response.headers["cache-control"],/no-store/);
    const child=(body,base)=>{
      const name=body.split(/\r?\n/).find(line=>line && !line.startsWith("#"));
      assert.ok(name);
      const url=new URL(name,base);
      assert.equal(url.origin,origin);
      return url.pathname;
    };
    const variant=child(response.body,grant.manifest);
    const segment=child((await request(variant)).body,origin+variant);
    const range={Range:"bytes=0-187"};
    const partial=await request(segment,null,206,range);
    assert.equal(partial.size,188);
    assert.match(partial.headers["content-range"],/^bytes 0-187\/\d+$/);
    assert.match(partial.headers["cache-control"],/private, no-store/);
    await request(segment,null,416,{Range:"bytes=1000000000-"});
    const saved=cookie;
    cookie="";
    await request(manifest,null,401);
    await request(segment,null,401,range);
    const second=await request("/api/viewer",{action:"register",...temporary()});
    cookie=second.headers["set-cookie"].find(h=>h.startsWith("aniwhere_login=")).split(";")[0];
    await request(segment,null,401,range);
    cookie=saved;
    await request(segment,null,206,range);
    database("UPDATE titles SET rights_until=now()-interval '1 second' WHERE id=5");
    assert.equal((await catalog()).length,0);
    await request(manifest,null,401);
    await request(play,{},404);
    await request(segment,null,401,range);
    const logs=edge("logs","--no-color","--since","5m","edge","media","api","web");
    for (const value of [saved.split("=")[1],manifest,segment,account.username,account.password])
      assert.ok(!logs.includes(value),"Sensitive request data in service logs");
    console.log("Private ports, demo asset exclusions, forwarded address and log checks passed");
    console.log("HTTPS variant, segment ranges, invalid range, second viewer and revocation passed");
    console.log("Local TLS certificate, secure cookie, same-origin manifest, anonymous denial and rights expiry passed");
  } finally {
    database("UPDATE titles SET rights_until=NULL WHERE id=5");
    cleanup();
    edge("rm","--stop","--force","edge");
    execFileSync("docker",["compose",...args],{stdio:"pipe",timeout:120000,env:{...process.env,PUBLIC_ORIGIN:""}});
  }
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
