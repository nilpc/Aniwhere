const {chromium}=require("playwright-core");
const {register,cleanup,web}=require("./test-accounts.cjs");
const assert=require("node:assert/strict");

async function measure(browser,index) {
  const mobile=index%2===1;
  const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,
    viewport:mobile?{width:390,height:844}:{width:1366,height:768}});
  try {
    await register(page);
    const cdp=await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled",{cacheDisabled:true});
    await cdp.send("Network.emulateNetworkConditions",{
      offline:false,latency:40,downloadThroughput:1250000,uploadThroughput:250000});
    await page.addInitScript(()=>{
      let started=0,stalled=0,count=0,waiting=0;
      document.addEventListener("waiting",event=>{
        if (event.target instanceof HTMLVideoElement && started && !waiting) {
          waiting=performance.now();
          count++;
        }
      },true);
      document.addEventListener("playing",event=>{
        if (!(event.target instanceof HTMLVideoElement)) return;
        if (!started) started=performance.now();
        if (waiting) stalled+=performance.now()-waiting;
        waiting=0;
      },true);
      window.stats=()=>({startup:Math.round(started),count,
        stalled:Math.round(stalled+(waiting?performance.now()-waiting:0))});
    });
    await page.goto(web+"/watch/neon-ronin-s1e1",{waitUntil:"commit"});
    await page.waitForFunction(()=>window.stats?.().startup>0,null,{timeout:10000});
    await page.waitForFunction(()=>document.querySelector("video")?.ended,null,{timeout:30000});
    return await page.evaluate(()=>window.stats());
  } finally { await page.close(); }
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"msedge"});
  const results=[];
  try {
    for(let i=0;i<6;i++) {
      try { results.push(await measure(browser,i)); }
      catch (error) { console.error("Incomplete trial",i+1,error.name); }
    }
    const times=results.map(r=>r.startup).sort((a,b)=>a-b);
    const stalled=results.reduce((ms,r)=>ms+r.stalled,0);
    console.log(JSON.stringify({browser:browser.version(),results,failed:6-results.length,
      median:(times[2]+times[3])/2,max:times.at(-1),stalled}));
    assert.equal(results.length,6);
    assert.ok(times.at(-1)<=4000,"Cold start exceeded four seconds");
    assert.ok(stalled<=900,"Rebuffering exceeded 1% of playback");
  } finally {await browser.close();cleanup();}
})().catch(error=>{console.error(error);process.exitCode=1;});
