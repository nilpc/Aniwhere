const assert = require("node:assert/strict");
const {execFileSync} = require("node:child_process");
const {chromium} = require("playwright-core");
const {web,temporary,register,viewer,open,database,cleanup} = require("./test-accounts.cjs");
const watch = web+"/watch/neon-ronin-s1e1";
const sleep = ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function safeguards(browser) {
  const a = await browser.newPage(), b = await browser.newPage();
  for (const name of ["neon-ronin","blade-in-rain"]) {
    for (const ext of ["mp4","m3u8","vtt","jpg"]) {
      assert.equal((await a.request.get(web+"/media/"+name+"."+ext)).status(),404);
    }
  }
  await open(a,0,1,401);
  const account=await register(a);
  await register(b);
  await open(a,3,1,400);
  const one=await open(a), another=await open(a);
  const write=(data,position,revision=data.revision)=>({
    action:"checkpoint",playbackId:data.playbackId,position,revision,completed:false,
  });
  for (const url of [one.manifest,one.captions,one.thumbnails,one.manifest.replace(".m3u8",".mp4")]) {
    assert.equal((await b.request.get(url)).status(),401);
    assert.equal((await fetch(url)).status,401);
  }
  assert.equal((await a.request.get(one.manifest.replace("neon-ronin","blade-in-rain"))).status(),401);
  await viewer(b,write(one,9),401);
  assert.equal((await open(b)).position,0);
  const concurrent = await Promise.all([one,another].map((session,i)=>
    a.request.post(web+"/api/viewer",{headers:{origin:web},data:write(session,4+i)})));
  assert.deepEqual(concurrent.map(r=>r.status()).sort(),[200,409]);
  const fresh=await open(a);
  assert.equal(fresh.revision,1);
  await viewer(a,{...write(fresh,9),completed:"false"},400);
  await viewer(a,{...write(fresh,9),position:null},400);
  // A checkpoint is bound to the original profile and episode, even with conflicting extra fields.
  await viewer(a,{...write(fresh,9),slot:1,episode:"neon-ronin-s1e2"});
  assert.equal((await open(a,1,2)).position,0);
  await viewer(a,write(one,1),409);
  assert.equal((await open(a)).position,9);
  assert.equal((await open(a,1)).position,0);
  const other=await open(a,1);
  await viewer(a,write(other,500));
  assert.equal((await open(a,1)).position,15);
  await viewer(a,write(other,-1,1));
  assert.equal((await open(a,1)).position,0);
  await viewer(a,{action:"preferences",playbackId:one.playbackId,revision:0,language:"en",autoplay:true});
  await viewer(a,{action:"preferences",playbackId:another.playbackId,revision:0,language:"off",autoplay:false},409);
  assert.equal((await open(a)).language,"en");
  assert.equal((await open(a,1)).language,"off");
  const owned = "SELECT s.digest FROM viewer_sessions s JOIN viewers v ON v.id=s.viewer_id WHERE v.username='"+account.username+"'";
  database("UPDATE playback_sessions SET expires_at=now()-interval '1 minute' WHERE session_digest IN ("+owned+");");
  await viewer(a,write(fresh,1,2),401);
  assert.equal((await a.request.get(one.manifest)).status(),401);
  const valid=await open(a);
  database("UPDATE viewer_sessions SET expires_at=now()-interval '1 minute' WHERE digest IN ("+owned+");");
  await open(a,0,1,401);
  await viewer(a,write(valid,8),401);
  assert.equal((await a.request.get(valid.manifest)).status(),401);
  assert.equal(await viewer(a,{action:"load"}),null);
  await a.close();await b.close();
  console.log("Concurrent first writes, stale writes, bounds, isolation, playback expiry and login expiry passed");
}

async function accountForm(page,action,account) {
  await page.locator('.accountForm input[name=username]').fill(account.username);
  await page.locator('.accountForm input[name=password]').fill(account.password);
  await Promise.all([page.waitForEvent("load"),page.click('.accountForm button[value='+action+']')]);
}
async function history(page,slot=0) {
  return (await viewer(page,{action:"load"})).profiles[slot].history;
}
async function untilSaved(page,test) {
  const deadline=Date.now()+3000;
  do {
    const row=(await history(page))[0];
    if(test(row)) return row;
    await sleep(80);
  } while(Date.now()<deadline);
  throw Error("No matching checkpoint within three seconds");
}
async function journey(browser) {
  const account=temporary();
  const a=await browser.newPage();
  const b=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  for(const p of [a,b]) {
    p.setDefaultTimeout(10000);
    p.on("pageerror",err=>errors.push(err.message));
    p.on("response",r=>{if(r.url()===web+"/api/viewer" && !r.ok()) errors.push("viewer status "+r.status());});
  }
  await a.goto(watch);
  await a.getByRole("link",{name:"Sign in"}).click();
  await accountForm(a,"register",account);
  await a.waitForURL(watch);
  await a.waitForFunction(()=>document.querySelector("video")?.currentTime>.2);
  await a.keyboard.press("k");
  await a.waitForFunction(()=>document.querySelector("video").paused);
  await a.keyboard.press("c");
  await a.click('[aria-label="Playback settings"]');
  await a.getByLabel("Autoplay next episode").check();
  await a.keyboard.press("Escape");
  await b.goto(web);
  await b.click("header .profile");
  await accountForm(b,"login",account);
  await b.waitForSelector(".hero");
  await a.keyboard.press("ArrowRight");
  await a.waitForFunction(()=>document.querySelector("video").currentTime>=5 && !document.querySelector("video").seeking);
  await a.keyboard.press("k");
  await a.waitForFunction(()=>!document.querySelector("video").paused);
  await sleep(500);
  await a.keyboard.press("k");
  const paused=await a.locator("video").evaluate(v=>v.currentTime);
  const start=Date.now();
  const saved=await untilSaved(b,row=>row && Math.abs(row.position-paused)<.2);
  console.log("Cross-device checkpoint visible after",Date.now()-start,"ms at",saved.position);
  await b.goto(watch,{waitUntil:"domcontentloaded"});
  await b.waitForFunction(t=>{
    const video=document.querySelector("video");
    return video && video.videoWidth>0 && !video.paused && video.currentTime>=t-.2;
  },paused);
  const elapsed = Date.now()-start;
  assert.ok(elapsed < 3000,"Resume took "+elapsed+" ms");
  console.log("Playback resumed in the second browser after",elapsed,"ms");
  await b.keyboard.press("k");
  await b.waitForFunction(()=>document.querySelector("video").paused);
  await b.goto(web);
  await b.waitForSelector(".episodeShelf");
  assert.ok(await b.locator(".episodeShelf").innerText().then(text=>text.includes("Ghosts of Tokyo")));
  await b.tap("header .profile");
  await b.tap('[data-act="switch:1"]');
  assert.equal(await b.locator(".episodeShelf").count(),0);
  assert.deepEqual(await history(b,1),[]);
  await b.tap("header .profile");
  await b.tap('[data-act="switch:0"]');
  await b.tap('.episodeShelf a:first-child');
  await b.waitForFunction(t=>document.querySelector("video")?.currentTime>=t-.2,paused);
  await b.keyboard.press("k");
  await b.waitForSelector("[data-caption]");
  assert.ok(Math.abs(await b.locator("video").evaluate(v=>v.currentTime)-paused)<1);
  await b.tap('[aria-label="Playback settings"]');
  assert.equal(await b.getByLabel("Autoplay next episode").isChecked(),true);
  await b.getByLabel("Autoplay next episode").uncheck();
  await b.tap('[aria-label="Close settings"]');
  await b.getByText("Start Over",{exact:true}).tap();
  await b.waitForFunction(()=>{const v=document.querySelector("video");return v.currentTime<1 && !v.paused;});
  await untilSaved(b,row=>!row);
  await b.tap('[aria-label="Forward ten seconds"]');
  await b.waitForFunction(()=>document.querySelector("video").ended);
  await untilSaved(b,row=>row?.completed && row.position===15);
  if (process.argv.includes("--restart")) {
    const compose = (...args) => execFileSync("docker",["compose",...args],
      {cwd:__dirname+"/..",timeout:150000,stdio:"inherit"});
    compose("stop","web","api","media","db");
    compose("up","-d","--wait");
    const restored=await open(b);
    assert.ok(restored.completed && restored.position===15);
    assert.equal(restored.language,"en");
    assert.equal(restored.autoplay,false);
    assert.deepEqual(await history(b,1),[]);
    console.log("Persisted completion, preferences and isolation survived service restart");
  }
  await b.goto(web);
  await b.waitForSelector(".hero");
  assert.equal(await b.locator(".episodeShelf").count(),0);
  const valid=await open(b);
  await b.tap("header .profile");
  await Promise.all([b.waitForEvent("load"),b.tap('[value="logout"]')]);
  await open(b,0,1,401);
  assert.equal((await b.request.get(valid.manifest)).status(),401);
  assert.deepEqual(errors,[]);
  console.log("UI signup/login, two devices, switch profiles, resume, subtitles, autoplay, start over, completion and sign-out passed");
  await a.close();await b.close();
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"msedge"});
  try {
    await safeguards(browser);
    await journey(browser);
  } finally { await browser.close(); cleanup(); }
})();
