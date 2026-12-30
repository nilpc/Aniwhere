import {
  episodeGuide,
  setEpisodes,
  backdrop,
  paint,
  animeCard,
  mobileNavigation,
  rail,
  titlePage,
  listTabs,
  profilePanel,
} from "./streaming.js";
const escapeText = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll(String.fromCharCode(34), "&quot;");
const $ = (q) => document.querySelector(q),
  root = $("#ani");
root.classList?.add("js");
const icons = {
  sliders: "M3 7H7M11 7H21M3 17H13M17 17H21M11 7A2 2 0 1 1 7 7A2 2 0 1 1 11 7M17 17A2 2 0 1 1 13 17A2 2 0 1 1 17 17",
  more: "M4 12h.6M12 12h.6M20 12h.6",
  play: "M6 3L21 12L6 21Z",
  plus: "M12 4V20M4 12H20",
  check: "M4 12L9 17L20 6",
  search: "M18 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0M16 16L22 22",
  bell: "M3 17Q6 15 6 9A6 6 0 0 1 18 9Q18 15 21 17ZM10 20Q12 23 14 20M12 2V3",
  left: "M15 5L8 12L15 19",
  right: "M9 5L16 12L9 19",
  down: "M6 9L12 15L18 9",
  close: "M5 5L19 19M5 19L19 5",
  arrow: "M4 12H20M13 5L20 12L13 19",
  menu: "M3 6H21M3 12H21M3 18H21",
  fire: "M12 2C13 9 2 9 5 17Q7 22 12 22Q21 21 20 12L17 7Q17 12 14 12Q16 7 12 2Z",
  info: "M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 11V16M12 7V7.3",
};
const icon = (n) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
  (n === "play" ? "currentColor" : "none") +
  '" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[n] +
  '"/></svg>';
const btn = (action, name, symbol, cls = "") =>
  '<button class="' +
  cls +
  '" data-act="' +
  action +
  '" aria-label="' +
  name +
  '">' +
  icon(symbol) +
  "</button>";
const art = (id) =>
  id >= 8
    ? `style="--x:${(id % 2) * 100}%;--y:${id >= 10 ? 100 : 0}%;--columns:202%;--poster:var(--season)"`
    : 'style="--x:' +
      ((id % 4) * 100) / 3 +
      "%;--y:" +
      Math.floor(id / 4) * 100 +
      '%"';
let profile = 0, viewer;
const names = ["Viewer", "Mika", "Ren"],
  avatars = [0, 2, 5];
const storageKey = (k) =>
  profile && k !== "activeProfile" ? "local:" + profile + ":" + k : k;
const read = (k, d) => {
  if (viewer?.read && k !== "activeProfile") return viewer.read(profile, k, d);
  try {
    return JSON.parse(localStorage.getItem(storageKey(k))) ?? d;
  } catch {
    return d;
  }
};
const write = (k, v) => {
  if (viewer?.write && k !== "activeProfile") return viewer.write(profile, k, v);
  try {
    localStorage.setItem(storageKey(k), JSON.stringify(v));
  } catch {}
};
profile = names[read("activeProfile", 0)]
  ? Number(read("activeProfile", 0))
  : 0;
let autoNext = read("autoNext", false) === true;
let lastPlayed = read("lastPlayed", {});
let finished = read("finished", []),
  listTab = "Saved",
  recent = read("recent", []),
  autoplay = read("autoplay", false),
  captions = read("captions", false),
  undo,
  toastTimer,
  heroTimer;
let saved = read("saved", []).filter(Number.isInteger),
  progress = Object.fromEntries(
    Object.entries(read("progress", {})).filter(
      ([k, v]) => Number.isFinite(v) && v > 0 && v < 15,
    ),
  ),
  page = "Home",
  index = 0,
  genre = "All",
  query = "",
  catalog;
let featured = [5, 2, 1, 3];
const pages = ["Home", "Browse", "Movies", "My List"];
const letters = {
  N: "M0 80V0H17L39 45V0H55V80H38L16 35V80Z",
  E: "M0 0H52V15H17V32H47V47H17V65H52V80H0Z",
  O: "M0 12L12 0H46L57 12V68L45 80H11L0 68ZM18 16V64H39V16Z",
  R: "M0 0H43L55 12V43L44 52L58 80H38L25 54H18V80H0ZM18 15V39H37V15Z",
  I: "M0 0H18V80H0Z",
};
function title(s) {
  if (s.id !== 5 || s.title !== "Neon Ronin") {
    if (s.title.length > 18)
      return `<h1 class="longTitle" tabindex="-1">${s.title}</h1>`;
    const [first, ...rest] = s.title.split(" "),
      second = rest.join(" ");
    return `<h1 tabindex="-1" class="lettering type${s.id}" aria-label="${s.title}"><svg class="word" aria-hidden="true" viewBox="0 0 620 94"><text x="3" y="78" textLength="598" lengthAdjust="spacingAndGlyphs">${first}<tspan> ${second || ""}</tspan></text></svg></h1>`;
  }
  let x = 0;
  return (
    '<h1 tabindex="-1" aria-label="Neon Ronin"><svg class="word" viewBox="0 0 555 84"><g transform="translate(15 2) skewX(-10)">' +
    [..."NEON RONIN"]
      .map((l, i) => {
        let a = x;
        x += l === " " ? 19 : l === "I" ? 24 : 62;
        return l === " "
          ? ""
          : '<path transform="translate(' +
              a +
              ')" fill-rule="evenodd" fill="' +
              (i < 4 ? "white" : "#ff303e") +
              '" d="' +
              letters[l] +
              '"/>';
      })
      .join("") +
    "</g></svg></h1>"
  );
}
const nav = () =>
  pages
    .map(
      (p) =>
        '<button data-act="' +
        p +
        '" ' +
        (page === p ? 'aria-current="page"' : "") +
        ">" +
        p +
        "</button>",
    )
    .join("");
const logo =
  '<button class="logo" data-act="Home" aria-label="Aniwhere home"><svg viewBox="0 0 48 40" aria-hidden="true"><path fill="#ff3446" d="M0 37 22 2H32L11 37Z M29 15 34 6 47 37H17L23 28H34Z"/></svg>Aniwhere</button>';
Object.assign(icons, {
  pause: "M7 4H9V20H7ZM15 4H17V20H15Z",
  audio: "M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18",
  silent: "M3 9H7L12 5V19L7 15H3ZM16 10L21 15M21 10L16 15",
  full: "M3 9V4H9M15 4H21V9M21 15V20H15M9 20H3V15",
  bookmark: "M6 3H18V21L12 17L6 21Z",
  clock: "M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 6V12L16 14",
  replay: "M4 11A8 8 0 1 1 6 18M4 5V11H10",
  film: "M3 4H21V20H3ZM7 4V20M17 4V20M3 9H7M3 15H7M17 9H21M17 15H21",
  up: "M5 12L12 5L19 12M12 5V20",
  sort: "M4 7H20M7 12H17M10 17H14",
});
Object.assign(icons, {
  home: "M3 10L12 3L21 10V21H15V14H9V21H3Z",
  grid: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z",
  person: "M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7M4 21A8 7 0 0 1 20 21",
});
const byId = (id) => catalog.find((s) => s.id === id);
const time = (t) => "0:" + String(Math.floor(t)).padStart(2, "0");
const wide = (id) =>
  [5, 2, 1, 3].includes(id) ? "pan pic" + id : "sheet wide crop" + id;
const altGenre = [
  "Supernatural",
  "Historical",
  "Cyberpunk",
  "Adventure",
  "Fantasy",
  "Sci-Fi",
  "Drama",
  "Mecha",
  "Drama",
  "Mystery",
  "Drama",
  "Adventure",
];
const save = (id) =>
  `<button class="save" data-act="save:${id}" aria-pressed="${saved.includes(id)}">${icon(saved.includes(id) ? "check" : "plus")}${saved.includes(id) ? "In My List" : "My List"}</button>`;
const play = (id) =>
  `<button class="primary" data-act="play:${id}">${icon("play")}${progress[id] ? "Resume " + time(progress[id]) : "Play Preview"}</button>`;
function hero() {
  const s = byId(featured[index]);
  const playable = s.id < 10;
  return `<section class="hero scene${s.id}" aria-label="Featured anime spotlight"><div class="back ${wide(s.id)}" ${art(s.id)}></div>
${playable && autoplay && !window.matchMedia?.("(prefers-reduced-motion:reduce)").matches ? '<canvas id="heroPreview" width="960" height="540" aria-hidden="true"></canvas><div id="promoHost" aria-hidden="true"></div><button data-act="stopHero" class="stopHero">Stop preview</button>' : ""}<div class="copy" aria-live="polite">
<div class="eyebrow"><i></i>Featured ${s.type}</div>${title(s)}
<div class="meta">${s.genre}<b></b>${altGenre[s.id]}${s.samples?.length ? `<a class="episodeJump" href="/title/${s.id}">Episode samples ${icon("right")}</a>` : `<span>${playable ? "15s preview" : "Upcoming"}</span>`}</div>
<p>${s.story}</p><div class="actions">${playable ? play(s.id) : `<button class="primary" data-act="detail:${s.id}">View details</button>`}${save(s.id)}${playable ? btn("detail:" + s.id, "About " + s.title, "info", "info") : ""}</div></div>
${featured.length > 1 ? `<div class="slide" role="group" aria-label="Select a featured title">${btn("prev", "Previous spotlight", "left", "round")}${featured.map((id, j) => `<button aria-label="Show ${byId(id).title}" title="${byId(id).title}" data-act="slide:${j}" aria-pressed="${index === j}" class="thumb"><i class="${wide(id)}" ${art(id)}></i><span aria-hidden="true">0${j + 1}</span></button>`).join("")}${btn("next", "Next spotlight", "right", "round")}</div>` : ""}</section>`;
}
const controls = { icon, art, wide, save, play, time,
  history: () => viewer?.history?.(profile) ?? [],
};
function row(name, items, dest = "", mode = "poster") {
  if (!items.length) return "";
  return rail(
    name,
    mode,
    items
      .map((s, i) =>
        animeCard(
          s,
          mode,
          name === "Top 10 Trending" ? i + 1 : 0,
          progress[s.id] || 0,
          saved.includes(s.id),
          controls,
        ),
      )
      .join(""),
    dest,
    icon,
  );
}
const hasEpisode = (id, completed) => controls.history().some(e =>
  e.titleId === id && e.completed === completed && (completed || e.position > 0));
const inTab = (id) =>
  listTab === "Watching"
    ? Boolean(progress[id]) || hasEpisode(id, false)
    : listTab === "Completed"
      ? finished.includes(id) || hasEpisode(id, true)
      : listTab === "Planned"
        ? saved.includes(id) && !progress[id] && !finished.includes(id) && !hasEpisode(id, true) && !hasEpisode(id, false)
        : saved.includes(id);
function episodeHistory() {
  const entries = controls.history();
  const active = entries.filter(e => !e.completed && e.position > 0 && byId(e.titleId)?.samples?.some(item => item.key === e.key) &&
    /^[a-z0-9-]+$/.test(e.key));
  if (!active.length) return "";
  return `<section class="row episodeHistory"><div class="rowhead"><h2>${icon("clock")}Continue Watching</h2></div>
    <div class="episodeShelf">${active.map(e => `<article>
      <a href="/watch/${e.key}"><i class="${wide(e.titleId)}" ${art(e.titleId)}></i>
        <strong>${byId(e.titleId).title} · S${Number(e.season)} E${Number(e.number)}</strong>
        ${escapeText(e.name)}
        <progress aria-label="Episode progress" value="${Number(e.position)}" max="${Number(e.duration)}"></progress>
        <b>${icon("play")} Resume at ${time(e.position)}</b>
      </a><a href="/watch/${e.key}?start=0">Start Over</a>
    </article>`).join("")}</div></section>`;
}
function homeSections(watching) {
  const genres = [...new Set(catalog.map((s) => s.genre))];
  const eligible = catalog.filter((s) => s.id < 10);
  const interests = new Set(
    catalog
      .filter(
        (s) =>
          saved.includes(s.id) || progress[s.id] || finished.includes(s.id),
      )
      .map((s) => s.genre),
  );
  const selected = read("favoriteGenre", "");
  const candidates = eligible.filter(
    (s) => !progress[s.id] && !finished.includes(s.id) && !saved.includes(s.id),
  );
  const picks = candidates.filter((s) =>
    selected ? s.genre === selected : interests.has(s.genre),
  );
  const recommendations = "Personalized Recommendations";
  const genreSelection = genres
    .map(
      (g) =>
        `<button aria-pressed="${g === selected}" data-act="prefer:${g}">${g}</button>`,
    )
    .join("");
  const fallback = candidates.length ? candidates : eligible.filter((s) => !progress[s.id]);
  const suggestions = picks.length ? picks : fallback;
  const pickControls = `<div class="choice"><span>${picks.length
    ? selected ? "Showing " + escapeText(selected) : "Based on your list and viewing history"
    : !selected && !interests.size ? "Start here or choose a favorite genre"
    : candidates.length ? "No new matches. Explore other genres" : "Revisit these previews"}</span>
  <div class="filters">${genreSelection}${selected ? '<button data-act="prefer:">Reset</button>' : ""}</div></div>`;
  const fromIds = (ids) => ids.map(byId).filter(Boolean);
  const genresRow =
    '<section class="row discover"><div class="rowhead"><h2>' +
    icon("grid") +
    'Browse by Genre</h2></div><div class="genres">' +
    genres
      .map(
        (g) =>
          `<button data-act="browseGenre:${g}"><i class="sheet" ${art(catalog.find((s) => s.genre === g).id)}></i>${g}${icon("right")}</button>`,
      )
      .join("") +
    "</div></section>";
  return [
    episodeHistory(),
    row(viewer?.signedIn ? "Continue Previews" : "Continue Watching", watching, "", "resume"),
    row("Top 10 Trending", eligible.slice(0, 10), "Browse"),
    row("Latest Episodes", fromIds([5, 2, 0, 8]), "", "recent"),
    row("Popular This Season", fromIds([9, 4, 3]), "", "seasonal"),
    genresRow,
    row(
      "Anime Movies",
      eligible.filter((s) => s.type === "Movie"),
      "Movies",
      "cinema",
    ),
    row(
      "Upcoming Releases",
      catalog.filter((s) => s.id >= 10),
      "",
      "upcoming",
    ),
    '<section class="row recommendations"><div class="rowhead"><h2>' +
      icon("bookmark") +
      recommendations +
      "</h2></div>" +
      pickControls +
      (suggestions.length
        ? row("", suggestions.slice(0, 3), "", "picks")
        : '<button data-act="My List">Continue from My List</button>') +
      "</section>",
  ].join("");
}
function toast(message, callback) {
  clearTimeout(toastTimer);
  undo = callback;
  const box = $("#feedback");
  if (!box) return;
  if (dialog.open) dialog.append(box);
  box.innerHTML =
    message + (callback ? '<button data-act="undo">Undo</button>' : "");
  box.hidden = false;
  toastTimer = setTimeout(() => {
    box.hidden = true;
    undo = null;
  }, 5500);
}
function clearNotice() {
  clearTimeout(toastTimer);
  undo = null;
  const box = $("#feedback");
  if (box) box.hidden = true;
  dialog.querySelector?.("#feedback")?.remove();
}
function remember(id) {
  recent = [id, ...recent.filter((x) => x !== id)].slice(0, 5);
  write("recent", recent);
}
function searchSuggestions() {
  return (
    '<div class="suggestions"><h2>' +
    (recent.length ? "Recently opened" : "Popular previews") +
    "</h2>" +
    (recent.length
      ? '<button data-act="clearRecent">Clear history</button>'
      : "") +
    '<div class="arrivals">' +
    (recent.length ? recent : [5, 2, 1, 0])
      .map(byId)
      .filter(Boolean)
      .map(mini)
      .join("") +
    "</div></div>"
  );
}
let order = "Featured";
function matchingEpisodes(s) {
  const term = query.trim().toLowerCase();
  if (page !== "Search" || !term) return [];
  return (s.samples ?? []).filter(({key, season, number}) =>
    /^[a-z0-9-]+$/.test(key) && s.seasons?.[season-1]?.[number-1]?.toLowerCase().includes(term));
}
function filtered() {
  return catalog.filter(
    (s) =>
      (page !== "Movies" || s.type === "Movie") &&
      (page !== "My List" || inTab(s.id)) &&
      (genre === "All" || s.genre === genre) &&
      ([s.title, s.genre, altGenre[s.id], s.type].some((value) =>
        value.toLowerCase().includes(escapeText(query.trim()).toLowerCase()),
      ) || matchingEpisodes(s).length > 0),
  );
}
function results() {
  if (page === "Search" && !query.trim() && genre === "All")
    return searchSuggestions();
  const items = filtered();
  if (order === "A–Z") items.sort((a, b) => a.title.localeCompare(b.title));
  if (order === "Z–A") items.sort((a, b) => b.title.localeCompare(a.title));
  if (items.length) {
    const matches = items.flatMap(s => matchingEpisodes(s).map(({key, season, number}) =>
      `<a class="sampleLink" href="/watch/${key}">${s.title} · S${season} E${number} · ${escapeText(s.seasons[season-1][number-1])} · Sample</a>`));
    return (matches.length ? `<div class="episodeMatches">${matches.join("")}</div>` : "") +
      row("", items, "", page === "Movies" ? "cinema" : "poster");
  }
  const empty = page === "My List" && genre === "All";
  return `<section class="empty">${icon(empty ? "bookmark" : "search")}<h2>${empty ? (listTab === "Saved" ? "Your list is empty" : "Nothing here yet") : "No matching titles"}</h2><p>${empty ? { Watching: "Start an episode or preview to continue it here.", Completed: "Finish an episode or preview to add it here.", Planned: "Save a title you haven’t started yet." }[listTab] || "Choose a title and select My List to keep it here." : "Try another title or clear the filters."}</p><button class="primary" data-act="${empty ? "Browse" : "reset"}">${empty ? "Browse titles" : "Clear filters"}</button></section>`;
}
function library() {
  const options = [
    "All",
    ...new Set(
      catalog
        .filter(
          (s) =>
            (page !== "Movies" || s.type === "Movie") &&
            (page !== "My List" || inTab(s.id)),
        )
        .map((s) => s.genre),
    ),
  ];
  return `<div class="library ${page === "Search" ? "searchPage" : ""}"><div class="libraryHead"><h1 tabindex="-1">${page}</h1><label>${icon("sort")}<select aria-label="Sort titles">${["Featured", "A–Z", "Z–A"].map((o) => "<option " + (order === o ? "selected" : "") + ">" + o + "</option>").join("")}</select></label></div>
${page === "My List" ? listTabs(listTab) : ""}
${page === "Search" ? '<button class="exitSearch" data-act="exitSearch">' + icon("close") + 'Close</button><label class="searchBox">' + icon("search") + '<input type="search" placeholder="Search titles, episodes or genres" aria-label="Search anime titles"><span class="keyHelp">Arrow keys to browse &nbsp; Enter to open</span></label>' : ""}
${options.length > 1 ? `<div class="filters" aria-label="Genre">${options.map((g) => '<button aria-pressed="' + (genre === g) + '" data-act="genre:' + g + '">' + g + "</button>").join("")}</div>` : ""}
<span class="sr" role="status" id="status">${filtered().length} titles</span><div id="results">${results()}</div></div>`;
}
function syncHeader() {
  $("header")?.classList?.toggle("scrolled", window.scrollY > 24);
}
window.addEventListener?.("scroll", syncHeader, { passive: true });
window.addEventListener?.("resize", () => {
  for (const r of root.querySelectorAll(".shelf .rail")) r.onscroll?.();
});
function render(navigating = false) {
  const rails = [
    ".picks .rail",
    ".recent .rail",
    ".resume .rail",
    ".poster .rail",
    ".cinema .rail",
    ".filters",
  ];
  const offsets = rails.map((q) => (navigating ? 0 : $(q)?.scrollLeft || 0));
  const watching = catalog.filter((s) => progress[s.id])
    .sort((a, b) => (lastPlayed[b.id] || 0) - (lastPlayed[a.id] || 0));
  clearNotice();
  root.innerHTML = `<header>${btn("menu", "Navigation", "menu", "mobile")}${logo}<nav>${nav()}</nav><aside><button class="findTitle" data-act="Search" aria-label="Search" aria-keyshortcuts="/ Control+k Meta+k">${icon("search")}<span>Search</span><kbd>/</kbd></button>${btn("news", "New arrivals", "bell", "bell" + (read("seen", false) ? " seen" : ""))}<button class="profile" aria-label="Profile" data-act="profile"><i class="sheet" ${art(avatars[profile])}></i>${icon("down")}</button></aside></header>
<main>${
    page === "Home"
      ? hero() + '<div class="home">' + homeSections(watching) + "</div>"
      : library()
  }</main>
${mobileNavigation(page, icon)}<div id="feedback" role="status" hidden></div><footer>${logo}<span>Original anime previews</span><button data-act="top">Back to top ${icon("up")}</button></footer>`;
  rails.forEach((q, i) => {
    const el = $(q);
    if (el) el.scrollLeft = offsets[i];
  });
  for (const r of root.querySelectorAll?.(".shelf .rail") || []) {
    const arrows = r.parentElement.querySelector(".railNav");
    if (!arrows) continue;
    const update = () => {
      arrows.hidden = r.scrollWidth <= r.clientWidth + 1;
      arrows.firstElementChild.disabled = r.scrollLeft < 1;
      arrows.lastElementChild.disabled =
        r.scrollLeft + r.clientWidth >= r.scrollWidth - 1;
    };
    r.onscroll = update;
    update();
  }
  if (navigating && page !== "Search")
    $("main h1")?.focus({ preventScroll: true });
  if (page === "Search") {
    const field = $("input");
    field.value = query;
    field.oninput = (e) => {
      query = e.target.value;
      $("#results").innerHTML = results();
      $("#status").textContent = filtered().length + " titles";
    };
    field.onkeydown = (e) => {
      const first = $("#results .sampleLink") || $('#results button[data-act^="detail"]');
      if (e.key === "Enter") first?.click();
      if (e.key === "ArrowDown") {
        first?.focus();
        e.preventDefault();
      }
    };
    if (navigating) field.focus();
  }
  bindHero();
  syncHeader();
  if (navigating) announce("page", $("main"));
  if (page !== "Home")
    $("select").onchange = (e) => {
      order = e.target.value;
      $("#results").innerHTML = results();
    };
}
const dialog = document.createElement("dialog");
document.body.append(dialog);
function modal(html, cls = "", label = "Aniwhere") {
  if (dialog.querySelector?.("#feedback"))
    root.append(dialog.querySelector("#feedback"));
  stopPromo();
  dialog.className = cls;
  dialog.setAttribute("aria-label", label);
  dialog.innerHTML = btn("close", "Close", "close", "close") + html;
  dialog.scrollTop = 0;
  if (!dialog.open) dialog.showModal();
  else $("dialog .close").focus({ preventScroll: true });
}
function mini(s) {
  return `<button data-act="detail:${s.id}"><i class="sheet" ${art(s.id)}></i><span>${s.title}<small>${s.type} · ${s.genre}</small></span>${icon("right")}</button>`;
}
function cardOptions(id) {
  const s = byId(id);
  modal(`<article><h2>${s.title}</h2><p>${s.story}</p>
    <div class="actions">${id < 10 ? play(id) : ""}${save(id)}</div>
    <button class="moreInfo" data-act="detail:${id}">View details ${icon("right")}</button></article>`,
    "cardOptions", s.title + " actions");
}
let selectedSeason = {};
function details(id) {
  const s = byId(id),
    related = catalog
      .filter((o) => o.id !== id)
      .sort((a, b) => Number(b.genre === s.genre) - Number(a.genre === s.genre))
      .slice(0, 2);
  modal(
    titlePage(s, [s.genre, altGenre[id]], related.map(mini).join(""), controls,
      progress[id], finished.includes(id), selectedSeason[id]),
    "detail",
    s.title,
  );
  announce("page", $(".detail article"));
  const season = $("#season");
  if (season)
    $("#guide").onchange = (e) => {
      if (e.target.id === "season") {
        selectedSeason[id] = Number(e.target.value);
        $("#guide").innerHTML = episodeGuide(id, selectedSeason[id], controls.history());
        $("#season").focus({ preventScroll: true });
      }
    };
}
let restoreAction, openerId, dispose;
let previewAfterProfile = false;
let previousPage = "Home",
  returnScroll = 0;
function announce(kind, detail) {
  if (typeof window.dispatchEvent === "function")
    window.dispatchEvent(new CustomEvent("ani:" + kind, { detail }));
}
function stopPromo() {
  cancelAnimationFrame(heroTimer);
  announce("promo", null);
  const preview = $("#heroPreview");
  if (preview) preview.hidden = true;
  const stop = $(".stopHero");
  if (stop) stop.hidden = true;
}
window
  .matchMedia?.("(prefers-reduced-motion: reduce)")
  ?.addEventListener?.("change", (event) => {
    if (event.matches) stopPromo();
  });
function bindHero() {
  announce("promo", null);
  cancelAnimationFrame(heroTimer);
  if (page !== "Home") return;
  if (dialog.open) return stopPromo();
  const section = $(".hero");
  if (!section) return;
  let x = 0,
    y = 0;
  section.ontouchstart = (e) => {
    x = e.touches[0].clientX;
    y = e.touches[0].clientY;
  };
  section.ontouchend = (e) => {
    const dx = e.changedTouches[0].clientX - x;
    if (
      Math.abs(dx) > 60 &&
      Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - y) * 2
    )
      $('[data-act="' + (dx > 0 ? "prev" : "next") + '"]')?.click();
  };
  if (
    !autoplay ||
    window.matchMedia?.("(prefers-reduced-motion:reduce)").matches
  )
    return;
  const canvas = $("#heroPreview");
  if (!canvas) return;
  const start = performance.now(),
    i = featured[index],
    g = canvas.getContext("2d");
  backdrop(i);
  const host = $("#promoHost");
  if (host)
    announce("promo", {
      host,
      id: i,
      name: byId(i).title,
      accent: ["#fb3451", "#d854ff", "#ff9944", "#55eac1"][index],
    });
  canvas.hidden = false;
  function loop(now) {
    const t = (now - start) / 1000;
    if (t >= 15 || dialog.open) {
      stopPromo();
      return;
    }
    if (!$("#promoHost")?.childElementCount)
      paint(
        g,
        i,
        byId(i).title,
        ["#fb3451", "#d854ff", "#ff9944", "#55eac1"][index],
        t,
      );
    heroTimer = requestAnimationFrame(loop);
  }
  heroTimer = requestAnimationFrame(loop);
}
function followingPreview(current) {
  const eligible = catalog.filter(({ id }) =>
    id !== current && id < 10 && !finished.includes(id) && !progress[id]);
  return eligible.find(({ id }) => saved.includes(id)) ||
    eligible.find(({ genre }) => genre === byId(current).genre) ||
    eligible[0];
}
function watch(i, restart = false, startMuted = false) {
  if (i >= 10) {
    details(i);
    return;
  }
  const next = followingPreview(i);
  backdrop(i);
  const name = catalog.find((item) => item.id === i).title,
    accent = [
      "#23bcff",
      "#ff9237",
      "#df43ff",
      "#21d6aa",
      "#3a94ff",
      "#ff2516",
      "#ff86a8",
      "#efc432",
      "#00cded",
      "#d93857",
    ][i];
  modal(
    `<section class="screen"><div class="caption"><button data-act="about:${i}" aria-label="View details for ${name}">${icon("left")}<strong>${name}</strong></button><small>Preview</small><button id="preferences" aria-expanded="false" aria-controls="playPanel" aria-label="Playback settings">${icon("sliders")}</button></div>
<section id="playPanel" aria-label="Playback settings" hidden>
<div class="panelHead"><h3>Playback</h3><button id="dismissPanel" aria-label="Close settings">${icon("close")}</button></div>
<label>Speed<select id="speedChoice">${[0.5, 1, 1.5, 2].map((n) => `<option value="${n}">${n}×</option>`).join("")}</select></label>
<label>Captions<select id="captionChoice"><option value="off">Off</option><option value="standard">Standard</option><option value="large">Large</option><option value="contrast">High contrast</option></select></label>
<h4>Jump to scene</h4>
${[[0, "Opening"], ...([1, 2, 3, 5].includes(i) ? [[3, "Character reveal"]] : []), [8, "Title sequence"]].map(([at, label]) => `<button class="chapterJump" data-at="${at}">${label} <span>${time(at)}</span></button>`).join("")}
${episodeGuide(i) ? `<details class="panelGuide"><summary>Episode guide</summary><div id="panelEpisodes">${episodeGuide(i, selectedSeason[i], controls.history())}</div></details>` : ""}
<details><summary>Keyboard shortcuts</summary><p>K · Play or pause<br>← / → · Seek 5 seconds<br>C · Captions<br>M · Mute<br>F · Fullscreen</p></details>
</section>
<div class="stage"><div class="still ${wide(i)}" ${art(i)}></div><canvas width="960" height="540" aria-label="${name} animated preview"></canvas>${i === 5 ? '<video id="promoFilm" muted playsinline preload="metadata" aria-label="Neon Ronin preview" hidden></video><span id="mediaState" role="status" hidden></span>' : ""}<span class="sub" hidden></span><span class="seekFlash" role="status" hidden></span><button id="motion" hidden>Play animation</button><button class="centerPlay" aria-label="Play">${icon("play")}</button>
${next ? `<section class="upNext" hidden aria-label="Next preview">
  <i class="${wide(next.id)}" ${art(next.id)} aria-hidden="true"></i>
  <div><small>Up next${saved.includes(next.id) ? " from My List" : ""} <span id="countdown"></span></small>
  <strong>${next.title}</strong></div>
  <button class="primary" id="nextPreview">${icon("play")} Play next</button>
  <button id="cancelNext">Dismiss</button>
</section>` : ""}
</div>
<div class="controls"><div class="scrubPreview" hidden><canvas id="framePreview" width="240" height="135"></canvas><span></span></div><input type="range" min="0" max="15" step=".05" aria-label="Seek"><div class="bar"><button id="pause" aria-label="Pause">${icon("pause")}</button>
<button id="back5" aria-label="Back five seconds">${icon("replay")}<b>5</b></button><button id="ahead5" aria-label="Forward five seconds">${icon("replay")}<b>5</b></button>
<button id="sound" aria-label="Mute">${icon("audio")}</button><input id="gain" type="range" aria-label="Volume" min="0" max="1" step=".05"><output aria-live="off"></output><button id="cc" aria-label="Captions">CC</button><button id="rate" aria-label="Playback speed 1×">1×</button><button id="full" aria-label="Fullscreen">${icon("full")}</button></div></div></section>`,
    "player",
    name + " preview",
  );
  $("#pause").focus({ preventScroll: true });
  const screen = $(".screen");
  const motionPreference = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  );
  let quiet = motionPreference?.matches ?? false;
  function motionChanged(event) {
    quiet = event.matches;
    if (quiet) stopCountdown();
    $("#motion").hidden = !quiet;
    syncButtons();
    if (paused) draw(performance.now());
  }
  motionPreference?.addEventListener?.("change", motionChanged);
  const panel = $("#playPanel");
  panel.hidden = true;
  let rate = 1;
  let captionStyle = read("captionStyle", "standard");
  if (!["standard", "large", "contrast"].includes(captionStyle)) captionStyle = "standard";
  const c = $(".stage canvas"),
    g = c.getContext("2d"),
    bar = $(".controls input"),
    audio = window.AudioContext ? new AudioContext() : null;
  let t = restart ? 0 : progress[i] || 0,
    paused = false,
    last = performance.now(),
    frame,
    muted = startMuted,
    note = -1;
  // The packaged short is silent. Its media clock drives the same score,
  // captions and controls as the remaining procedural previews.
  const video = i === 5 ? $("#promoFilm") : null;
  let native = !root.dataset.catalog && Boolean(video?.canPlayType);
  let buffering = native, loadTimer, playAttempt = 0;
  function syncAudio() {
    if (!audio || disposed || audio.state === "closed") return;
    const silent = paused || muted || (native && buffering);
    const transition = silent ? audio.suspend() : audio.resume();
    transition.catch(error => {
      // Closing a player can reject an in-flight suspend or resume.
      if (!disposed && audio.state !== "closed") throw error;
    });
  }
  let hls = native && !root.dataset.promo &&
    Boolean(video.canPlayType("application/vnd.apple.mpegurl"));
  function mediaStatus(message) {
    const status = $("#mediaState");
    status.hidden = !message;
    status.textContent = message;
  }
  function releaseFilm() {
    if (!native) return;
    native = false;
    ++playAttempt;
    clearTimeout(loadTimer);
    video.onloadedmetadata = video.onplaying = video.onwaiting =
      video.onpause = video.onended = video.onerror = null;
    video.pause();
    video.removeAttribute("src");
    video.load();
    video.hidden = true;
  }
  function recoverFilm() {
    if (!native || disposed) return;
    if (hls) {
      hls = false;
      loadFilm();
      return;
    }
    releaseFilm();
    last = performance.now();
    syncAudio();
    mediaStatus("Video unavailable. Using the animated preview.");
    loadTimer = setTimeout(() => mediaStatus(""), 3500);
    if (paused) draw(last);
  }
  function waitForFilm() {
    buffering = true;
    syncAudio();
    mediaStatus("Loading preview…");
    clearTimeout(loadTimer);
    loadTimer = setTimeout(recoverFilm, 9000);
  }
  function playFilm() {
    const attempt = ++playAttempt;
    video.play().catch((error) => {
      if (attempt !== playAttempt || disposed || paused || !native) return;
      if (error.name === "NotAllowedError") {
        toggle();
        mediaStatus("Press play to start");
      } else recoverFilm();
    });
  }
  function loadFilm() {
    ++playAttempt;
    waitForFilm();
    video.onloadedmetadata = () => {
      video.currentTime = t;
      video.playbackRate = rate;
      if (!paused) playFilm();
      else {
        clearTimeout(loadTimer);
        mediaStatus("");
        video.hidden = false;
      }
    };
    video.onwaiting = () => { if (!paused) waitForFilm(); };
    video.onplaying = () => {
      clearTimeout(loadTimer);
      buffering = false;
      video.hidden = false;
      mediaStatus("");
      syncAudio();
    };
    video.onpause = () => {
      if (!paused && !video.ended && !buffering && !disposed) toggle();
    };
    video.onended = () => {
      if (paused || disposed) return;
      cancelAnimationFrame(frame);
      draw(performance.now());
    };
    video.onerror = recoverFilm;
    video.src = root.dataset.promo ||
      (hls ? "/media/neon-ronin.m3u8" : "/media/neon-ronin.mp4");
  }
  const endCard = next && $(".upNext");
  let countdownTimer, disposed = false, lastCheckpoint = t;
  function stopCountdown() {
    clearTimeout(countdownTimer);
    if (!endCard) return;
    $("#countdown").textContent = "";
    $("#cancelNext").textContent = "Dismiss";
  }
  function dismissNext() {
    stopCountdown();
    if (endCard) endCard.hidden = true;
  }
  function advance() {
    if (!next || disposed || !dialog.open || endCard.hidden) return;
    const expanded = dialog.className.includes("theater") || document.fullscreenElement === screen;
    dispose();
    watch(next.id, false, muted);
    if (expanded) dialog.className = "player theater";
  }
  function offerNext() {
    if (!endCard) return;
    endCard.hidden = false;
    if (!autoNext || quiet || motionPreference?.matches || document.hidden) return;
    let seconds = 8;
    $("#cancelNext").textContent = "Cancel";
    function count() {
      if (disposed || endCard.hidden || !dialog.open) return;
      if (document.hidden || !panel.hidden) return stopCountdown();
      if (!seconds) return advance();
      $("#countdown").textContent = "in " + seconds-- + "s";
      countdownTimer = setTimeout(count, 1000);
    }
    count();
  }
  if (endCard) {
    endCard.hidden = true;
    $("#nextPreview").onclick = advance;
    $("#cancelNext").onclick = () => {
      dismissNext();
      $(".centerPlay").focus({ preventScroll: true });
    };
  }
  function checkpoint() {
    if (t <= 0 || t >= 15 || progress[i] === t) return;
    lastCheckpoint = progress[i] = t;
    lastPlayed[i] = Date.now();
    write("lastPlayed", lastPlayed);
    if (finished.includes(i)) {
      finished = finished.filter((id) => id !== i);
      write("finished", finished);
    }
    write("progress", progress);
  }
  function background() {
    if (disposed) return;
    stopCountdown();
    if (!paused) toggle();
    checkpoint();
  }
  function visibility() {
    if (document.hidden) background();
  }
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener?.("pagehide", background);
  $("#motion").hidden = !quiet;
  $("#motion").onclick = () => {
    quiet = false;
    $("#motion").hidden = true;
    seek(0);
    if (paused) toggle();
    else syncButtons();
    $("#pause").focus({ preventScroll: true });
  };
  let volume = read("volume", 0.65),
    idle;
  const level = $("#gain");
  level.value = volume;
  function showControls() {
    clearTimeout(idle);
    screen.classList?.remove("idle");
    if (!quiet && !paused && panel.hidden)
      idle = setTimeout(() => {
        if (
          !paused &&
          !screen.matches?.(
            ":focus-visible, :has(:focus-visible), :has(.controls:hover)",
          )
        )
          screen.classList?.add("idle");
      }, 2900);
  }
  screen.onpointermove = screen.onpointerdown = screen.onfocusin = showControls;
  const tip = $(".scrubPreview"),
    preview = $("#framePreview").getContext("2d");
  bar.onpointermove = (e) => {
    const box = bar.getBoundingClientRect(),
      fraction = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    tip.hidden = false;
    tip.style.left =
      Math.min(box.width - 68, Math.max(68, fraction * box.width)) + "px";
    preview.save();
    preview.scale(0.25, 0.25);
    paint(preview, i, name, accent, 15 * fraction);
    preview.restore();
    $(".scrubPreview span").textContent = time(15 * fraction);
  };
  bar.onpointerleave = bar.onpointercancel = () => (tip.hidden = true);
  let cue = -1;
  function updateCC() {
    cue = t >= 15 ? 2 : t < 8 ? 0 : 1;
    $("#cc").setAttribute("aria-pressed", String(captions));
    $("#captionChoice").value = captions ? captionStyle : "off";
    $(".sub").className = "sub " + captionStyle;
    $(".sub").hidden = !captions || t >= 15;
    $(".sub").textContent =
      t >= 15 ? "" : t < 8 ? "[Soft electronic music]" : "[Music fades]";
  }
  $("#cc").onclick = () => {
    captions = !captions;
    write("captions", captions);
    updateCC();
  };
  updateCC();
  level.oninput = () => {
    volume = Number(level.value);
    write("volume", volume);
    if (muted && volume) $("#sound").click();
  };
  function syncButtons() {
    showControls();
    $(".stage").className =
      "stage" +
      (paused ? " paused" : "") +
      (t >= 15 ? " ended" : "") +
      (quiet ? " quiet" : "");
    $("#pause").innerHTML = icon(
      paused ? (t === 15 ? "replay" : "play") : "pause",
    );
    $(".centerPlay").innerHTML = icon(t === 15 ? "replay" : "play");
    $(".centerPlay").setAttribute("aria-label", t === 15 ? "Replay" : "Play");

    $("#pause").setAttribute(
      "aria-label",
      paused ? (t === 15 ? "Replay" : "Play") : "Pause",
    );
  }
  function toggle() {
    const fromOverlay = document.activeElement === $(".centerPlay");
    if (t >= 15 && paused) {
      dismissNext();
      t = 0;
      if (native) video.currentTime = 0;
    }
    paused = !paused;
    if (native) {
      if (paused) {
        ++playAttempt;
        video.pause();
        clearTimeout(loadTimer);
        mediaStatus("");
      } else {
        if (buffering) waitForFilm();
        playFilm();
      }
    }
    syncButtons();
    if (!paused) {
      if (fromOverlay) $("#pause").focus({ preventScroll: true });
      last = performance.now();
      frame = requestAnimationFrame(draw);
    } else cancelAnimationFrame(frame);
    if (paused) checkpoint();
    syncAudio();
  }
  function draw(now) {
    if (disposed) return;
    if (!paused) {
      if (!native) t = Math.min(15, t + (rate * (now - last)) / 1000);
      else if (video.ended) t = 15;
      else if (!buffering && !video.seeking) t = Math.min(14.999, video.currentTime);
    }
    last = now;
    if (Math.abs(t - lastCheckpoint) >= 3) checkpoint();
    if (t === 15 && !paused) {
      toggle();
      delete progress[i];
      finished = [i, ...finished.filter((x) => x !== i)];
      write("finished", finished);
      write("progress", progress);
      offerNext();
    }
    if (!paused && (!native || !buffering) && !muted && audio && Math.floor(t * 2) !== note) {
      note = Math.floor(t * 2);
      const osc = audio.createOscillator(),
        amp = audio.createGain(),
        at = audio.currentTime;
      osc.frequency.value =
        (110 + 4 * i) * [1, 2, 3, 4, 2.38, 3, 1.5, 2][note % 8];
      osc.connect(amp).connect(audio.destination);
      amp.gain.value = 0;
      amp.gain.linearRampToValueAtTime(
        Math.max(0.0001, volume * 0.09),
        at + 0.04,
      );
      amp.gain.exponentialRampToValueAtTime(0.0001, at + 1.3);
      osc.start();
      osc.stop(at + 1.4);
    }
    if (captions && cue !== (t >= 15 ? 2 : t < 8 ? 0 : 1)) updateCC();
    bar.value = t;
    bar.style?.setProperty("--at", (t / 15) * 100 + "%");
    bar.setAttribute("aria-valuetext", time(t) + " of 0:15");
    $("output").textContent =
      "0:" + String(Math.floor(t)).padStart(2, "0") + " / 0:15";
    if (paused && t === 15) return;
    if (quiet) {
      if (!paused) frame = requestAnimationFrame(draw);
      return;
    }
    if (!native || video.hidden) paint(g, i, name, accent, t);
    if (!paused) frame = requestAnimationFrame(draw);
  }
  $("#pause").onclick = toggle;
  const overlay = $(".centerPlay");
  let tapTimer, tapSide, flashTimer;
  function tap(event) {
    if (event?.pointerType !== "touch" || t >= 15) {
      toggle();
      return;
    }
    const box = c.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const side = x < 0.36 ? -1 : x > 0.64 ? 1 : 0;
    clearTimeout(tapTimer);
    if (side && tapSide === side) {
      tapSide = 0;
      seek(t + 5 * side);
      const flash = $(".seekFlash");
      flash.textContent = side > 0 ? "+5s" : "−5s";
      flash.className = "seekFlash " + (side > 0 ? "forward" : "back");
      flash.hidden = false;
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => (flash.hidden = true), 550);
    } else if (side) {
      tapSide = side;
      tapTimer = setTimeout(() => {
        tapSide = 0;
        toggle();
      }, 270);
    } else {
      tapSide = 0;
      toggle();
    }
  }
  c.onclick = overlay.onclick = tap;
  if (native) video.onclick = tap;
  function seek(value) {
    dismissNext();
    t = Math.max(0, Math.min(15, value));
    if (native && video.readyState) video.currentTime = t;
    if (t === 0 && progress[i]) {
      delete progress[i];
      write("progress", progress);
    }
    checkpoint();
    if (paused) {
      syncButtons();
      draw(performance.now());
    }
  }
  $("#back5").onclick = () => seek(t - 5);
  $("#ahead5").onclick = () => seek(t + 5);
  function setRate(value) {
    rate = value;
    if (native) video.playbackRate = rate;
    $("#speedChoice").value = String(rate);
    $("#rate").textContent = rate + "×";
    $("#rate").setAttribute("aria-label", "Playback speed " + rate + "×");
  };
  setRate(rate);
  $("#rate").onclick = () => setRate(rate === 1 ? 1.5 : rate === 1.5 ? 2 : rate === 2 ? 0.5 : 1);
  $("#speedChoice").onchange = (e) => setRate(Number(e.target.value));
  $("#captionChoice").onchange = (e) => {
    captions = e.target.value !== "off";
    if (captions) captionStyle = e.target.value;
    write("captionStyle", captionStyle);
    write("captions", captions);
    updateCC();
  };
  let resumeAfterPanel = false;
  const panelButton = $("#preferences");
  $(".seekFlash").hidden = true;
  function settings(open) {
    panel.hidden = !open;
    panelButton.setAttribute("aria-expanded", String(open));
    for (const selector of [".stage", ".controls", ".caption", ".player .close"])
      $(selector).inert = open;
    if (open) {
      stopCountdown();
      clearTimeout(tapTimer);
      tapSide = 0;
      resumeAfterPanel = !paused;
      if (!paused) toggle();
      $("#dismissPanel").focus();
    } else {
      if (resumeAfterPanel && paused) toggle();
      panelButton.focus({ preventScroll: true });
    }
    showControls();
  }
  panelButton.onclick = () => settings(true);
  $("#dismissPanel").onclick = () => settings(false);
  panel.onchange = (event) => {
    if (event.target.id !== "season") return;
    selectedSeason[i] = Number(event.target.value);
    $("#panelEpisodes").innerHTML = episodeGuide(i, selectedSeason[i], controls.history());
    $("#season").focus({ preventScroll: true });
  };
  panel.onclick = (event) => {
    const button = event.target.closest("[data-at]");
    if (!button) return;
    seek(Number(button.dataset.at));
    resumeAfterPanel = true;
    settings(false);
  };
  dialog.oncancel = (event) => {
    if (!panel.hidden) {
      event.preventDefault();
      settings(false);
    }
  };
  if (!audio) {
    $("#sound").hidden = true;
    level.hidden = true;
  }
  bar.oninput = () => {
    seek(Number(bar.value));
  };
  $("#sound").onclick = () => {
    muted = !muted;
    $("#sound").innerHTML = icon(muted ? "silent" : "audio");
    $("#sound").setAttribute("aria-label", muted ? "Unmute" : "Mute");
    level.disabled = muted;
    syncAudio();
  };
  if (muted) {
    $("#sound").innerHTML = icon("silent");
    $("#sound").setAttribute("aria-label", "Unmute");
    level.disabled = true;
  }
  const syncSize = () => {
    const expanded =
      document.fullscreenElement === screen ||
      dialog.className.includes("theater");
    $("#full").setAttribute(
      "aria-label",
      expanded
        ? "Exit expanded view"
        : document.fullscreenEnabled
          ? "Fullscreen"
          : "Theater mode",
    );
    $("#full").setAttribute("aria-pressed", String(expanded));
  };
  const full = async () => {
    if (document.fullscreenElement === screen) await document.exitFullscreen();
    else if (dialog.className.includes("theater")) dialog.className = "player";
    else if (document.fullscreenEnabled) {
      try {
        await screen.requestFullscreen();
      } catch {
        if (dialog.open) dialog.className = "player theater";
      }
    } else dialog.className = "player theater";
    syncSize();
  };
  syncButtons();
  syncSize();
  document.addEventListener("fullscreenchange", syncSize);
  $("#full").onclick = full;
  const key = (e) => {
    if (!panel.hidden) {
      if (e.key === "Escape") {
        e.preventDefault();
        settings(false);
      }
      return;
    }
    showControls();
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      !dialog.open ||
      e.target === bar ||
      e.target === level
    )
      return;
    if (
      e.key === "k" ||
      (e.code === "Space" && e.target.tagName !== "BUTTON")
    ) {
      e.preventDefault();
      toggle();
    }
    if (e.key === "c") $("#cc").click();
    if (e.key === "m") $("#sound").click();
    if (e.key === "f") full();
    if (e.target !== bar && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      seek(t + (e.key === "ArrowLeft" ? -5 : 5));
    }
  };
  document.addEventListener("keydown", key);
  if (native) loadFilm();
  frame = requestAnimationFrame(draw);
  dispose = () => {
    if (disposed) return;
    disposed = true;
    clearTimeout(loadTimer);
    releaseFilm();
    clearTimeout(countdownTimer);
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener?.("pagehide", background);
    dialog.oncancel = null;
    clearTimeout(tapTimer);
    clearTimeout(flashTimer);
    motionPreference?.removeEventListener?.("change", motionChanged);
    document.removeEventListener("fullscreenchange", syncSize);
    if (document.fullscreenElement === screen) document.exitFullscreen();
    cancelAnimationFrame(frame);
    clearTimeout(idle);
    if (audio && audio.state !== "closed") audio.close();
    document.removeEventListener("keydown", key);
    checkpoint();
    render();
  };
}
dialog.onclose = () => {
  if (dialog.open) return;
  if (dialog.querySelector?.("#feedback")) root.append($("#feedback"));
  dispose?.();
  dispose = null;
  dialog.className = "";
  dialog.innerHTML = "";
  if (previewAfterProfile) {
    previewAfterProfile = false;
    render();
  }
  if (restoreAction) {
    const target =
      (openerId && $("#" + openerId)) ||
      document.querySelector('#ani [data-act="' + restoreAction + '"]') ||
      $(".logo");
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    restoreAction = null;
  }
};
dialog.onclick = (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  }
};
document.addEventListener("click", (e) => {
  let el = e.target.closest("[data-act]");
  if (!el) return;
  let [a, arg] = el.dataset.act.split(":"),
    id = Number(arg);
  if (
    !dialog.open &&
    ["detail", "episodes", "play", "news", "profile", "menu", "options"].includes(a)
  ) {
    restoreAction = el.dataset.act;
    openerId = el.id;
  }
  if (a === "options") cardOptions(id);
  if (a === "episodes") {
    details(id);
    const select = $("#season");
    if (select?.options?.length) {
      select.selectedIndex = select.options.length - 1;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      $("#guide").scrollIntoView({ block: "start" });
    }
  }
  if (a === "prefer") {
    write("favoriteGenre", arg);
    render();
    const option =
      document.querySelector('[data-act="prefer:' + arg + '"]') ||
      $(".choice button");
    option?.focus({ preventScroll: true });
    $(".recommendations")?.scrollIntoView?.({ block: "nearest" });
  }
  if (a === "retry") location.reload();
  if (!catalog) return;
  if ([...pages, "Search"].includes(a)) {
    if (a === "Search" && page !== "Search") {
      previousPage = page;
      returnScroll = window.scrollY || 0;
    }
    if (a === "My List") listTab = "Saved";
    restoreAction = null;
    dialog.close();
    page = a;
    order = "Featured";
    genre = "All";
    query = "";
    render(true);
    scrollTo(0, 0);
  }
  if (a === "earlier" || a === "later") {
    const rail = $("." + arg + " .rail");
    const step =
      $("." + arg + " .card").offsetWidth +
      parseFloat(getComputedStyle(rail).columnGap);
    if (rail.scrollWidth <= rail.clientWidth) return;
    rail.scrollBy({
      left: (a === "later" ? 1 : -1) * step,
      behavior: window.matchMedia("(prefers-reduced-motion:reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  if (a === "about") {
    dispose?.();
    dispose = null;
    details(id);
  }
  if (a === "top") {
    scrollTo(0, 0);
    $(".logo").focus();
  }
  if (a === "reset") {
    genre = "All";
    query = "";
    render(true);
  }
  if (a === "close") dialog.close();
  if (a === "menu")
    modal(
      '<article class="links">' +
        nav() +
        '<button class="menuNews" data-act="news">New arrivals</button></article>',
    );
  if (a === "news") {
    write("seen", true);
    $(".bell").className = "bell seen";
    modal(
      '<article><h2>New arrivals</h2><div class="arrivals">' +
        [5, 0, 2].map(byId).filter(Boolean).map(mini).join("") +
        "</div></article>",
      "",
      "New arrivals",
    );
  }
  if (a === "profile") {
    modal(
      profilePanel(names, avatars, profile, art, autoplay, captions, autoNext),
      "",
      "Profiles and preferences",
    );
    viewer?.mount($(".profiles"));
    $("#autoplay").onchange = (e) => {
      autoplay = e.target.checked;
      previewAfterProfile = autoplay;
      write("autoplay", autoplay);
      render();
    };
    $("#autoNext").onchange = (e) => {
      autoNext = e.target.checked;
      write("autoNext", autoNext);
    };
    $("#captions").onchange = (e) => {
      captions = e.target.checked;
      write("captions", captions);
    };
  }
  if (a === "switch") {
    loadProfile(id);
    write("activeProfile", id);
    listTab = "Saved";
    genre = "All";
    query = "";
    dialog.close();
    clearNotice();
    render(true);
    toast("Watching as " + names[id]);
  }
  if (a === "exitSearch") {
    page = previousPage;
    genre = "All";
    query = "";
    render(true);
    scrollTo(0, returnScroll);
  }
  if (a === "clearRecent") {
    recent = [];
    write("recent", []);
    render(true);
  }
  if (a === "tab") {
    listTab = arg;
    genre = "All";
    render();
    $('[data-act="tab:' + arg + '"]')?.focus({ preventScroll: true });
  }
  if (a === "browseGenre") {
    page = "Browse";
    genre = arg;
    query = "";
    render(true);
    scrollTo(0, 0);
  }
  if (a === "stopHero") {
    stopPromo();
    $(".hero .primary")?.focus({ preventScroll: true });
  }
  if (a === "forget") {
    const pos = progress[id];
    delete progress[id];
    write("progress", progress);
    render();
    toast("Removed " + byId(id).title, () => {
      progress[id] = pos;
      write("progress", progress);
      render();
    });
  }
  if (a === "undo") {
    const cb = undo;
    clearNotice();
    cb?.();
  }
  if (a === "genre") {
    genre = arg;
    const scroll = $(".filters").scrollLeft;
    render();
    $(".filters").scrollLeft = scroll;
    document
      .querySelector('[data-act="genre:' + arg + '"]')
      ?.focus({ preventScroll: true });
  }
  if (a === "save") {
    const source = el.closest?.(".card")?.querySelector(".openCard")?.id;
    const refresh = () => {
      render();
      if (!dialog.open) return;
      if (dialog.className === "cardOptions") cardOptions(id);
      else details(id);
    };
    const before = saved;
    saved = saved.includes(id) ? saved.filter((i) => i !== id) : [...saved, id];
    write("saved", saved);
    if (page === "My List" && !filtered().length) genre = "All";
    refresh();
    toast((saved.includes(id) ? "Saved " : "Removed ") + byId(id).title, () => {
      saved = before;
      write("saved", saved);
      refresh();
    });
    const origin = source && $("#" + source)?.closest(".card");
    const scope = dialog.open ? dialog : origin || document;
    const button = scope.querySelector?.('[data-act="save:' + id + '"]');
    // Reveal the keyboard actions before returning focus to Save.
    if (origin && !dialog.open) $("#" + source).focus({ preventScroll: true });
    (button || $(".listTabs [aria-pressed=true]") || $("main h1"))?.focus({
      preventScroll: true,
    });
  }
  if (a === "detail") {
    if (page === "Search") remember(id);
    details(id);
  }
  if (a === "guide") {
    $("#season")?.focus({ preventScroll: true });
    $("#guide")?.scrollIntoView({ block: "start" });
  }
  if (a === "restart") watch(id, true);
  if (a === "play") watch(id);
  if (["slide", "prev", "next"].includes(a)) {
    index =
      a === "slide"
        ? id
        : (index + (a === "prev" ? featured.length - 1 : 1)) % featured.length;
    $(".hero").outerHTML = hero();
    bindHero();
    document
      .querySelector('[data-act="' + el.dataset.act + '"]')
      .focus({ preventScroll: true });
  }
});
document.addEventListener("keydown", (e) => {
  if (!catalog || dialog.open) return;
  if (page === "Search" && e.target.closest?.("#results") &&
      ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) {
    const items = [...document.querySelectorAll('#results .sampleLink, #results button[data-act^="detail:"]')];
    const current = items.indexOf(e.target);
    if (current < 0) return;
    e.preventDefault();
    const step = ["ArrowUp", "ArrowLeft"].includes(e.key) ? -1 : 1;
    if (current === 0 && step < 0) $("input").focus();
    else items[current + step]?.focus();
    return;
  }
  if (e.key === "Escape" && page === "Search") $(".exitSearch")?.click();
  if (
    (e.key === "/" && !["INPUT", "SELECT"].includes(e.target.tagName)) ||
    ((e.metaKey || e.ctrlKey) && e.key === "k")
  ) {
    e.preventDefault();
    if (page === "Search") $("input").focus();
    else $('[data-act="Search"]')?.click();
  }
});
root.innerHTML =
  '<div class="skeleton" role="status" aria-label="Loading titles"><div></div>' +
  "<i></i>".repeat(6) +
  "</div>";
function loadProfile(id) {
    profile = id;
    selectedSeason = {};
    autoNext = read("autoNext", false) === true;
    saved = read("saved", []);
    progress = read("progress", {});
    lastPlayed = read("lastPlayed", {});
    finished = read("finished", []);
    recent = read("recent", []);
    autoplay = read("autoplay", false);
    captions = read("captions", false);
}
fetch(root.dataset.catalog || "/catalog.json")
  .then((r) => {
    if (r.ok === false) throw Error("Catalog unavailable");
    return r.json();
  })
  .then(async (data) => {
    if (root.dataset.catalog) {
      try {
        const { connect } = await import("/viewer.js");
        const session = await connect();
        if (session.signedIn) viewer = session;
        else viewer = { mount: session.mount };
      } catch {
        // A failed session lookup is not proof the visitor is a guest.
        const temporary = names.map(() => ({}));
        let edited = false;
        const retry = document.createElement("button");
        retry.id = "syncWarning";
        retry.textContent = "Account unavailable. Changes last until reload. Retry";
        retry.onclick = () => {
          if (!edited || confirm("Discard temporary changes and retry account loading?")) location.reload();
        };
        document.body.append(retry);
        viewer = {
          read: (slot, key, fallback) => temporary[slot][key] ?? fallback,
          write(slot, key, value) {
            edited = true;
            temporary[slot][key] = structuredClone(value);
          },
          mount(container) {
            container.querySelector("p").textContent = "Account unavailable. Changes last until reload.";
            const button = document.createElement("button");
            button.className = "primary";
            button.textContent = "Retry account";
            button.onclick = retry.onclick;
            container.append(button);
          },
        };
      }
      if (viewer.read) loadProfile(profile);
    }
    catalog = data
      .filter((s) => Number.isInteger(s.id) && s.id >= 0 && s.id < 12)
      .map((s) => ({
        ...s,
        title: escapeText(s.title),
        story: escapeText(s.story),
        genre: escapeText(s.genre),
        type: escapeText(s.type),
      }));
    for (const s of catalog) {
      setEpisodes(s.id, s.seasons?.map(season => season.map(escapeText)), s.samples);
    }
    featured = featured.filter((id) => catalog.some((s) => s.id === id));
    if (!featured.length) featured = catalog.filter(s => s.id < 10).map(s => s.id);
    if (!featured.length) featured = catalog.map((s) => s.id);
    if (!catalog.length) {
      catalog = null;
      root.innerHTML = '<div class="loading" role="status">No titles published yet<button class="primary" data-act="retry">Refresh</button></div>';
      return;
    }
    render();
    if (root.dataset.catalog && !viewer?.signedIn && new URLSearchParams(location.search).has("signin")) {
      $("header .profile").click();
      $(".accountForm input")?.focus();
    }
  })
  .catch(
    () =>
      (root.innerHTML =
        '<div class="loading" role="alert">Catalog unavailable<button class="primary" data-act="retry">Try again</button></div>'),
  );
