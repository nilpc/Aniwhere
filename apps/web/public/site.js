const escapeText = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll(String.fromCharCode(34), "&quot;");
const $ = (q) => document.querySelector(q),
  root = $("#ani");
const icons = {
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
  'style="--x:' +
  ((id % 4) * 100) / 3 +
  "%;--y:" +
  Math.floor(id / 4) * 100 +
  '%"';
const read = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};
const write = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};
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
  if (s.id !== 5) {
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
];
const save = (id) =>
  `<button class="save" data-act="save:${id}" aria-pressed="${saved.includes(id)}">${icon(saved.includes(id) ? "check" : "plus")}${saved.includes(id) ? "In My List" : "My List"}</button>`;
const play = (id) =>
  `<button class="primary" data-act="play:${id}">${icon("play")}${progress[id] ? "Resume " + time(progress[id]) : "Play Preview"}</button>`;
function hero() {
  const s = byId(featured[index]);
  return `<section class="hero scene${s.id}" aria-label="Featured titles"><div class="back ${wide(s.id)}" ${art(s.id)}></div>
<div class="copy" aria-live="polite">
<div class="eyebrow"><i></i>Featured ${s.type}</div>${title(s)}
<div class="meta">${s.genre}<b></b>${altGenre[s.id]}<span>15s preview</span></div>
<p>${s.story}</p><div class="actions">${play(s.id)}${save(s.id)}${btn("detail:" + s.id, "About " + s.title, "info", "info")}</div></div>
${featured.length > 1 ? `<div class="slide" role="group" aria-label="Select a featured title">${btn("prev", "Previous spotlight", "left", "round")}${featured.map((id, j) => `<button aria-label="Show ${byId(id).title}" title="${byId(id).title}" data-act="slide:${j}" aria-pressed="${index === j}" class="thumb"><i class="${wide(id)}" ${art(id)}></i></button>`).join("")}${btn("next", "Next spotlight", "right", "round")}</div>` : ""}</section>`;
}
function card(s, mode = "poster") {
  const resume = mode === "resume",
    id = s.id;
  return `<button class="card" id="card-${mode}-${id}" data-act="${resume ? "play" : "detail"}:${id}"><div class="cover ${mode === "poster" ? "sheet" : wide(id)}" ${art(id)}>
${saved.includes(id) ? '<span class="marked" aria-label="In My List">' + icon("bookmark") + "</span>" : ""}
${resume ? '<span class="time">' + time(progress[id]) + " / 0:15</span>" : ""}
<span class="hover">${icon(resume ? "play" : "info")}</span>${progress[id] ? '<i style="width:' + (progress[id] / 15) * 100 + '%"></i>' : ""}</div>
<strong>${s.title}</strong><small>${s.type} · ${s.genre}</small></button>`;
}
function row(name, items, dest, mode = "poster") {
  if (!items.length) return "";
  return `<section class="row ${mode}">${name ? `<div class="rowhead"><h2>${icon(mode === "resume" ? "clock" : dest === "Movies" ? "film" : "fire")}${name}</h2>${mode === "resume" && items.length > 3 ? '<div class="railNav">' + btn("earlier", "Previous previews", "left") + btn("later", "Next previews", "right") + "</div>" : ""}${dest ? '<button data-act="' + dest + '">View all ' + icon("arrow") + "</button>" : ""}</div>` : ""}<div class="cards ${dest || mode === "resume" ? "rail" : ""}">${items.map((s) => card(s, mode)).join("")}</div></section>`;
}
let order = "Featured";
function filtered() {
  return catalog.filter(
    (s) =>
      (page !== "Movies" || s.type === "Movie") &&
      (page !== "My List" || saved.includes(s.id)) &&
      (genre === "All" || s.genre === genre) &&
      s.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
}
function results() {
  const items = filtered();
  if (order === "A–Z") items.sort((a, b) => a.title.localeCompare(b.title));
  if (order === "Z–A") items.sort((a, b) => b.title.localeCompare(a.title));
  if (items.length)
    return row("", items, "", page === "Movies" ? "cinema" : "poster");
  const empty = page === "My List" && !saved.length;
  return `<section class="empty">${icon(empty ? "bookmark" : "search")}<h2>${empty ? "Your list is empty" : "No matching titles"}</h2><p>${empty ? "Choose a title and select My List to keep it here." : "Try another title or clear the filters."}</p><button class="primary" data-act="${empty ? "Browse" : "reset"}">${empty ? "Browse titles" : "Clear filters"}</button></section>`;
}
function library() {
  const options = [
    "All",
    ...new Set(
      catalog
        .filter(
          (s) =>
            (page !== "Movies" || s.type === "Movie") &&
            (page !== "My List" || saved.includes(s.id)),
        )
        .map((s) => s.genre),
    ),
  ];
  return `<div class="library"><div class="libraryHead"><h1 tabindex="-1">${page}</h1><label>${icon("sort")}<select aria-label="Sort titles">${["Featured", "A–Z", "Z–A"].map((o) => "<option " + (order === o ? "selected" : "") + ">" + o + "</option>").join("")}</select></label></div>
${page === "Search" ? '<label class="searchBox">' + icon("search") + '<input type="search" placeholder="Search anime titles" aria-label="Search anime titles"></label>' : ""}
${options.length > 1 ? `<div class="filters" aria-label="Genre">${options.map((g) => '<button aria-pressed="' + (genre === g) + '" data-act="genre:' + g + '">' + g + "</button>").join("")}</div>` : ""}
<span class="sr" role="status" id="status">${filtered().length} titles</span><div id="results">${results()}</div></div>`;
}
function render(navigating = false) {
  const rails = [".resume .rail", ".poster .rail", ".cinema .rail", ".filters"];
  const offsets = rails.map((q) => (navigating ? 0 : $(q)?.scrollLeft || 0));
  const watching = catalog.filter((s) => progress[s.id]);
  root.innerHTML = `<header>${btn("menu", "Navigation", "menu", "mobile")}${logo}<nav>${nav()}</nav><aside>${btn("Search", "Search", "search")}${btn("news", "New arrivals", "bell", "bell" + (read("seen", false) ? " seen" : ""))}<button class="profile" aria-label="Profile" data-act="profile"><i class="sheet" ${art(0)}></i>${icon("down")}</button></aside></header>
<main>${
    page === "Home"
      ? hero() +
        '<div class="home">' +
        row("Continue Watching", watching, "", "resume") +
        row("Trending Now", catalog.slice(0, 6), "Browse") +
        row(
          "Movie Picks",
          catalog.filter((s) => s.type === "Movie"),
          "Movies",
          "cinema",
        ) +
        "</div>"
      : library()
  }</main>
<footer>${logo}<span>Original anime previews</span><button data-act="top">Back to top ${icon("up")}</button></footer>`;
  rails.forEach((q, i) => {
    const el = $(q);
    if (el) el.scrollLeft = offsets[i];
  });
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
    if (navigating) field.focus();
  }
  if (page !== "Home")
    $("select").onchange = (e) => {
      order = e.target.value;
      $("#results").innerHTML = results();
    };
}
const dialog = document.createElement("dialog");
document.body.append(dialog);
function modal(html, cls = "", label = "Aniwhere") {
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
function details(id) {
  const s = byId(id),
    related = catalog
      .filter((o) => o.id !== id)
      .sort((a, b) => Number(b.genre === s.genre) - Number(a.genre === s.genre))
      .slice(0, 2);
  modal(
    `<div class="detailart ${wide(id)}" ${art(id)}></div><article><small>${s.type} · ${s.genre} · ${altGenre[id]} · 15s preview</small><h2>${s.title}</h2><p>${s.story}</p><div class="actions">${play(id)}${save(id)}</div>
${related.length ? '<h3>More to explore</h3><div class="related">' + related.map(mini).join("") + "</div>" : ""}</article>`,
    "detail",
    s.title,
  );
}
let restoreAction, openerId, dispose;
function watch(i) {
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
    ][i];
  modal(
    `<section class="screen"><div class="caption"><button data-act="about:${i}" aria-label="View details for ${name}">${icon("left")}<strong>${name}</strong></button><small>Preview</small></div>
<div class="stage"><div class="still ${wide(i)}" ${art(i)}></div><canvas width="960" height="540" aria-label="${name} animated preview"></canvas><button id="motion" hidden>Play animation</button><button class="centerPlay" aria-label="Play">${icon("play")}</button></div>
<div class="controls"><input type="range" min="0" max="15" step=".05" aria-label="Seek"><div class="bar"><button id="pause" aria-label="Pause">${icon("pause")}</button>
<button id="back5" aria-label="Back five seconds">${icon("replay")}<b>5</b></button><button id="ahead5" aria-label="Forward five seconds">${icon("replay")}<b>5</b></button>
<button id="sound" aria-label="Mute">${icon("audio")}</button><output aria-live="off"></output><button id="rate" aria-label="Playback speed 1×">1×</button><button id="full" aria-label="Fullscreen">${icon("full")}</button></div></div></section>`,
    "player",
    name + " preview",
  );
  $("#pause").focus({ preventScroll: true });
  const screen = $(".screen");
  let quiet = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let rate = 1;
  const c = $("canvas"),
    g = c.getContext("2d"),
    w = c.width,
    h = c.height,
    bar = $(".controls input"),
    audio = window.AudioContext ? new AudioContext() : null;
  let t = progress[i] || 0,
    paused = false,
    last = performance.now(),
    frame,
    muted = false,
    note = -1;
  $("#motion").hidden = !quiet;
  $("#motion").onclick = () => {
    quiet = false;
    $("#motion").hidden = true;
    t = 0;
    if (paused) toggle();
    else syncButtons();
    $("#pause").focus({ preventScroll: true });
  };
  function syncButtons() {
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
    if (t >= 15 && paused) t = 0;
    paused = !paused;
    syncButtons();
    if (!paused) {
      if (fromOverlay) $("#pause").focus({ preventScroll: true });
      last = performance.now();
      frame = requestAnimationFrame(draw);
    } else cancelAnimationFrame(frame);
    if (paused) audio?.suspend();
    else if (!muted) audio?.resume();
  }
  function draw(now) {
    if (!paused) t = Math.min(15, t + (rate * (now - last)) / 1000);
    last = now;
    if (t === 15 && !paused) {
      toggle();
      delete progress[i];
      write("progress", progress);
    }
    if (!paused && !muted && audio && Math.floor(t * 2) !== note) {
      note = Math.floor(t * 2);
      const osc = audio.createOscillator(),
        amp = audio.createGain(),
        at = audio.currentTime;
      osc.frequency.value =
        (110 + 4 * i) * [1, 2, 3, 4, 2.38, 3, 1.5, 2][note % 8];
      osc.connect(amp).connect(audio.destination);
      amp.gain.value = 0;
      amp.gain.linearRampToValueAtTime(0.07, at + 0.04);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + 1.3);
      osc.start();
      osc.stop(at + 1.4);
    }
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
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#080818");
    sky.addColorStop(0.7, accent);
    sky.addColorStop(1, "#0a0718");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff3d8";
    g.beginPath();
    g.arc(600 - t * 7, 280 - 8 * t, 116, 0, 7);
    g.fill();
    for (let z = 0; z < 4; z++) {
      g.fillStyle = ["#35244588", "#211734cc", "#111129", "#070817"][z];
      const speed = 15 * (z + 1) ** 2;
      for (
        let j = Math.floor((t * speed) / 70);
        j < (t * speed) / 70 + 16;
        j++
      ) {
        let x = j * 70 - speed * t,
          y = 245 + z * 55 + Math.sin(j * 82 + i) * 82;
        g.fillRect(x, y, 72, h);
        g.fillRect(x + 17, y - 25, 2, 25);
        for (let k = 0; k < 12; k++) {
          g.fillStyle = (j + k) % 3 ? "#fff1c152" : "#11112b";
          g.fillRect(
            x + 6 + 13 * (k % 4),
            y + 8 + 15 * Math.floor(k / 4),
            6,
            4,
          );
        }
        g.fillStyle = ["#35244588", "#211734cc", "#111129", "#070817"][z];
      }
    }
    for (let j = 0; j < 95; j++) {
      g.fillStyle = "#ffe9bd";
      g.fillRect(
        960 - ((j * 177 + t * (55 + j)) % 960),
        540 - ((j * 67 + t * 13) % 540),
        2 + (j % 4),
        1.6,
      );
    }
    g.fillStyle = "rgba(0,0,0," + Math.min(1, Math.max(0, (t - 8) * 0.4)) + ")";
    g.fillRect(0, 0, w, h);
    g.globalAlpha = Math.max(0, Math.min(1, t - 8, 15 - t));
    g.fillStyle = accent;
    g.textAlign = "center";
    g.font = "italic 900 " + (60 + t) + "px Arial";
    g.fillText(name.toUpperCase(), 480, 280);
    g.font = "bold 15px Arial";
    g.fillStyle = "white";
    g.fillText("A N I W H E R E     /     O R I G I N A L", 480, 338);
    g.globalAlpha = 1;
    if (!paused) frame = requestAnimationFrame(draw);
  }
  $("#pause").onclick = c.onclick = $(".centerPlay").onclick = toggle;
  function seek(value) {
    t = Math.max(0, Math.min(15, value));
    if (paused) {
      syncButtons();
      draw(performance.now());
    }
  }
  $("#back5").onclick = () => seek(t - 5);
  $("#ahead5").onclick = () => seek(t + 5);
  $("#rate").onclick = () => {
    rate = rate === 1 ? 1.5 : rate === 1.5 ? 2 : rate === 2 ? 0.5 : 1;
    $("#rate").textContent = rate + "×";
    $("#rate").setAttribute("aria-label", "Playback speed " + rate + "×");
  };
  if (!audio) $("#sound").hidden = true;
  bar.oninput = () => {
    seek(Number(bar.value));
  };
  $("#sound").onclick = () => {
    muted = !muted;
    $("#sound").innerHTML = icon(muted ? "silent" : "audio");
    $("#sound").setAttribute("aria-label", muted ? "Unmute" : "Mute");
    if (muted) audio?.suspend();
    else if (!paused) audio?.resume();
  };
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
    if (e.ctrlKey || e.metaKey || e.altKey || !dialog.open || e.target === bar)
      return;
    if (
      e.key === "k" ||
      (e.code === "Space" && e.target.tagName !== "BUTTON")
    ) {
      e.preventDefault();
      toggle();
    }
    if (e.key === "m") $("#sound").click();
    if (e.key === "f") full();
    if (e.target !== bar && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      seek(t + (e.key === "ArrowLeft" ? -5 : 5));
    }
  };
  document.addEventListener("keydown", key);
  frame = requestAnimationFrame(draw);
  dispose = () => {
    document.removeEventListener("fullscreenchange", syncSize);
    if (document.fullscreenElement === screen) document.exitFullscreen();
    cancelAnimationFrame(frame);
    audio?.close();
    document.removeEventListener("keydown", key);
    if (t > 0 && t < 15) progress[i] = t;
    else delete progress[i];
    write("progress", progress);
    render();
  };
}
dialog.onclose = () => {
  dispose?.();
  dispose = null;
  dialog.className = "";
  dialog.innerHTML = "";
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
    ["detail", "play", "news", "profile", "menu"].includes(a)
  ) {
    restoreAction = el.dataset.act;
    openerId = el.id;
  }
  if (a === "retry") location.reload();
  if (!catalog) return;
  if ([...pages, "Search"].includes(a)) {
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
    const rail = $(".resume .rail");
    const step =
      $(".resume .card").offsetWidth +
      parseFloat(getComputedStyle(rail).columnGap);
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
  if (a === "profile")
    modal(
      `<article class="account"><i class="sheet" ${art(0)}></i><h2>Local profile</h2><p>Your list and viewing progress stay on this device.</p><button class="save" data-act="My List">${icon("bookmark")} My List (${saved.length})</button></article>`,
      "",
      "Local profile",
    );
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
    saved = saved.includes(id) ? saved.filter((i) => i !== id) : [...saved, id];
    write("saved", saved);
    if (page === "My List" && !filtered().length) genre = "All";
    render();
    if (dialog.open) details(id);
    document
      .querySelector(
        (dialog.open ? "dialog " : "") + '[data-act="save:' + id + '"]',
      )
      ?.focus({ preventScroll: true });
  }
  if (a === "detail") details(id);
  if (a === "play") watch(id);
  if (["slide", "prev", "next"].includes(a)) {
    index =
      a === "slide"
        ? id
        : (index + (a === "prev" ? featured.length - 1 : 1)) % featured.length;
    $(".hero").outerHTML = hero();
    document
      .querySelector('[data-act="' + el.dataset.act + '"]')
      .focus({ preventScroll: true });
  }
});
root.innerHTML =
  '<div class="loading" role="status">' +
  logo +
  "<span>Loading titles…</span></div>";
fetch(root.dataset.catalog || "/catalog.json")
  .then((r) => r.json())
  .then((data) => {
    catalog = data
      .filter((s) => Number.isInteger(s.id) && s.id >= 0 && s.id < 8)
      .map((s) => ({
        ...s,
        title: escapeText(s.title),
        story: escapeText(s.story),
        genre: escapeText(s.genre),
        type: escapeText(s.type),
      }));
    featured = featured.filter((id) => catalog.some((s) => s.id === id));
    if (!featured.length) featured = catalog.map((s) => s.id);
    if (!catalog.length) throw Error("Empty catalog");
    render();
  })
  .catch(
    () =>
      (root.innerHTML =
        '<div class="loading" role="alert">Catalog unavailable<button class="primary" data-act="retry">Try again</button></div>'),
  );
