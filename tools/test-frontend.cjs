const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const origin = "http://127.0.0.1:"+(process.env.WEB_PORT || 3000);

async function checkLayout(browser, width) {
  const mobile = width < 500;
  const page = await browser.newPage({
    viewport: { width, height: mobile ? 844 : 768 },
    isMobile: mobile, hasTouch: mobile,
    reducedMotion: mobile ? "reduce" : "no-preference",
  });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const press = key => page.keyboard.press(key);
  const act = selector => mobile ? page.tap(selector) : page.click(selector);
  const hero = page.locator(".hero");
  await page.goto(origin);
  await hero.waitFor();
  assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
  if (mobile) await act('header [data-act="Search"]');
  else await press("/");
  const search = page.locator('input[type="search"]');
  await search.fill("zzzzzz");
  await page.getByText("No matching titles").waitFor();
  await search.fill("neon ronin");
  const result = '#results [data-act="detail:5"]';
  await page.waitForSelector(result);
  if (mobile) await act(result);
  else {
    await press("ArrowDown");
    await press("Enter");
  }
  await act('dialog [data-act="save:5"]');
  await act('dialog [data-act="play:5"]');
  await page.waitForFunction(() => Number(document.querySelector('[aria-label="Seek"]')?.value) > 0.3);
  if (mobile) await act("#pause");
  else await press("k");
  await page.waitForFunction(() => document.querySelector("#pause")?.getAttribute("aria-label")==="Play");
  const before = await page.locator('[aria-label="Seek"]').evaluate(bar => Number(bar.value));
  if (mobile) await act("#ahead5");
  else await press("ArrowRight");
  await page.waitForFunction(time => Number(document.querySelector('[aria-label="Seek"]').value) >= time + 4.8, before);
  if (mobile) await act("#cc");
  else await press("c");
  await page.waitForSelector('#cc[aria-pressed="true"]');
  await press("Escape");
  await page.waitForSelector(result + ":focus");
  await page.reload();
  await hero.getByText(/Resume/).waitFor();
  await act(".hero .primary");
  await page.waitForFunction(() => Number(document.querySelector('[aria-label="Seek"]')?.value) >= 5);
  await press("Escape");
  await page.waitForSelector("dialog", {state: "hidden"});

  const guestList = await page.evaluate(() => localStorage.saved);
  await page.route("**/api/viewer", async route => {
    if (width === 320) {
      // Leave the request pending until the client timeout aborts it.
      await page.waitForEvent("requestfailed", req => req === route.request());
    } else await route.fulfill({status: 503});
  });
  await page.reload();
  await hero.waitFor();
  await page.waitForSelector("#syncWarning");
  assert.equal(await hero.locator(".save").getAttribute("aria-pressed"), "false");
  await act(".hero .save");
  assert.equal(await hero.locator(".save").getAttribute("aria-pressed"), "true");
  await act(".hero .save");
  assert.equal(await page.evaluate(() => localStorage.saved), guestList);
  await page.unroute("**/api/viewer");
  page.once("dialog", dialog => dialog.accept());
  await Promise.all([page.waitForEvent("load"), act("#syncWarning")]);
  await hero.getByText(/Resume/).waitFor();
  assert.equal(await page.locator("#syncWarning").count(), 0);
  if (width === 320) {
    // Guest previews render locally without opening a private episode.
    await act(".hero .primary");
    await page.waitForSelector(".stage canvas");
    assert.equal(await page.locator("#promoFilm").getAttribute("src"),null);
    const position = Number(await page.locator('[aria-label="Seek"]').inputValue());
    await page.waitForFunction(t => Number(document.querySelector('[aria-label="Seek"]').value) > t + 0.2, position);
    await press("Escape");
  }

  let upcomingOnly = true;
  await page.route("**/api/catalog", async route => {
    const titles = await (await route.fetch()).json();
    await route.fulfill({json: titles.filter(t => t.id >= 10 || (!upcomingOnly && t.id === 0))});
  });
  await page.evaluate(() => localStorage.setItem("autoplay", "true"));
  await page.reload();
  await hero.getByText("Upcoming").waitFor();
  assert.doesNotMatch(await hero.innerText(), /15s preview|Play Preview/);
  assert.equal(await page.locator("#heroPreview").count(), 0);
  await act(".hero .primary");
  await page.waitForSelector("dialog[open]");
  assert.equal(await page.locator('dialog [data-act^="play:"]').count(), 0);
  upcomingOnly = false;
  await page.reload();
  await hero.locator('[data-act="play:0"]').waitFor();
  assert.deepEqual(errors, []);
  await page.close();
  console.log(width, "search, playback, resume, account outage, recovery and availability passed");
}

async function checkSync(browser) {
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  const actions = [];
  await page.route("**/api/viewer", async route => {
    const { action, slot } = route.request().postDataJSON();
    actions.push(action === "save" ? slot : action);
    if (action === "load") return route.fulfill({json: {
      username: "demo", profiles: [0,1,2].map(slot => ({slot, revision: 0, state: {}})),
    }});
    if (slot === 0) return route.fulfill({status: 409});
    return route.fulfill({json: {revision: 1}});
  });
  await page.goto(origin);
  await page.click(".hero .save");
  await page.waitForSelector("#syncWarning");
  await page.click("header .profile");
  await page.click('[data-act="switch:1"]');
  await page.click(".hero .save");
  await page.click("header .profile");
  const prompt = page.waitForEvent("dialog");
  const click = page.click('[value="logout"]');
  const dialog = await prompt;
  assert.match(dialog.message(), /discard unsynced/);
  await dialog.dismiss();
  await click;
  assert.deepEqual(actions, ["load", 0, 1]);
  await page.close();
  console.log("Conflict isolation and cancelling logout passed");
}

(async () => {
  const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || "msedge"});
  try {
    for (const width of [1366, 390, 320]) await checkLayout(browser, width);
    await checkSync(browser);
  } finally {
    await browser.close();
  }
})();
