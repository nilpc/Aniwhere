const assert=require("node:assert/strict");
const {chromium}=require("playwright-core");
const {spawnSync}=require("node:child_process");
const {web,register,database,cleanup,viewer,open}=require("./test-accounts.cjs");
const {mkdtempSync,copyFileSync,writeFileSync,unlinkSync,rmdirSync}=require("node:fs");
const {tmpdir}=require("node:os");
const {join}=require("node:path");
const job=require("../infra/sample.json");
assert.equal(process.env.COMPOSE_PROJECT_NAME,"aniwhere-phase5");
assert.equal(web,"http://127.0.0.1:3505");
const root=mkdtempSync(join(tmpdir(),"aniwhere-publish-"));
const episode=web+"/watch/"+job.key;
function operate(command,name,fail=false) {
  const result=spawnSync("docker",["compose","run","--rm","--no-deps","-T","publisher",command,name],
    {env:{...process.env,PUBLISH_INPUT:root},encoding:"utf8",timeout:120000});
  if (fail) assert.match(result.stderr,/Publication failed/);
  else assert.equal(result.status,0,result.stderr);
}
async function catalog(page) {
  return (await (await page.request.get(web+"/api/catalog")).json()).find(t=>t.id===5);
}
// A quiet, synthetic PCM tone exercises a real external audio track without licensed material.
function tone() {
  const samples=48000*15;
  const wav=Buffer.alloc(44+samples*2);
  wav.write("RIFF"); wav.writeUInt32LE(wav.length-8,4); wav.write("WAVEfmt ",8);
  wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(48000,24); wav.writeUInt32LE(96000,28);
  wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34);
  wav.write("data",36); wav.writeUInt32LE(samples*2,40);
  for(let i=0;i<samples;i++) wav.writeInt16LE(Math.round(300*Math.sin(i*2*Math.PI*220/48000)),44+i*2);
  return wav;
}
async function abr(page) {
  await page.addInitScript(()=>{
    const original=HTMLMediaElement.prototype.canPlayType;
    HTMLMediaElement.prototype.canPlayType=function(type){
      return /mpegurl/i.test(type)?"":original.call(this,type);
    };
  });
  const cdp=await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  const limit=kbps=>cdp.send("Network.emulateNetworkConditions",{
    offline:false,latency:25,downloadThroughput:kbps*125,uploadThroughput:1000000});
  await limit(20000);
  const levels=[];
  let throttled=false;
  await page.route("**/*.ts",async route=>{
    const height=Number(/-(180|540)-\d+.ts/.exec(route.request().url())[1]);
    levels.push(height);
    if (height===540 && levels.filter(h=>h===540).length===2 && !throttled) {
      throttled=true;
      await limit(520);
    }
    await route.continue();
  });
  await page.addInitScript(()=>{
    window.heights=[];
    document.addEventListener("resize",event=>{
      if (event.target instanceof HTMLVideoElement) window.heights.push(event.target.videoHeight);
    },true);
  });
  await page.goto(episode);
  await page.waitForFunction(()=>document.querySelector("video")?.currentTime>10,null,{timeout:45000});
  console.log("Segment heights, 20 Mbps then 520 kbps",levels.join(","));
  assert.ok(throttled && levels.slice(levels.indexOf(540)+1).includes(180));
  const decoded=await page.evaluate(()=>window.heights);
  console.log("Decoded video heights",decoded.join(","));
  assert.ok(decoded.includes(540) && decoded.lastIndexOf(180)>decoded.indexOf(540));
  await limit(20000);
  await page.unroute("**/*.ts");
  await page.setViewportSize({width:320,height:568});
  const video=await page.locator("video").elementHandle();
  const before=await video.evaluate(el=>el.currentTime);
  await page.keyboard.press("m");
  await page.waitForSelector('[aria-label="Mute"]');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.click('[aria-label="Playback settings"]');
  await page.getByLabel("Volume",{exact:true}).fill("0.4");
  assert.equal(await page.locator("video").evaluate(el=>el.volume),0.4);
  const quality=page.getByRole("combobox",{name:"Quality",exact:true});
  await quality.selectOption({label:"180p"});
  assert.equal(await quality.inputValue(),"0");
  await quality.selectOption({label:"Auto"});
  await page.keyboard.press("Escape");
  assert.ok(await video.evaluate((el,t)=>el===document.querySelector("video") && el.currentTime>=t-.2,before));
  console.log("External WAV, mute, volume and adaptive quality menu passed");
  await page.setViewportSize({width:1280,height:720});
  await page.goto(web);
}
async function access(page,other) {
  const grant=await open(page,0,3);
  assert.deepEqual([grant.introStart,grant.introEnd,grant.creditsStart],[0,3,12]);
  const files=[grant.manifest,grant.captions,grant.preview,grant.thumbnails];
  const variants=async url=>(await (await page.request.get(url)).text()).split("\n")
    .filter(x=>x&&!x.startsWith("#")).map(x=>new URL(x,url).href);
  const playlists=await variants(grant.manifest);
  assert.equal(playlists.length,2);
  for (const playlist of playlists) files.push(playlist,...await variants(playlist));
  const wrong=await open(page);
  for (const url of files) {
    const ok=await page.request.get(url);
    assert.equal(ok.status(),200);
    assert.match(ok.headers()["cache-control"],/no-store/);
    assert.equal((await other.request.get(url)).status(),401);
    assert.equal((await page.request.get(url.replace(grant.playbackId,wrong.playbackId))).status(),401);
  }
  const expire=()=>database("UPDATE playback_sessions SET expires_at=now()-interval '1 second' WHERE episode_key='neon-ronin-s1e3'");
  expire();
  for (const url of files) assert.equal((await page.request.get(url)).status(),401);
  console.log(files.length,"objects checked for expiry, owner, cache and episode scope");
  const renewed=await open(page,0,3);
  assert.notEqual(renewed.playbackId,grant.playbackId);
  assert.equal((await page.request.get(renewed.manifest)).status(),200);
  await page.goto(episode);
  await page.waitForFunction(()=>document.querySelector("video")?.currentTime>0.3);
  expire();
  await page.getByRole("button",{name:"Retry"}).click({timeout:12000});
  await page.waitForFunction(()=>document.querySelector("video")?.currentTime>0.3 && !document.querySelector("video").paused);
  await page.goto(web);
  const current=await open(page,0,3);
  operate("hide-title","5");
  assert.equal(await catalog(page),undefined);
  assert.ok(!(await (await page.request.get(web+"/catalog.json")).json()).some(t=>t.id===5));
  await open(page,0,3,404);
  assert.equal((await page.request.get(current.manifest)).status(),401);
  assert.equal((await viewer(page,{action:"load"})).profiles[0].history.length,0);
  operate("show-title","5");
  assert.equal((await page.request.get(current.manifest)).status(),401);
  const restored=await open(page,0,3);
  operate("withdraw",job.key);
  assert.equal((await catalog(page)).samples.length,2);
  await open(page,0,3,404);
  assert.equal((await page.request.get(restored.preview)).status(),401);
  console.log("Retry renewal, title removal, episode withdrawal and revocation passed");
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"msedge"});
  try {
    const page=await browser.newPage(), other=await browser.newPage();
    await register(page);
    await register(other);
    const existing=await catalog(page);
    if (!existing) operate("show-title","5");
    if ((await catalog(page)).samples.some(s=>s.key===job.key)) operate("withdraw",job.key);
    copyFileSync("infra/"+job.source,join(root,"test.mp4"));
    copyFileSync("infra/"+job.captions,join(root,"test.vtt"));
    const spec={...job,source:"test.mp4",captions:"test.vtt",audio:"source"};
    const publish=fail=>{
      writeFileSync(join(root,"job.json"),JSON.stringify(spec));
      operate("publish","job.json",fail);
    };
    const before=Number(database("SELECT attempts FROM publication_jobs WHERE episode_key='neon-ronin-s1e3'"));
    publish(true);
    await open(page,0,3,404);
    assert.equal(database("SELECT status FROM publication_jobs WHERE episode_key='neon-ronin-s1e3'"),"failed");
    spec.audio="test.wav";
    writeFileSync(join(root,spec.audio),tone());
    publish(false);
    assert.equal(database("SELECT attempts FROM publication_jobs WHERE episode_key='neon-ronin-s1e3'"),String(before+2));
    assert.equal(database("SELECT count(*) FROM episode_media WHERE title_id=5 AND season=1 AND number=3"),"1");
    assert.equal((await catalog(page)).samples.length,3);
    console.log("Failed audio job stayed unpublished, retry produced one episode");
    await abr(page);
    await access(page,other);
  } finally {
    await browser.close();
    cleanup();
    for (const file of ["test.mp4","test.vtt","test.wav","job.json"]) {
      try { unlinkSync(join(root,file)); } catch (e) { if (e.code!=="ENOENT") throw e; }
    }
    rmdirSync(root);
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
