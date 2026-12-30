type Title = {
  id: number;
  title: string;
  story: string;
  genre: string;
  type: string;
  samples?: { key: string; season: number; number: number; duration: number }[];
};
type Progress = {key: string; position: number; completed: boolean};
type Controls = {
  history: () => Progress[];
  icon: (key: string) => string;
  art: (id: number) => string;
  wide: (id: number) => string;
  play: (id: number) => string;
  save: (id: number) => string;
  time: (t: number) => string;
};
export function animeCard(
  s: Title,
  mode: string,
  rank: number,
  elapsed: number,
  saved: boolean,
  ui: Controls,
) {
  const { id } = s,
    resume = mode === "resume",
    poster = mode === "poster";
  const { art, wide, icon, play, save, time } = ui;
  if (mode === "recent") {
    const seasons = guide[id];
    if (!seasons?.length) return "";
    const latest = samples[id]?.at(-1);
    if (latest) {
      const {season, number, key} = latest;
      return `<article class="card"><a class="openCard" id="card-recent-${id}" href="/watch/${key}">
        <div class="cover ${wide(id)}" ${art(id)}><span class="soon">Sample</span><span class="time">S${season} · E${number}</span></div>
        <strong>${s.title}</strong><small>${seasons[season-1][number-1]}</small></a></article>`;
    }
    const season = seasons.length;
    const episodes = seasons[season - 1];
    const ep = episodes.length;
    return `<article class="card"><button class="openCard" id="card-recent-${id}" data-act="episodes:${id}">
    <div class="cover ${wide(id)}" ${art(id)}><span class="soon">Planned</span><span class="time">S${season} · E${ep}</span></div>
    <strong>${s.title}</strong><small>${episodes[ep - 1]}</small></button></article>`;
  }
  return `<article class="card" data-mode="${mode}">${poster && rank ? '<span class="rank" aria-hidden="true">' + rank + "</span>" : ""}
<button class="openCard" id="card-${mode}-${id}" data-act="${resume ? "play" : "detail"}:${id}">
<div class="cover ${poster ? "sheet" : wide(id)}" ${art(id)}>
${saved && id < 10 ? '<span class="marked" aria-label="In My List">' + icon("bookmark") + "</span>" : ""}
${resume ? '<span class="time">' + Math.ceil(15 - elapsed) + "s left</span>" : ""}
${id >= 10 ? `<span class="soon">${saved ? "Saved" : "Upcoming"}</span>` : ""}
${elapsed ? '<i style="width:' + (elapsed / 15) * 100 + '%"></i>' : ""}</div>
<strong>${s.title}</strong><small>${resume ? "Resume at " + time(elapsed) : mode === "seasonal" ? s.story : s.type + " · " + s.genre}</small></button>
${resume ? "" : `<button class="moreCard" id="more-${mode}-${id}" aria-label="Actions for ${s.title}" aria-haspopup="dialog" data-act="options:${id}">${icon("more")}</button>`}
${
  resume
    ? `<button class="forget" aria-label="Remove ${s.title} from Continue Watching" data-act="forget:${id}">${icon("close")}</button>`
    : `<div class="quick"><span>${s.story}</span><div>${id < 10 ? play(id) : ""}${save(id)}</div></div>`
}
</article>`;
}
export function mobileNavigation(page: string, icon: Controls["icon"]) {
  return (
    '<nav class="dock" aria-label="Mobile navigation">' +
    [
      ["Home", "home"],
      ["Browse", "grid"],
      ["Search", "search"],
      ["My List", "bookmark"],
      ["profile", "person"],
    ]
      .map(
        ([name, key]) =>
          `<button data-act="${name}" ${page === name ? 'aria-current="page"' : ""}>${icon(key)}${name === "profile" ? "Profile" : name}</button>`,
      )
      .join("") +
    "</nav>"
  );
}
export function rail(
  name: string,
  mode: string,
  contents: string,
  action: string,
  icon: Controls["icon"],
) {
  const arrows = ["poster", "resume", "picks", "recent", "cinema"].includes(
    mode,
  )
    ? `<div class="railNav"><button aria-label="Previous ${name}" data-act="earlier:${mode}">${icon("left")}</button><button aria-label="Next ${name}" data-act="later:${mode}">${icon("right")}</button></div>`
    : "";
  return `<section class="row ${mode} ${name ? "shelf" : ""}">${name ? `<div class="rowhead"><h2>${icon(mode === "poster" ? "fire" : mode === "resume" ? "clock" : mode === "picks" ? "bookmark" : "film")}${name}</h2>${arrows}${action ? '<button data-act="' + action + '">View all ' + icon("arrow") + "</button>" : ""}</div>` : ""}<div class="cards ${name && arrows ? "rail" : ""}">${contents}</div></section>`;
}
const guide: Record<number, string[][]> = {};
const samples: Record<number, Title["samples"]> = {};
export function setEpisodes(id: number, seasons: string[][], items?: Title["samples"]) {
  if (seasons?.length) guide[id] = seasons;
  samples[id] = items?.filter(item =>
    /^[a-z0-9-]+$/.test(item.key) && seasons?.[item.season - 1]?.[item.number - 1]
  ).sort((a,b) => a.season - b.season || a.number - b.number) ?? [];
}
export function episodeGuide(id: number, season = 0, history: Progress[] = []) {
  const seasons = guide[id];
  if (!seasons?.[season]) return "";
  const playable = samples[id]?.filter(item => item.season === season + 1) ?? [];
  const available = playable.length > 0;
  return `<div class="episodeHead"><h3>Episode guide</h3><select aria-label="Season" id="season">${seasons.map((_, i) => '<option value="' + i + '" ' + (season === i ? "selected" : "") + ">Season " + (i + 1) + "</option>").join("")}</select></div>
<p class="notice">${available ? "Episode samples available · Full episodes are planned." : seasons[season].length + " planned episodes · Full episodes are not available yet."}</p>${seasons[season].map((name, i) => {
    const sample = playable.find(item => item.number === i + 1);
    const last = sample && history.find(row => row.key === sample.key);
    const action = last?.completed ? "Replay sample" : last && last.position > 0 ? "Resume sample" : "Play sample";
    return `<div class="chapter"><span>${String(i + 1).padStart(2, "0")}</span><i class="sheet" style="--x:${id >= 8 ? (id % 2) * 100 : ((id % 4) * 100) / 3}%;--y:${(Math.floor(id / 4) % 2) * 100}%;${id >= 8 ? "--poster:var(--season);--columns:202%;" : ""}"></i><strong>${sample ? `<a class="sampleLink" href="/watch/${sample.key}">${name} · ${action}</a>` : available ? name + " · Planned" : name}</strong></div>`;
  }).join("")}`;
}
export function titlePage(
  s: Title,
  genres: string[],
  related: string,
  ui: Controls,
  elapsed = 0,
  completed = false,
  season = 0,
) {
  const { id } = s,
    { art, wide, icon, play, save } = ui;
  const upcoming = id >= 10;
  return `<div class="detailart ${wide(id)}" ${art(id)}></div><article>
<small>${[s.type, ...genres, upcoming ? "Upcoming" : "15s preview"].join(" · ")}</small>
<h2>${s.title}</h2><p>${s.story}</p>
${guide[id] ? `<button class="guideLink" data-act="guide">${icon("film")} ${guide[id].length} ${guide[id].length === 1 ? "season" : "seasons"} · ${guide[id].flat().length} ${samples[id]?.length ? "" : "planned "}episodes ${icon("down")}</button>` : ""}
<div class="actions">${upcoming ? "" : play(id)}${save(id)}</div>
${samples[id]?.length ? `<a class="sampleLink" href="/title/${id}">Watch episode samples ${icon("right")}</a>` : ""}
${upcoming ? '<p class="notice">Release date to be announced. Save this title to find it later.</p>' : `<h3>Preview</h3><button class="episode" data-act="${elapsed ? "restart" : "play"}:${id}"><i class="${wide(id)}" ${art(id)}>${icon("play")}</i><span>${s.title}<small>${elapsed ? "Start over · " + ui.time(elapsed) + " watched" : completed ? "Replay · 0:15" : "Concept preview · 0:15"}</small>${elapsed ? `<progress aria-label="Preview watched" value="${elapsed}" max="15"></progress>` : ""}</span>${icon("right")}</button>`}
${s.type === "Series" ? '<section id="guide">' + episodeGuide(id, season, ui.history()) + "</section>" : ""}${related ? '<h3>More to explore</h3><div class="related">' + related + "</div>" : ""}</article>`;
}
export function listTabs(active: string) {
  return (
    '<div class="listTabs">' +
    ["Saved", "Watching", "Completed", "Planned"]
      .map(
        (tab) =>
          `<button data-act="tab:${tab}" aria-pressed="${tab === active}">${tab}</button>`,
      )
      .join("") +
    "</div>"
  );
}
export function profilePanel(
  names: string[],
  avatars: number[],
  active: number,
  art: Controls["art"],
  autoplay: boolean,
  captions: boolean,
  autoNext: boolean,
) {
  return `<article class="profiles"><h2>Who’s watching?</h2><p>Each profile keeps a separate list and history on this device.</p>
<div class="people">${names.map((name, i) => `<button data-act="switch:${i}" aria-pressed="${i === active}"><i class="sheet" ${art(avatars[i])}></i>${name}</button>`).join("")}</div>
<h3>Preferences</h3><label><input type="checkbox" id="autoplay" ${autoplay ? "checked" : ""}>Autoplay featured previews without sound</label><label><input type="checkbox" id="autoNext" ${autoNext ? "checked" : ""}>Play the next preview after 8 seconds</label><label><input type="checkbox" id="captions" ${captions ? "checked" : ""}>Show captions by default</label>
<button class="save" data-act="My List">Open My List</button></article>`;
}
const frames = new Map<string, HTMLImageElement>();
export function backdrop(id: number, fallback = "") {
  if (typeof Image === "undefined" || ![1, 2, 3, 5].includes(id)) return;
  const key = id === 5 ? "--hero-art" : "--scene-art";
  let image = frames.get(key);
  if (!image) {
    const css = getComputedStyle(document.documentElement).getPropertyValue(key).trim();
    const src = css.match(/^url\(["']?(.+?)["']?\)$/)?.[1] || fallback;
    if (!src) return;
    image = new Image();
    image.src = src;
    frames.set(key, image);
  }
  return image;
}

export function paint(
  g: CanvasRenderingContext2D,
  i: number,
  name: string,
  accent: string,
  t: number,
) {
  const w = 960,
    h = 540;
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
  // A deterministic scene at any timestamp, including a seek thumbnail.
  g.save();
  if (i === 1 || i === 3) {
    for (let z = 0; z < 3; z++) {
      g.fillStyle = (
        i === 1
          ? ["#993c36", "#522039", "#210f21"]
          : ["#28776a", "#124555", "#072332"]
      )[z];
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w + 10; x += 10) {
        const v = x + t * (12 + z * 24);
        g.lineTo(
          x,
          270 +
            z * 83 +
            55 * Math.sin(v / 132) +
            24 * Math.cos(v / 45) +
            6 * Math.sin(v / 9),
        );
      }
      g.lineTo(w, h);
      g.fill();
    }
    if (i === 1) {
      g.save();
      g.translate(745 - t * 21, 310);
      g.fillStyle = "#28142b";
      g.fillRect(-26, -112, 52, 245);
      g.fillRect(-2, -168, 4, 69);
      for (let j = 0; j < 4; j++) {
        const b = j * 32 - 105,
          r = 44 + j * 11;
        g.beginPath();
        g.moveTo(-r, b);
        g.quadraticCurveTo(-18, b + 8, 0, b - 24);
        g.quadraticCurveTo(18, b + 8, r, b);
        g.lineTo(r - 10, b + 10);
        g.lineTo(10 - r, b + 10);
        g.fill();
        g.fillStyle = "#ffbf70";
        for (let k = -1; k <= 1; k++) g.fillRect(k * 11 - 3, b + 13, 5, 7);
        g.fillStyle = "#28142b";
      }
      g.restore();
    }
    for (let n = 0; n < 9; n++) {
      const x = ((n * 173 + 1500 - t * 46) % 1100) - 70;
      g.fillStyle = i === 3 ? "#071c27" : "#231125";
      g.save();
      g.translate(x, 540);
      g.rotate(0.1 * Math.sin(n * 5));
      g.beginPath();
      g.moveTo(-27, 0);
      g.lineTo(0, -400);
      g.lineTo(18, 0);
      g.fill();
      for (let j = 0; j < 8; j++) {
        const y = -380 + j * 27,
          r = 30 + j * 8;
        g.beginPath();
        g.moveTo(0, y - 45);
        g.lineTo(-r, y + 34);
        g.lineTo(0, y + 17);
        g.lineTo(r, y + 34);
        g.fill();
      }
      g.restore();
    }
  } else {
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

    if (i === 2) {
      g.fillStyle = "#130f23";
      g.fillRect(0, 444, w, 96);
      g.save();
      g.translate(480, 428);
      for (let n = 0; n < 9; n++) {
        const y = 12 + ((t * 100 + n * 22) % 198);
        g.fillStyle = n % 2 ? "#db4faf" : "#8b68ff";
        g.fillRect(-4 * y, y, 8 * y, 1.4);
      }
      g.restore();
    }
  }
  g.restore();
  // Cut from the moving environment to the original key art. Keep the
  // artwork still while the foreground particles travel across the frame.
  const image = i === 5 ? frames.get("--hero-art") : [1, 2, 3].includes(i) ? frames.get("--scene-art") : null;
  if (image?.naturalWidth && t > 3) {
    const band = i === 5 ? 0 : [2, 1, 3].indexOf(i);
    const height = image.naturalHeight / (i === 5 ? 1 : 3);
    const width = (height - 4) * w / h;
    const left = (image.naturalWidth - width) * (i === 5 ? 0.87 : 0.65);
    g.save();
    g.globalAlpha = Math.min(1, (t - 3) / 1.2);
    g.drawImage(image, left, band * height + 2, width, height - 4, 0, 0, w, h);
    g.restore();
  }
  for (let j = 0; j < 95; j++) {
    if (i === 2 || i === 1 || i === 3) {
      const v = (j * 177 + t * (30 + j)) % 1100;
      g.save();
      g.translate(
        1010 - v,
        (j * 67 + t * (i === 2 ? 360 : i === 1 ? 55 : -18) + 1080) % 560,
      );
      g.fillStyle = i === 2 ? "#cab3ff88" : i === 3 ? "#cfed9b" : "#ff7532";
      g.rotate(i === 2 ? 0.22 : j + t * 2);
      g.fillRect(
        0,
        0,
        i === 2 ? 1 : i === 1 ? 10 : 3,
        i === 2 ? 22 : i === 1 ? 5 : 3,
      );
      g.restore();
      continue;
    }
    if (i === 5) {
      const depth = 1 + j % 4;
      const x = (j * 137 + t * depth * 24) % 990 - 15;
      const y = 550 - ((j * 71 + t * depth * 26) % 570);
      g.save();
      g.translate(x + 12 * Math.sin(t + j), y);
      g.rotate(-0.8 + Math.sin(j + t) * 0.4);
      g.globalAlpha = 0.52 + 0.35 * Math.sin(j * 12 + t * 2);
      g.fillStyle = "#ff512c";
      g.fillRect(-depth, -depth / 2, depth * 2, depth);
      g.fillStyle = "#ffe2a5";
      g.fillRect(-depth / 2, 0, depth, 1);
      g.restore();
      continue;
    }
    g.fillStyle = "#ffe9bd";
    g.fillRect(
      960 - ((j * 177 + t * (55 + j)) % 960),
      540 - ((j * 67 + t * 13) % 540),
      2 + (j % 4),
      1.6,
    );
  }
  g.fillStyle = "rgba(0,0,0," + Math.min(0.8, Math.max(0, (t - 8) * 0.75)) + ")";
  g.fillRect(0, 0, w, h);
  g.globalAlpha = Math.max(0, Math.min(1, t - 8, 15 - t));
  g.fillStyle = accent;
  g.textAlign = "center";
  g.font = "italic 900 " + (60 + t) + "px Arial";
  g.fillText(name.toUpperCase(), 480, 280, 850);
  g.font = "bold 15px Arial";
  g.fillStyle = "white";
  g.fillText("A N I W H E R E     /     O R I G I N A L", 480, 338);
  g.fillStyle = accent;
  const line = Math.min(112, Math.max(0, t - 8) * 70);
  g.fillRect(480 - line, 303, line * 2, 2);
  g.globalAlpha = 1;
}
