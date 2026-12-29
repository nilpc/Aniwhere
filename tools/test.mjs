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
    showModal() {
      this.open = true;
    },
  });
const app = vm.createContext({
  document: {
    querySelector: node,
    createElement: node,
    body: { append: noop },
    addEventListener: (k, f) => (events[k] = f),
    removeEventListener: (k, f) => {
      if (events[k] === f) delete events[k];
    },
  },
  localStorage: {
    getItem: (k) => values[k],
    setItem: (k, v) => (values[k] = v),
  },
  window: {},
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

assert.equal(html.match(/data:image\/png;base64,/g).length, 3);
assert.ok(!html.includes("fetch("));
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
assert.match(root.innerHTML, /Frostbound/);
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
assert.equal(events.keydown, undefined);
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
