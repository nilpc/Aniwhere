const {register,cleanup,open} = require("./test-accounts.cjs");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright-core");
const web = "http://127.0.0.1:" + (process.env.WEB_PORT || 3000);
const media = "http://127.0.0.1:" + (process.env.MEDIA_PORT || 3078);

async function checkStack() {
  const query = `SELECT (SELECT count(*) FROM titles WHERE title='Neon Ronin'),
    (SELECT count(*) FROM episodes WHERE title_id=5 AND season=1 AND number=1),
    (SELECT count(*) FROM episode_media WHERE title_id=5 AND published),
    (SELECT count(*) FROM episode_media WHERE published);`;
  const counts = execFileSync("docker", ["compose", "exec", "-T", "db", "psql", "-XAtq",
    "-U", "aniwhere", "-d", "aniwhere", "-c", query], {encoding:"utf8"}).trim();
  assert.equal(counts, "1|1|2|2");
  const catalog = await (await fetch(web + "/api/catalog")).json();
  assert.equal(catalog.filter(row => row.sample).length, 1);
  const {sample} = catalog.find(row => row.id === 5);
  assert.deepEqual(sample, {key:"neon-ronin-s1e1", season:1, number:1, duration:15});
  console.log("Unique S1E1 and two published samples passed");
}

async function assets(page) {
  await open(page,0,1,401);
  await register(page);
  await open(page,0,3,404);
  const data=await open(page);
  const base=media+"/api/stream/"+data.playbackId+"/";
  assert.equal(data.manifest,base+"neon-ronin.m3u8");
  assert.equal(data.captions,base+"neon-ronin.vtt");
  const manifest=await page.request.get(data.manifest,{headers:{Origin:web}});
  assert.equal(manifest.headers()["access-control-allow-origin"],web);
  assert.equal((await manifest.text()).match(/#EXTINF/g).length,5);
  assert.equal((await page.request.get(data.manifest,{headers:{Origin:"https://example.org"}})).status(),403);
  const vtt=await page.request.get(data.captions);
  assert.match(vtt.headers()["content-type"],/^text\/vtt/);
  assert.match(await vtt.text(),/^WEBVTT/);
}

async function checkBrowser(browser, width) {
  const mobile = width < 500;
  const page = await browser.newPage({
    viewport: {width, height: mobile ? 844 : 768}, hasTouch:mobile, isMobile:mobile,
  });
  page.setDefaultTimeout(12000);
  if (mobile) {
    // Exercise the real MediaSource player even when Edge advertises native HLS.
    await page.addInitScript(() => {
      const canPlay = HTMLMediaElement.prototype.canPlayType;
      HTMLMediaElement.prototype.canPlayType = function(type) {
        return /mpegurl/i.test(type) ? "" : canPlay.call(this, type);
      };
    });
  }
  const errors = [], received = new Set();
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => {
    if (response.url().startsWith(media + "/")) {
      received.add("/"+new URL(response.url()).pathname.split("/").pop() + ":" + response.status());
    }
  });
  const act = selector => mobile ? page.tap(selector) : page.click(selector);
  await assets(page);
  await page.goto(web);
  await act('.hero [data-act="detail:5"]');
  await act('dialog a[href="/title/5"]');
  await page.waitForURL(web + "/title/5");
  await page.getByText("Ghosts of Tokyo").waitFor();
  if (process.env.CAPTURE_DIR) await page.screenshot({path:process.env.CAPTURE_DIR + "/title-" + width + ".jpg"});
  await act('a[href="/watch/neon-ronin-s1e1"]');
  await page.waitForURL(web + "/watch/neon-ronin-s1e1");
  const player = page.locator("video");
  await page.waitForFunction(() => {
    const v = document.querySelector("video");
    return v && v.currentTime > 0.3 && !v.paused && v.videoWidth > 0;
  });
  await page.keyboard.press("k");
  await page.waitForFunction(() => document.querySelector("video").paused);
  const before = await player.evaluate(v => v.currentTime);
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(t => {
    const v = document.querySelector("video");
    return v.currentTime >= t + 4.8 && !v.seeking;
  }, before);
  if (mobile) await act('button[aria-label="English captions"]');
  else await page.keyboard.press("c");
  await page.waitForFunction(() => {
    const track = document.querySelector("video").textTracks[0];
    return track?.mode === "hidden" && track.activeCues?.length > 0 && document.querySelector("[data-caption]")?.textContent === track.activeCues[0].text;
  });
  const state = await player.evaluate(v => ({
    mode: v.currentSrc.startsWith("blob:") ? "hls.js" : "native",
    duration: v.duration, cue: v.textTracks[0].activeCues[0].text,
  }));
  assert.ok(Math.abs(state.duration - 15) < 0.1);
  if (mobile) assert.equal(state.mode, "hls.js");
  assert.ok(received.has("/neon-ronin.m3u8:200"));
  assert.ok(received.has("/neon-ronin.mp4:206"));
  assert.ok(received.has("/neon-ronin.vtt:200"));
  assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
  if (process.env.CAPTURE_DIR) await page.screenshot({path:process.env.CAPTURE_DIR + "/watch-" + width + ".jpg"});
  await act('a[href="/title/5"]');
  await page.waitForURL(web + "/title/5");
  assert.deepEqual(errors, []);
  console.log(width, "title, play, pause, seek, English captions and return passed", state);
  await page.close();
}

(async () => {
  await checkStack();
  const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || "msedge"});
  try {
    for (const width of [1366, 390]) await checkBrowser(browser, width);
  } finally {
    await browser.close(); cleanup();
  }
})();
