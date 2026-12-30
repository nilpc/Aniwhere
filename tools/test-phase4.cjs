const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { register, cleanup, viewer, open, web } = require("./test-accounts.cjs");

const second = "/watch/neon-ronin-s1e2";
const errors = [];
async function layout(browser, touch) {
  const page = await browser.newPage({
    viewport: touch ? {width:320,height:720} : {width:1366,height:768},
    isMobile:touch, hasTouch:touch, reducedMotion:touch ? "reduce" : "no-preference",
  });
  page.setDefaultTimeout(8000);
  page.on("pageerror", e => errors.push(e.message));
  return page;
}
async function fits(page) {
  const overflow = await page.evaluate(() =>
    [document.documentElement,...document.querySelectorAll("dialog[open], .library, .title")]
      .filter(el => el.scrollWidth > el.clientWidth+1).map(el => el.tagName));
  assert.deepEqual(overflow, []);
}
async function capture(page,name) {
  if (process.env.CAPTURE_DIR)
    await page.screenshot({animations:"disabled",path:process.env.CAPTURE_DIR+"/"+name+".jpg"});
}
async function journey(browser,touch) {
  const page = await layout(browser,touch);
  const press = key => page.keyboard.press(key);
  async function activate(selector,reverse=false) {
    await page.waitForSelector(selector);
    if (touch) return page.tap(selector);
    for (let i=0;i<24;i++) {
      if (await page.evaluate(s => document.activeElement.matches(s),selector)) return press("Enter");
      await press(reverse ? "Shift+Tab" : "Tab");
    }
    throw Error("Could not tab to "+selector);
  }
  await register(page);
  const {playbackId,revision} = await open(page,0,2);
  await viewer(page,{action:"checkpoint",playbackId,revision,position:5,completed:false});
  await page.goto(web);
  await page.waitForSelector(".episodeShelf");
  assert.equal(await page.getAttribute("#card-recent-5","href"),second);
  await fits(page);
  await capture(page,touch?"home-touch":"home-keyboard");
  if (touch) await page.tap('.dock [data-act="Search"]');
  else await press("/");
  await page.keyboard.type("neon");
  if (!touch) await press("ArrowDown");
  const card = '#results [data-act="detail:5"]';
  await activate(card);
  await activate('dialog [data-act="save:5"]');
  await page.waitForSelector('dialog .save[aria-pressed="true"]');
  if (touch) await page.tap("dialog .close");
  else {
    await press("Escape");
    await page.waitForSelector(card+":focus");
    await press("Escape");
  }
  await activate((touch?".dock":"header nav")+' [data-act="My List"]',true);
  await page.waitForSelector(card);
  await activate('[data-act="tab:Watching"]');
  await page.waitForSelector(card);
  await activate('[data-act="tab:Planned"]');
  assert.equal(await page.locator(card).count(),0);
  await activate('[data-act="tab:Saved"]',true);
  await activate(card);
  await activate('dialog [data-act="guide"]');
  await page.waitForSelector("#season:focus");
  if (touch) await page.selectOption("#season","1");
  else await press("ArrowDown");
  await page.getByText("After Midnight").waitFor();
  assert.equal(await page.locator("#guide a").count(),0);
  if (touch) await page.selectOption("#season","0");
  else await press("ArrowUp");
  const resume = '#guide a[href="'+second+'"]';
  assert.match(await page.innerText(resume),/A Blade in the Rain.*Resume/);
  await fits(page);
  await capture(page,touch?"guide-touch":"guide-keyboard");
  await activate(resume);
  await page.waitForURL(web+second);
  await page.waitForFunction(()=>{
    const video=document.querySelector("video");
    return video?.videoWidth && video.currentTime>=4.8 && video.currentTime<7 && !video.paused;
  });
  assert.ok((await viewer(page,{action:"load"})).profiles[0].state.saved.includes(5));
  await page.goto(web+"/title/5");
  await page.getByText(/Resume 0:0/).waitFor();
  await fits(page);
  await capture(page,touch?"title-touch":"title-keyboard");
  await page.selectOption('select[aria-label="Season"]',"2");
  await page.getByText(/No samples available/).waitFor();
  assert.equal(await page.locator('a[href^="/watch/"]').count(),0);
  await page.close();
  console.log(touch?"320px touch":"Keyboard", "save, My List, seasons and episode 2 resume passed");
}

async function states(browser) {
  const page = await layout(browser,true);
  const catalog = await (await page.request.get(web+"/api/catalog")).json();
  const series = catalog.find(s=>s.id===5);
  series.title = "The Last Train to "+"Midnight".repeat(20);
  let release;
  const gate = new Promise(resolve=>{release=resolve;});
  let attempt=0;
  await page.route("**/*.webp",route=>route.abort());
  await page.route("**/api/catalog",async route=>{
    await gate;
    attempt++;
    await route.fulfill({status:attempt===1?503:200,json:attempt===2?[]:catalog});
  });
  await page.goto(web,{waitUntil:"domcontentloaded"});
  await page.waitForSelector(".skeleton[role=status]");
  assert.equal(await page.evaluate(()=>document.getAnimations().length),0);
  release();
  await page.getByText(/Catalog unavailable/).first().waitFor();
  await page.tap('[data-act="retry"]');
  await page.getByText(/No titles published/).first().waitFor();
  await page.evaluate(()=>localStorage.setItem("autoplay","true"));
  await page.tap('[data-act="retry"]');
  await page.waitForSelector(".longTitle");
  assert.equal(await page.locator("#heroPreview,#promoHost").count(),0);
  await fits(page);
  await capture(page,"long-home");
  await page.tap('header [data-act="Search"]');
  const search = page.locator('input[type="search"]');
  await search.fill("no-such-show");
  await page.getByText("No matching titles").waitFor();
  await page.tap('[data-act="reset"]');
  assert.equal(await search.inputValue(),"");
  await search.fill("blade in the rain");
  assert.equal(await page.getAttribute(".episodeMatches a","href"),second);
  await page.keyboard.press("ArrowDown");
  await page.waitForSelector(".episodeMatches a:focus");
  await fits(page);
  await page.tap('#results [data-act="detail:5"]');
  assert.equal(await page.textContent("dialog h2"),series.title);
  await fits(page);
  await capture(page,"long-dialog");
  await page.close();
  console.log("Loading, retry, empty catalog, reduced motion, missing images, long titles and episode search passed");
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || "msedge"});
  try {
    await journey(browser,false);
    await journey(browser,true);
    await states(browser);
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
    cleanup();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
