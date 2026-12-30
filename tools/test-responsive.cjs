const {chromium}=require("playwright-core");
const {register,cleanup,web}=require("./test-accounts.cjs");
const assert=require("node:assert/strict");
const sizes=[[320,568],[360,800],[390,844],[430,932],[568,320],[667,375],[844,390],
  [600,960],[701,900],[768,1024],[820,1180],[912,1368],[1024,768],[1280,720],[1440,900],[1920,1080],[2560,1440]];

async function check(browser,touch) {
  const page=await browser.newPage({isMobile:touch,hasTouch:touch,reducedMotion:"reduce",
    viewport:touch?{width:390,height:844}:{width:1440,height:900}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await register(page);
  const inspect=async (name,selector)=>{
    await page.waitForSelector(selector.split(",")[0]);
    for (const [width,height] of sizes.filter(([width])=>(width<=1024)===touch)) {
      await page.setViewportSize({width,height});
      const failures=await page.evaluate(async selector=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const results=[];
        if(document.documentElement.scrollWidth>innerWidth+1) results.push("page overflow");
        const play=document.querySelector(".hero .primary");
        if (play && !document.querySelector("dialog[open]")) {
          if (innerWidth<=450) {
            const movie=document.querySelector(".shelf.cinema .rail .card");
            if (!movie || movie.getBoundingClientRect().width<innerWidth*.65) results.push("movie card too narrow");
            const filters=document.querySelector(".choice .filters");
            if (!filters || filters.scrollWidth>filters.clientWidth+1) results.push("recommendation filters clipped");
          }
          for (const number of document.querySelectorAll(".shelf.poster .rank")) {
            const cover=number.parentElement.querySelector(".cover");
            if (number.getBoundingClientRect().right>cover.getBoundingClientRect().left+1)
              results.push("rank overlaps poster "+number.textContent);
          }
          const dock=document.querySelector(".dock")?.getBoundingClientRect().height || 0;
          if(play.getBoundingClientRect().bottom>innerHeight-dock+1) results.push("play below fold");
        }
        const boxes=[];
        for (const el of document.querySelectorAll(selector)) {
          const b=el.getBoundingClientRect();
          if(!b.width || !b.height) continue;
          if (el.matches(".hero .actions button,.episodeJump,header button,.hero .slide button") && (b.width<44 || b.height<44))
            results.push("small target "+el.outerHTML.slice(0,70));
          if(b.left< -1 || b.right>innerWidth+1) results.push(el.outerHTML.slice(0,70));
          if(el.matches("button,a,select") && boxes.some(r=>
            b.left<r.right-2 && b.right>r.left+2 && b.top<r.bottom-2 && b.bottom>r.top+2)) results.push("overlap "+el.outerHTML.slice(0,70));
          boxes.push(b);
        }
        return results;
      },selector);
      if(failures.length) errors.push({width,height,name,failures});
      if(process.env.CAPTURE_DIR && [320,667,768,1440].includes(width))
        await page.screenshot({path:process.env.CAPTURE_DIR+"/"+name+width+".jpg"});
    }
  };
  await page.goto(web);
  await inspect("home",'.hero .primary,.episodeJump,.hero .actions button:not(.primary),header button,.hero .slide button');
  await page.click('.hero [data-act="detail:5"]');
  await inspect("details","dialog .guideLink,dialog .actions button,#season");
  await page.keyboard.press("Escape");
  await page.keyboard.press("/");
  await page.fill('input[type="search"]',"Neon");
  assert.ok(await page.locator(".searchBox").evaluate(el=>parseFloat(getComputedStyle(el).outlineWidth)>=2));
  await inspect("search",".searchBox,.libraryHead select,.exitSearch");
  await page.goto(web+"/title/5");
  await inspect("episodes",'select,a[href^="/watch/"]');
  await page.goto(web+"/watch/neon-ronin-s1e1");
  await page.waitForFunction(()=>document.querySelector("video")?.currentTime>0);
  await page.keyboard.press("k");
  await inspect("player",'button[aria-label="Playback settings"],button[aria-label="Fullscreen"],button[aria-label="English captions"],button[aria-label="Play"],button[aria-label*="ten seconds"]');
  await page.click('button[aria-label="Playback settings"]');
  await inspect("settings",'section[aria-label="Playback settings"] select,section[aria-label="Playback settings"] button');
  await page.close();
  assert.deepEqual(errors,[]);
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"msedge"});
  try {
    await check(browser,true);
    await check(browser,false);
    console.log(sizes.length,"responsive layouts passed across browse, search, details, episodes, player and settings");
  } finally {await browser.close();cleanup();}
})().catch(error=>{console.error(error);process.exitCode=1;});
