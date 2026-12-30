const {register,cleanup,open,viewer} = require("./test-accounts.cjs");
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const web = "http://127.0.0.1:" + (process.env.WEB_PORT || 3000);
const watch = web + "/watch/neon-ronin-s1e";
const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));

async function setup(browser,mobile,unsupported=false) {
  const page = await browser.newPage({
    viewport: mobile ? {width:390,height:844} : {width:1366,height:768},
    hasTouch:mobile, isMobile:mobile, reducedMotion:"no-preference",
  });
  page.setDefaultTimeout(12000);
  page.errorsSeen = [];
  page.on("pageerror",e=>page.errorsSeen.push(e.message));
  if (mobile || unsupported) await page.addInitScript(disable => {
    const native = HTMLMediaElement.prototype.canPlayType;
    HTMLMediaElement.prototype.canPlayType = function(type) {
      return /mpegurl/i.test(type) ? "" : native.call(this,type);
    };
    if (disable) {
      window.MediaSource = undefined;
      window.ManagedMediaSource = undefined;
      window.WebKitMediaSource = undefined;
    }
  },unsupported);
  await register(page);
  return page;
}

async function playing(page,min=0.05) {
  await page.waitForFunction(t => {
    const v = document.querySelector("video");
    return v && !v.paused && v.currentTime>t && v.videoWidth>0;
  },min);
}
async function journey(browser,mobile) {
  const page = await setup(browser,mobile);
  const act = selector => mobile ? page.tap(selector) : page.click(selector);
  const button = name => act('button[aria-label="'+name+'"]');
  const video = page.locator("video");
  const key = k => page.keyboard.press(k);
  const capture = async name => {
    if (process.env.CAPTURE_DIR) await page.screenshot({path:process.env.CAPTURE_DIR+"/"+name+(mobile?"-mobile":"-desktop")+".jpg"});
  };
  await page.addInitScript(enabled=>{
    Object.defineProperty(document,"pictureInPictureEnabled",{value:enabled});
    let active=null;
    Object.defineProperty(document,"pictureInPictureElement",{get:()=>active});
    HTMLVideoElement.prototype.requestPictureInPicture=async function(){
      if (this.dataset.blocked) throw new Error("Declined");
      active=this;
      this.dispatchEvent(new Event("enterpictureinpicture"));
    };
    document.exitPictureInPicture=async()=>{
      const player=active;
      active=null;
      player.dispatchEvent(new Event("leavepictureinpicture"));
    };
  },!mobile);
  const seen = new Set();
  page.on("response",res=>{ if(res.ok()) seen.add("/"+new URL(res.url()).pathname.split("/").pop()); });
  await page.goto(watch+1);
  await playing(page);
  const native = await video.evaluate(v=>!v.currentSrc.startsWith("blob:"));
  if(mobile) assert.equal(native,false);
  await act("text=Skip Intro");
  await playing(page,2.95);
  await button("Pause");
  await page.waitForSelector('button[aria-label="Play"]');
  assert.equal(await page.getByText("Skip Intro").count(),0);
  await button("Playback settings");
  const close=page.getByRole("button",{name:"Close settings"});
  await close.focus();
  await key("Shift+Tab");
  assert.ok(await page.evaluate(()=>document.activeElement.closest("section[role=dialog]")!==null));
  await key("Tab");
  assert.ok(await close.evaluate(el=>el===document.activeElement));
  const pip=page.getByRole("button",{name:"Picture-in-picture",exact:true});
  if (mobile) assert.equal(await pip.count(),0);
  else {
    await pip.click();
    await page.getByRole("button",{name:"Exit picture-in-picture"}).click();
    await video.evaluate(v=>v.dataset.blocked="1");
    await pip.click();
    await page.getByText("Picture-in-picture is unavailable right now.").waitFor();
    assert.equal(await video.evaluate(v=>v.paused),true);
  }
  await page.getByLabel("Speed").selectOption("1.5");
  await page.locator("select").last().selectOption("en");
  await page.getByLabel("Autoplay next episode").check();
  await capture("settings");
  await key("Escape");
  assert.equal(await page.evaluate(()=>document.activeElement.getAttribute("aria-label")),"Playback settings");
  await page.waitForSelector("[data-caption]");
  assert.equal(await video.evaluate(v=>v.playbackRate),1.5);
  await key("ArrowRight");
  await page.waitForFunction(()=>document.querySelector("video").currentTime>=7.9 &&
    !document.querySelector("video").seeking && Number(document.querySelector("input[type=range]").value)>=7.9);
  const slider = page.getByRole("slider",{name:"Seek"});
  await slider.focus();
  await key("ArrowRight");
  await page.waitForFunction(()=>document.querySelector("video").currentTime>=8.9 && !document.querySelector("video").seeking);
  await page.waitForSelector('[style*="neon-ronin.jpg"]');
  await capture("timeline");
  await slider.blur();
  await button("Back ten seconds");
  await page.getByText("Skip Intro").waitFor();
  await button("Forward ten seconds");
  await page.waitForFunction(()=>document.querySelector("video").currentTime>=9.9 && !document.querySelector("video").seeking);
  await button("Fullscreen");
  await page.waitForSelector('[aria-label="Exit fullscreen"]');
  await button("Exit fullscreen");
  await button("Play");
  await playing(page,11.9);
  await page.getByText("Cancel autoplay").waitFor();
  await act("text=Cancel autoplay");
  await sleep(6300);
  assert.equal(page.url(),watch+1);
  await page.waitForFunction(()=>document.querySelector("video").ended);
  await act('a[href="/watch/neon-ronin-s1e2"]');
  await page.waitForURL(watch+2);
  await playing(page);
  assert.ok(await video.evaluate(v=>v.currentTime<3 && v.playbackRate===1));
  await key("k");
  await page.waitForFunction(()=>document.querySelector("video").paused);
  await page.waitForSelector("[data-caption]");
  await key("ArrowRight");
  await page.waitForFunction(()=>document.querySelector("video").currentTime>5 && !document.querySelector("video").seeking);
  await capture("episode2");
  await button("Play");
  await playing(page,5);
  await button("Forward ten seconds");
  await page.getByText("Replay",{exact:true}).waitFor({timeout:18000});
  assert.equal(await page.getByText(/Next episode/).count(),0);
  await act("text=Replay");
  await playing(page);
  assert.ok(await video.evaluate(v=>v.currentTime<3));
  assert.equal(await page.evaluate(()=>document.body.scrollWidth),mobile?390:1366);
  for(const stem of ["neon-ronin","blade-in-rain"]) {
    for(const ext of ["mp4","m3u8","vtt"]) assert.ok(seen.has("/"+stem+"."+ext),stem+"."+ext);
  }
  assert.ok(seen.has("/neon-ronin.jpg"));
  assert.deepEqual(page.errorsSeen,[]);
  console.log(mobile?"Touch":"Desktop",native?"native":"hls.js","both episodes, skip, speed, CC, seek, thumbnails, fullscreen, cancel and replay passed");
  await page.close();
}

async function autoAdvance(browser) {
  const page = await setup(browser,true);
  const initial=await open(page);
  await viewer(page,{action:"preferences",playbackId:initial.playbackId,autoplay:true,language:"off",revision:0});
  await page.goto(watch+1);
  await playing(page);
  const first = await page.locator("video").elementHandle();
  await page.click('[aria-label="Forward ten seconds"]');
  await page.getByText("Cancel autoplay").waitFor();
  await page.waitForURL(watch+2);
  await playing(page);
  assert.ok(await first.evaluate(v=>!v.isConnected && v.paused && !v.hasAttribute("src")));
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(watch+1);
  await playing(page);
  await page.click('[aria-label="Forward ten seconds"]');
  await page.waitForFunction(()=>document.querySelector("video").ended);
  await page.getByRole("link",{name:/Next episode.*A Blade in the Rain/}).waitFor();
  assert.equal(await page.getByText("Cancel autoplay").count(),0);
  assert.deepEqual(page.errorsSeen,[]);
  console.log("Automatic transition, source disposal and reduced motion passed");
  await page.close();
}

async function recovery(browser) {
  const page = await setup(browser,true);
  let interrupt = true;
  await page.route("**/neon-ronin.mp4",async route=>{
    const range = route.request().headers().range ?? "";
    if(interrupt && Number(range.match(/bytes=(\d+)/)?.[1])>=886522) {
      await sleep(3400);
      return route.fulfill({status:403,headers:{"Access-Control-Allow-Origin":web,"Access-Control-Allow-Credentials":"true"}});
    }
    await route.continue();
  });
  await page.goto(watch+1);
  await playing(page);
  await page.getByText("Buffering…").waitFor();
  await page.locator("main [role=alert]").waitFor({timeout:24000});
  const time = await page.locator("video").evaluate(v=>v.currentTime);
  assert.ok(time>1);
  interrupt=false;
  await page.getByText("Retry").click();
  await playing(page);
  const resumed=await page.locator("video").evaluate(v=>v.currentTime);
  assert.ok(resumed>=time-.5 && resumed<time+1,"retry "+time+" to "+resumed);
  assert.deepEqual(page.errorsSeen,[]);
  console.log("Blocked segment, buffering, retry and preserved playhead passed",time,resumed);
  await page.close();
  const missing=await setup(browser,true);
  await missing.route("**/*.vtt",route=>route.abort());
  await missing.goto(watch+1);
  await playing(missing);
  await missing.keyboard.press("c");
  await missing.locator('[aria-label="English captions"]').waitFor({state:"detached"});
  await missing.click('button[aria-label="Playback settings"]');
  await missing.getByText(/Captions could not load/).waitFor();
  assert.equal(await missing.getByRole("combobox",{name:"Captions"}).count(),0);
  await playing(missing);
  await missing.close();
  console.log("Failed captions removed unavailable controls without stopping playback");
  const unsupported=await setup(browser,false,true);
  await unsupported.goto(watch+1);
  await unsupported.getByText(/cannot play HLS/).waitFor();
  assert.equal(await unsupported.getByText("Retry").count(),0);
  await unsupported.close();
  console.log("Unsupported browser passed");
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"msedge"});
  try {
    if (!process.env.ONLY_RECOVERY) {
      for (const mobile of [false,true]) await journey(browser,mobile);
      await autoAdvance(browser);
    }
    await recovery(browser);
  } finally {await browser.close();cleanup();}
})();
