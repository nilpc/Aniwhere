import vm from "node:vm";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const html = readFileSync("Aniwhere.html", "utf8");
const script = html.split('<script type="module">')[1].split("</script>")[0];
const nodes = {},
  values = {},
  events = {};
let tick,
  focused,
  draws = 0;
const noop = () => {};
const ctx = new Proxy(
  {
    fillRect: () => draws++,
    createLinearGradient: () => ({ addColorStop: noop }),
  },
  { get: (t, k) => t[k] || noop },
);
const node = (q) =>
  (nodes[q] ??= {
    dataset: {},
    innerHTML: "",
    focus: () => {
      focused = q;
    },
    width: 960,
    height: 540,
    getContext: () => ctx,
    setAttribute(k, v) {
      this[k] = v;
    },
    close() {
      if (this.open) {
        this.open = false;
        this.onclose();
      }
    },
    append: noop,
    showModal() {
      this.open = true;
    },
  });
const listeners = new Map();
const app = vm.createContext({
  document: {
    querySelector: node,
    createElement: node,
    body: { append: noop },
    addEventListener(k, f) {
      if (!listeners.has(k)) listeners.set(k, new Set());
      listeners.get(k).add(f);
      events[k] = (event) => listeners.get(k).forEach((handler) => handler(event));
    },
    removeEventListener(k, f) {
      listeners.get(k)?.delete(f);
    },
  },
  localStorage: {
    getItem: (k) => values[k],
    setItem: (k, v) => (values[k] = v),
  },
  window: {},
  setTimeout: noop,
  clearTimeout: noop,
  scrollTo: noop,
  performance: { now: () => 0 },
  requestAnimationFrame: (f) => {
    tick = f;
  },
  cancelAnimationFrame: noop,
});
vm.runInContext(script, app);
await new Promise((r) => setImmediate(r));
const click = (act) =>
  events.click({ target: { closest: () => ({ dataset: { act } }) } });
const root = node("#ani");
assert.match(root.innerHTML, /Neon Ronin/);
click("next");
assert.match(node(".hero").outerHTML, /Violet Circuit/);
click("save:5");
click("My List");
assert.match(root.innerHTML, /Neon Ronin/);
click("Search");
node("input").oninput({ target: { value: "violet" } });
assert.match(node("#results").innerHTML, /Violet Circuit/);
assert.doesNotMatch(node("#results").innerHTML, /Neon Ronin/);
click("detail:2");
click("play:2");
tick(2000);
node("#pause").onclick();
click("close");
assert.equal(JSON.parse(values.progress)[2], 2);
click("Home");
assert.match(root.innerHTML, /Continue Watching/);
click("play:2");
tick(14000);
click("close");
assert.doesNotMatch(root.innerHTML, /Continue Watching/);
console.log(
  "Bundle, carousel, list, search, preview, pause, resume and completion passed",
);

assert.equal(html.match(/data:image\/webp;base64,/g).length, 4);
assert.ok(!script.includes("fetch("));
const motion = html.split("<script data-animation>")[1]?.split("</script>")[0];
if (motion) {
  new vm.Script(motion);
  assert.ok(motion.includes("ani:promo") && motion.includes("ani:page"));
}
assert.ok(!html.includes("<script src="));
for (let j = 0; j < 4; j++) {
  click("slide:" + j);
  assert.match(node(".hero").outerHTML, /aria-pressed="true"/);
}
click("Movies");
assert.match(root.innerHTML, /Titan Zero/);
assert.doesNotMatch(root.innerHTML, /Frostbound/);
click("genre:Romance");
assert.match(root.innerHTML, /April Crossing/);
assert.doesNotMatch(root.innerHTML, /Titan Zero/);
click("Browse");
node("select").onchange({ target: { value: "A–Z" } });
assert.ok(
  node("#results").innerHTML.indexOf("April Crossing") <
    node("#results").innerHTML.indexOf("Autumn Blade"),
);
click("Search");
node("input").oninput({ target: { value: "zzzzz" } });
assert.match(node("#results").innerHTML, /No matching titles/);
click("reset");
assert.match(root.innerHTML, /Recently opened/);
click("Home");
click("save:5");
click("My List");
assert.match(root.innerHTML, /Your list is empty/);
click("Home");
click("news");
assert.match(node("dialog").innerHTML, /New arrivals/);
click("close");
click("detail:5");
assert.match(node("dialog").innerHTML, /More to explore/);
click("play:5");
tick(1000);
node("#ahead5").onclick();
tick(1000);
assert.equal(node(".controls input").value, 6);
node("#back5").onclick();
node("#rate").onclick();
tick(3000);
assert.equal(node(".controls input").value, 4);
click("close");
console.log(
  "Artwork, filters, sorting, empty states, details, jumps and speed passed",
);

const dialog = node("dialog");
click("Home");
node(".poster .rail").scrollLeft = 80;
events.click({
  target: {
    closest: () => ({ dataset: { act: "detail:5" }, id: "card-poster-5" }),
  },
});
click("save:5");
click("close");
assert.equal(focused, "#card-poster-5");
assert.equal(node(".poster .rail").scrollLeft, 80);
click("detail:1");
click("play:1");
assert.equal(focused, "#pause");
tick(500);
node("#pause").onclick();
const before = draws;
node("#ahead5").onclick();
assert.ok(draws > before);
assert.equal(node(".controls input").value, 5.5);
node(".controls input").value = "15";
node(".controls input").oninput();
assert.equal(node("#pause")["aria-label"], "Replay");
assert.match(node(".stage").className, /ended/);
app.document.activeElement = node(".centerPlay");
node(".centerPlay").onclick();
assert.equal(focused, "#pause");
tick(500);
assert.equal(node(".controls input").value, 0.5);
node("#rate").onclick();
assert.match(node("#rate")["aria-label"], /1\.5/);
app.document.fullscreenEnabled = true;
node(".screen").requestFullscreen = async () => {
  throw Error("denied");
};
await node("#full").onclick();
assert.equal(dialog.className, "player theater");
click("about:1");
assert.equal(dialog.className, "detail");
assert.equal(listeners.get("keydown").size, 1, "Only the global navigation handler remains");
click("close");
assert.equal(dialog.className, "");
app.window.matchMedia = () => ({ matches: true });
click("play:3");
tick(1000);
assert.equal(node("#motion").hidden, false);
assert.match(node(".stage").className, /quiet/);
node("#motion").onclick();
tick(1500);
assert.doesNotMatch(node(".stage").className, /quiet/);
await node("#full").onclick();
click("close");
assert.equal(dialog.className, "");
assert.match(html, /dialog:not\(\[open\]\)/);
click("menu");
assert.match(dialog.innerHTML, /New arrivals/);
click("close");
assert.match(
  vm.runInContext("title({id:2,title:'Beyond The Sea'})", app),
  /The Sea/,
);
console.log(
  "Focus, rail retention, paused scrubbing, replay, motion choice and fallback theater passed",
);

click("Home");
assert.match(root.innerHTML, /Top 10/);
assert.match(root.innerHTML, /The Lantern Keeper/);
assert.equal((root.innerHTML.match(/class="rank"/g) || []).length, 10);
click("detail:10");
assert.match(dialog.innerHTML, /Release date/);
assert.doesNotMatch(dialog.innerHTML, /data-act="play:10"/);
click("close");
click("detail:5");
assert.match(dialog.innerHTML, /Episode guide/);
node("#guide").onchange({ target: { id: "season", value: "1" } });
assert.match(node("#guide").innerHTML, /After Midnight/);
click("close");
click("browseGenre:Sports");
assert.match(root.innerHTML, /Breakwater/);
assert.doesNotMatch(root.innerHTML, /Frostbound/);
click("save:8");
assert.match(node("#feedback").innerHTML, /Saved Breakwater/);
click("undo");
click("My List");
assert.doesNotMatch(root.innerHTML, /Breakwater/);
click("switch:1");
assert.match(node("#feedback").innerHTML, /Mika/);
click("save:8");
click("tab:Planned");
assert.match(root.innerHTML, /Breakwater/);
click("play:8");
tick(1400);
node("#cc").onclick();
assert.equal(node("#cc")["aria-pressed"], "true");
click("close");
click("tab:Watching");
assert.match(root.innerHTML, /Breakwater/);
click("forget:8");
assert.doesNotMatch(root.innerHTML, /Breakwater/);
click("undo");
assert.match(root.innerHTML, /Breakwater/);
click("play:8");
tick(16000);
click("close");
click("tab:Completed");
assert.match(root.innerHTML, /Breakwater/);
click("switch:0");
assert.doesNotMatch(root.innerHTML, /Breakwater/);
click("Search");
node("input").oninput({ target: { value: "sports" } });
assert.match(node("#results").innerHTML, /Breakwater/);
click("exitSearch");
click("Home");
app.window.matchMedia = () => ({ matches: false });
click("profile");
node("#autoplay").onchange({ target: { checked: true } });
click("close");
assert.match(root.innerHTML, /Stop preview/);
click("stopHero");
assert.equal(node("#heroPreview").hidden, true);
console.log(
  "Catalog ranks, upcoming, episode guide, search, profiles, list states, undo, captions and autoplay passed",
);

click("Home");
click("play:0");
tick(1900);
click("close");
const sections = [
  "Featured anime spotlight",
  "Continue Watching",
  "Top 10 Trending",
  "Latest Episodes",
  "Popular This Season",
  "Browse by Genre",
  "Anime Movies",
  "Upcoming Releases",
  "Personalized Recommendations",
];
let previous = -1;
for (const heading of sections) {
  const position = root.innerHTML.indexOf(heading);
  assert.ok(position > previous, heading + " missing or misplaced");
  previous = position;
}
assert.match(root.innerHTML, /data-act="episodes:5"/);
assert.match(root.innerHTML, /The Last Signal/);
click("episodes:5");
assert.match(dialog.innerHTML, /Episode guide/);
click("close");
click("prefer:Romance");
assert.match(
  root.innerHTML.split("Personalized Recommendations").pop(),
  /April Crossing/,
);
click("switch:1");
assert.doesNotMatch(root.innerHTML, /Showing Romance/);
click("switch:0");
app.window.matchMedia = () => ({ matches: true });
click("Home");
assert.doesNotMatch(root.innerHTML, /Stop preview/);
for (const i of [5, 2, 1, 3]) {
  const prior = draws;
  for (const frame of [0, 1, 30, 140, 239, 300, 449])
    app.paint(ctx, i, "Test", "#da1531", frame / 30);
  assert.ok(draws > prior);
}
console.log(
  "Nine-section order, episode labels, recommendations, reduced motion and four promo timelines passed",
);

const latest = root.innerHTML.split("Latest Episodes</h2>")[1].split("</section>")[0];
const season = root.innerHTML.split("Popular This Season</h2>")[1].split("</section>")[0];
const recentIds = [...latest.matchAll(/card-recent-(\d+)/g)].map((m) => m[1]);
const seasonalIds = [...season.matchAll(/card-seasonal-(\d+)/g)].map((m) => m[1]);
assert.equal(recentIds.length, 4);
assert.equal(seasonalIds.length, 3);
assert.ok(seasonalIds.every((id) => !recentIds.includes(id)));

click("options:10");
assert.match(dialog.innerHTML, /save:10/);
assert.doesNotMatch(dialog.innerHTML, /play:10/);
click("close");
click("options:3");
assert.match(dialog.innerHTML, /play:3/);
click("save:3");
assert.equal(dialog.className, "cardOptions");
click("close");

const cardId = "card-seasonal-4";
const parent = { querySelector: (q) => q === ".openCard" ? { id: cardId } : node("localSave") };
node("#" + cardId).closest = () => parent;
const action = { dataset: { act: "save:4" }, closest: () => parent };
events.click({ target: { closest: () => action } });
assert.equal(focused, "localSave");

click("prefer:Romance");
click("save:6");
assert.match(root.innerHTML.split("Personalized Recommendations").pop(), /card-picks-/);
click("Search");
const items = [node("firstResult"), node("secondResult")];
app.document.querySelectorAll = () => items;
for (const item of items) item.closest = () => true;
events.keydown({ key: "ArrowDown", target: items[0], preventDefault: noop });
assert.equal(focused, "secondResult");
events.keydown({ key: "ArrowUp", target: items[0], preventDefault: noop });
assert.equal(focused, "input");
click("Home");
vm.runInContext("progress = {1: 4, 8: 7}; lastPlayed = {1: 10, 8: 20}; render()", app);
assert.ok(root.innerHTML.includes("card-resume-8"));
assert.ok(root.innerHTML.indexOf("card-resume-8") < root.innerHTML.indexOf("card-resume-1"));
console.log("Distinct collections, action sheet, save focus, fallback picks, search keys and resume order passed");

click("detail:5");
assert.match(dialog.innerHTML, /2 seasons .* 5 planned episodes/);
node("#guide").onchange({target: {id: "season", value: "1"}});
click("save:5");
assert.match(dialog.innerHTML, /The Last Signal/);
click("restart:5");
tick(1000);
assert.equal(node(".controls input").value, 1);
node("#preferences").onclick();
assert.equal(node("#playPanel").hidden, false);
assert.equal(node("#pause")["aria-label"], "Play");
node("#captionChoice").onchange({target: {value: "contrast"}});
assert.equal(node(".sub").className, "sub contrast");
node("#speedChoice").onchange({target: {value: "0.5"}});
node("#playPanel").onchange({target: {id: "season", value: "0"}});
assert.match(node("#panelEpisodes").innerHTML, /Ghosts of Tokyo/);
node("#playPanel").onclick({target: {closest: () => ({dataset: {at: "8"}})}});
assert.equal(node("#playPanel").hidden, true);
assert.equal(node(".controls input").value, 8);
assert.equal(node("#pause")["aria-label"], "Pause");
node("#pause").onclick();
node("#preferences").onclick();
events.keydown({key: "Escape", preventDefault: noop});
assert.equal(node("#pause")["aria-label"], "Play");
assert.equal(focused, "#preferences");
const stageCanvas = node(".stage canvas");
stageCanvas.getBoundingClientRect = () => ({left: 0, width: 400});
for (const clientX of [20, 20]) stageCanvas.onclick({pointerType:"touch", clientX});
assert.equal(node(".controls input").value, 3);
click("about:5");
assert.match(dialog.innerHTML, /Start over/);
assert.match(dialog.innerHTML, /Ghosts of Tokyo/);
click("close");
console.log("Player panel, captions, chapter seeking, touch gestures and season retention passed");

// Advance only the timer responsible for the end card. No wall-clock sleeps.
const timers = new Set();
app.setTimeout = (callback, ms) => {
  const timer = { callback, ms };
  timers.add(timer);
  return timer;
};
app.clearTimeout = (timer) => timers.delete(timer);
const countdown = () => [...timers].filter(({ms}) => ms === 1000);
const second = () => {
  assert.equal(countdown().length, 1);
  const timer = countdown()[0];
  timers.delete(timer);
  timer.callback();
};
app.window.matchMedia = () => ({ matches: false });
vm.runInContext("saved = [11, 8, 7]; write('saved', saved); progress = {8: 6}; finished = [1]; autoNext = false;", app);
click("play:5");
tick(3800);
assert.equal(JSON.parse(values.progress)[5], 3.8);
tick(4200);
app.document.hidden = true;
events.visibilitychange();
assert.equal(JSON.parse(values.progress)[5], 4.2);
assert.equal(node("#pause")["aria-label"], "Play");
app.document.hidden = false;
click("close");
assert.equal(listeners.get("visibilitychange").size, 0);
click("play:5");
tick(12000);
assert.match(dialog.innerHTML, /Up next from My List/);
assert.match(dialog.innerHTML, /Titan Zero/);
assert.equal(node(".upNext").hidden, false);
assert.equal(countdown().length, 0);
node("#nextPreview").onclick();
assert.equal(dialog["aria-label"], "Titan Zero preview");
assert.equal(listeners.get("visibilitychange").size, 1);
click("close");
click("profile");
node("#autoNext").onchange({ target: { checked: true } });
click("close");
click("switch:2");
assert.equal(vm.runInContext("autoNext", app), false);
click("switch:0");
assert.equal(vm.runInContext("autoNext", app), true);
click("play:0");
tick(16000);
second();
assert.equal(node("#countdown").textContent, "in 7s");
node("#cancelNext").onclick();
assert.equal(countdown().length, 0);
assert.equal(node(".upNext").hidden, true);
node("#pause").onclick();
tick(16000);
app.document.hidden = true;
events.visibilitychange();
assert.equal(countdown().length, 0);
app.document.hidden = false;
click("close");
click("play:0");
tick(16000);
for (let n = 0; n < 8; n++) second();
assert.equal(dialog["aria-label"], "Titan Zero preview");
assert.equal(countdown().length, 0);
tick(16000);
click("close");
assert.equal(countdown().length, 0);
app.window.matchMedia = () => ({ matches: true });
click("play:2");
tick(16000);
assert.equal(countdown().length, 0);
click("close");
vm.runInContext("finished = [0,1,2,3,4,5,6,7,8,9]; progress = {};", app);
click("play:3");
tick(16000);
assert.doesNotMatch(dialog.innerHTML, /id="nextPreview"/);
assert.equal(node("#pause")["aria-label"], "Replay");
click("close");
console.log("Progress checkpoints, profile autoplay, cancellation, background pause and final preview passed");

// Exercise the media-event path separately from the procedural fallback.
app.window.matchMedia = () => ({ matches: false });
const film = node("#promoFilm");
Object.assign(film, {
  canPlayType: () => "probably",
  readyState: 1, currentTime: 0, ended: false,
  play: async () => {},
  pause: noop, load: noop,
  removeAttribute(name) { delete this[name]; },
});
vm.runInContext("finished = []; autoNext = false; progress = {5: 4};", app);
click("play:5");
assert.equal(film.src, "/media/neon-ronin.m3u8");
film.onloadedmetadata();
assert.equal(film.currentTime, 4);
film.onplaying();
film.currentTime = 6.25;
tick(10000);
assert.equal(node(".controls input").value, 6.25);
film.onwaiting();
tick(13000);
assert.equal(node(".controls input").value, 6.25);
film.onerror();
assert.equal(film.src, "/media/neon-ronin.mp4");
film.onloadedmetadata();
assert.equal(film.currentTime, 6.25);
film.onplaying();
node("#pause").onclick();
node("#back5").onclick();
assert.equal(film.currentTime, 1.25);
node("#rate").onclick();
assert.equal(film.playbackRate, 1.5);
node("#pause").onclick();
film.ended = true;
film.onended();
assert.equal(node("#pause")["aria-label"], "Replay");
assert.equal(JSON.parse(values.progress)[5], undefined);
click("close");
assert.equal(film.src, undefined);
assert.equal(film.onended, null);

film.ended = false;
root.dataset.promo = "data:video/mp4;base64,fixture";
click("play:5");
assert.equal(film.src, root.dataset.promo);
film.onloadedmetadata();
film.onplaying();
film.currentTime = 7;
tick(8000);
film.onerror();
assert.equal(film.hidden, true);
assert.match(node("#mediaState").textContent, /animated preview/);
tick(1000);
assert.equal(node(".controls input").value, 8);
click("close");
assert.equal(JSON.parse(values.progress)[5], 8);
console.log("Native clock, buffering, HLS fallback, seek, replay, media disposal and offline recovery passed");

// Closing during buffering can reject a pending Web Audio transition.
let closed = 0;
app.AudioContext = app.window.AudioContext = class {
  suspend() {
    return new Promise((_, reject) => { this.reject = reject; });
  }
  close() {
    closed++;
    this.state = "closed";
    this.reject(new Error("AudioContext is closed."));
  }
};
click("play:5");
click("close");
await new Promise(resolve => setImmediate(resolve));
assert.equal(closed, 1);
console.log("Closing with a pending audio transition passed");
