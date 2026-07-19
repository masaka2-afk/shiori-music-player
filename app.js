/* The player is intentionally data-driven: edit data/tracks.json to grow the catalog. */
const $ = (id) => document.getElementById(id);
const audio = $("audio");
const scene = $("scene");
const appBase = new URL("./", document.baseURI);

let config = null;
let catalog = null;
let tracks = [];
let current = 0;
let shuffle = false;
let repeatMode = 0; // 0: off, 1: all, 2: one
let seeking = false;
let artSwapTimer;
let saveTimer;
let currentCoverFallback = "";

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function isExternalUrl(value) {
  return /^(https?:|data:|blob:)/i.test(value || "");
}

function assetUrl(value, basePath) {
  if (!value) return "";
  if (isExternalUrl(value) || value.startsWith("/")) return value;
  return new URL(value, new URL(basePath || "./", appBase)).href;
}

function trackAudioUrl(track) {
  return assetUrl(track.audio, config.assetBaseUrl.audio);
}

function trackCoverUrl(track) {
  return assetUrl(track.cover, config.assetBaseUrl.covers);
}

function trackFallbackCoverUrl(track) {
  return assetUrl(track.coverFallback, config.assetBaseUrl.coverFallbacks);
}

function setStatus(message, type = "") {
  const status = $("statusMessage");
  status.textContent = message;
  status.className = `status-message${type ? ` ${type}` : ""}`;
}

function setControlsEnabled(enabled) {
  ["seek", "shuffle", "previous", "play", "next", "repeat", "volume"].forEach((id) => { $(id).disabled = !enabled; });
}

function saveState(immediate = false) {
  if (!config || !tracks.length) return;
  const state = {
    trackId: tracks[current]?.id,
    position: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
    volume: audio.volume,
  };
  const write = () => {
    try { localStorage.setItem(config.storageKey, JSON.stringify(state)); } catch (error) { /* private browsing can disable storage */ }
  };
  window.clearTimeout(saveTimer);
  if (immediate) write();
  else saveTimer = window.setTimeout(write, 250);
}

function readState() {
  try { return JSON.parse(localStorage.getItem(config.storageKey) || "null") || {}; } catch (error) { return {}; }
}

function renderPlaylist() {
  const list = $("trackList");
  list.replaceChildren();
  tracks.forEach((track, index) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = `track ${index === current ? "active" : ""}`;
    button.dataset.index = String(index);
    button.setAttribute("aria-label", `${track.title}を再生`);
    button.setAttribute("aria-current", index === current ? "true" : "false");

    const number = document.createElement("span");
    number.className = "track-index";
    number.textContent = index === current && !audio.paused ? "▶" : String(index + 1).padStart(2, "0");
    const copy = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = track.title;
    const version = document.createElement("small");
    version.textContent = track.version || track.artist || "";
    copy.append(title, version);
    const duration = document.createElement("span");
    duration.className = "track-time";
    duration.textContent = formatTime(track.duration);
    button.append(number, copy, duration);
    button.addEventListener("click", () => loadTrack(index, true));
    item.append(button);
    list.append(item);
  });
}

function renderCatalogHeading() {
  const playlist = catalog.playlists?.[0];
  const album = catalog.albums?.find((item) => item.id === tracks[0]?.albumId);
  const title = playlist?.title || album?.title || "潮風ドライブ";
  $("playlistTitle").textContent = title;
  const totalSeconds = tracks.reduce((sum, track) => sum + (Number(track.duration) || 0), 0);
  $("playlistSummary").textContent = `${tracks.length} songs · ${Math.round(totalSeconds / 60)} min`;
}

function renderTrackDetails(track) {
  const description = $("trackDescription");
  const locationLink = $("locationLink");
  description.textContent = track.description || "";
  description.hidden = !track.description;
  const guideUrl = track.location?.digitalGuideUrl || "";
  locationLink.hidden = !guideUrl;
  locationLink.href = guideUrl || "#";
  if (guideUrl) locationLink.textContent = track.location?.name ? `${track.location.name}をDigital Guideで見る` : "舞台をDigital Guideで見る";
}

function updateMediaSession() {
  if (!("mediaSession" in navigator) || !tracks.length) return;
  const track = tracks[current];
  const artwork = trackCoverUrl(track);
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artist || config.artist,
    album: catalog.albums?.find((item) => item.id === track.albumId)?.title || "しおりちゃんの音楽室",
    artwork: artwork ? [{ src: artwork, type: "image/webp" }] : [],
  });
}

function loadTrack(index, shouldPlay = false, { restorePosition = false } = {}) {
  if (!tracks.length) return;
  current = (index + tracks.length) % tracks.length;
  const track = tracks[current];
  audio.src = trackAudioUrl(track);
  audio.load();
  scene.classList.remove("playing");
  $("player").classList.remove("playing");
  $("trackNumber").textContent = `TRACK ${String(current + 1).padStart(2, "0")} / ${tracks.length}`;
  $("trackTitle").textContent = track.title;
  $("trackVersion").textContent = `${track.version || "Original"} · ${track.artist || config.artist}`;
  renderTrackDetails(track);

  const art = $("albumArt");
  currentCoverFallback = trackFallbackCoverUrl(track);
  art.style.opacity = "0";
  window.clearTimeout(artSwapTimer);
  artSwapTimer = window.setTimeout(() => {
    art.src = trackCoverUrl(track);
    art.alt = `${track.title}のジャケット`;
    art.style.objectPosition = track.objectPosition || "50% 50%";
    art.style.opacity = "1";
  }, 180);
  scene.style.setProperty("--scene-a", track.themeColors?.[0] || "#8adbe4");
  scene.style.setProperty("--scene-b", track.themeColors?.[1] || "#08779d");
  scene.style.setProperty("--art-position", track.objectPosition || "50% 50%");
  $("duration").textContent = formatTime(track.duration);
  $("currentTime").textContent = "0:00";
  $("seek").value = 0;
  updateMediaSession();
  renderPlaylist();
  saveState(true);
  if (restorePosition && Number.isFinite(audio.dataset.restorePosition)) audio.dataset.restorePosition = "";
  if (shouldPlay) audio.play().catch(() => setPlaying(false));
}

function setPlaying(isPlaying) {
  scene.classList.toggle("playing", isPlaying);
  $("player").classList.toggle("playing", isPlaying);
  $("playIcon").textContent = isPlaying ? "❚❚" : "▶";
  $("play").setAttribute("aria-label", isPlaying ? "一時停止" : "再生");
  $("playState").textContent = isPlaying ? "NOW PLAYING" : "PAUSED";
  renderPlaylist();
  saveState();
}

function togglePlay() {
  if (audio.paused) audio.play().catch(() => setStatus("再生を開始できませんでした。もう一度タップしてください。", "error"));
  else audio.pause();
}

function nextTrack() {
  if (!tracks.length) return;
  if (shuffle) {
    let next = current;
    while (next === current && tracks.length > 1) next = Math.floor(Math.random() * tracks.length);
    loadTrack(next, true);
  } else if (current < tracks.length - 1) loadTrack(current + 1, true);
  else if (repeatMode === 1) loadTrack(0, true);
  else setPlaying(false);
}

function previousTrack() {
  if (audio.currentTime > 4) audio.currentTime = 0;
  else loadTrack(current - 1, true);
}

function seekBy(seconds) {
  if (!Number.isFinite(audio.duration)) return;
  audio.currentTime = Math.min(audio.duration, Math.max(0, audio.currentTime + seconds));
}

function handleCoverError() {
  const art = $("albumArt");
  if (currentCoverFallback && art.src !== currentCoverFallback) {
    const fallback = currentCoverFallback;
    currentCoverFallback = "";
    art.src = fallback;
    setStatus("軽量画像を表示できないため、元画像を表示しています。", "warning");
  } else {
    art.classList.add("image-error");
    setStatus("ジャケット画像を読み込めませんでした。", "error");
  }
}

function setupMediaSession() {
  if (!("mediaSession" in navigator)) return;
  const handlers = {
    play: () => audio.play(),
    pause: () => audio.pause(),
    previoustrack: previousTrack,
    nexttrack: nextTrack,
    seekbackward: () => seekBy(-10),
    seekforward: () => seekBy(10),
  };
  Object.entries(handlers).forEach(([action, handler]) => {
    try { navigator.mediaSession.setActionHandler(action, handler); } catch (error) { /* unsupported action */ }
  });
}

function setupEvents() {
  audio.addEventListener("play", () => { setPlaying(true); setStatus("再生中", "playing"); });
  audio.addEventListener("pause", () => setPlaying(false));
  audio.addEventListener("loadedmetadata", () => {
    $("duration").textContent = formatTime(audio.duration || tracks[current]?.duration);
    const restorePosition = Number(audio.dataset.restorePosition);
    if (Number.isFinite(restorePosition) && restorePosition > 0 && restorePosition < audio.duration) audio.currentTime = restorePosition;
    audio.dataset.restorePosition = "";
  });
  audio.addEventListener("timeupdate", () => {
    if (!seeking && audio.duration) $("seek").value = (audio.currentTime / audio.duration) * 100;
    $("currentTime").textContent = formatTime(audio.currentTime);
    if (Math.floor(audio.currentTime) % 3 === 0) saveState();
  });
  audio.addEventListener("ended", () => {
    if (repeatMode === 2) { audio.currentTime = 0; audio.play(); }
    else nextTrack();
  });
  audio.addEventListener("error", () => {
    setPlaying(false);
    setStatus("この音源を読み込めませんでした。音源URLと通信状態を確認してください。", "error");
    $("playState").textContent = "AUDIO ERROR";
  });
  $("albumArt").addEventListener("error", handleCoverError);
  $("play").addEventListener("click", togglePlay);
  $("previous").addEventListener("click", previousTrack);
  $("next").addEventListener("click", nextTrack);
  $("shuffle").addEventListener("click", () => {
    shuffle = !shuffle;
    $("shuffle").classList.toggle("active", shuffle);
    $("shuffle").setAttribute("aria-pressed", String(shuffle));
  });
  $("repeat").addEventListener("click", () => {
    repeatMode = (repeatMode + 1) % 3;
    $("repeat").classList.toggle("active", repeatMode > 0);
    $("repeat").setAttribute("aria-pressed", String(repeatMode > 0));
    $("repeat").setAttribute("aria-label", ["リピートなし", "全曲リピート", "1曲リピート"][repeatMode]);
    $("repeatOne").textContent = repeatMode === 2 ? "1" : "";
  });
  $("seek").addEventListener("input", () => {
    seeking = true;
    if (audio.duration) $("currentTime").textContent = formatTime(audio.duration * $("seek").value / 100);
  });
  $("seek").addEventListener("change", () => {
    if (audio.duration) audio.currentTime = audio.duration * $("seek").value / 100;
    seeking = false;
    saveState(true);
  });
  $("volume").addEventListener("input", () => { audio.volume = Number($("volume").value); saveState(); });
  $("playlistToggle").addEventListener("click", () => {
    const collapsed = $("playlist").classList.toggle("collapsed");
    $("playlistToggle").setAttribute("aria-expanded", String(!collapsed));
    $("playlistToggle").setAttribute("aria-label", collapsed ? "曲一覧を開く" : "曲一覧を閉じる");
  });
  document.addEventListener("keydown", (event) => {
    if (event.target.matches("input, textarea, select, button, a")) return;
    if (event.code === "Space") { event.preventDefault(); togglePlay(); }
    if (event.code === "ArrowLeft") { event.preventDefault(); seekBy(-5); }
    if (event.code === "ArrowRight") { event.preventDefault(); seekBy(5); }
  });
  window.addEventListener("pagehide", () => saveState(true));
  setupMediaSession();
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try { await navigator.serviceWorker.register(assetUrl(config.serviceWorker || "sw.js", "./")); } catch (error) { console.warn("Service worker registration failed", error); }
}

async function boot() {
  setupEvents();
  try {
    const siteResponse = await fetch(new URL("config/site.json", appBase));
    if (!siteResponse.ok) throw new Error("site config unavailable");
    config = await siteResponse.json();
    const catalogResponse = await fetch(new URL(config.catalogPath, appBase));
    if (!catalogResponse.ok) throw new Error("track catalog unavailable");
    catalog = await catalogResponse.json();
    tracks = (catalog.tracks || []).filter((track) => track.published !== false).sort((a, b) => (a.order || 0) - (b.order || 0));
    if (!tracks.length) throw new Error("no published tracks");
    renderCatalogHeading();
    const saved = readState();
    const requestedId = new URLSearchParams(window.location.search).get("track");
    const requestedIndex = requestedId ? tracks.findIndex((track) => track.id === requestedId) : -1;
    const savedIndex = tracks.findIndex((track) => track.id === saved.trackId);
    const initialIndex = requestedIndex >= 0 ? requestedIndex : (savedIndex >= 0 ? savedIndex : 0);
    audio.volume = Number.isFinite(Number(saved.volume)) ? Math.min(1, Math.max(0, Number(saved.volume))) : Number(config.defaultVolume ?? 0.8);
    $("volume").value = audio.volume;
    audio.dataset.restorePosition = requestedIndex >= 0 ? "" : String(Number(saved.position) || 0);
    loadTrack(initialIndex, false, { restorePosition: true });
    setControlsEnabled(true);
    document.body.classList.remove("is-loading");
    setStatus(requestedIndex >= 0 ? `「${tracks[initialIndex].title}」を開きました。再生ボタンで開始できます。` : "再生ボタンで音楽を始められます。", "ready");
    await registerServiceWorker();
  } catch (error) {
    console.error(error);
    document.body.classList.remove("is-loading");
    setStatus("曲データを読み込めませんでした。ページを再読み込みしてください。", "error");
  }
}

boot();
