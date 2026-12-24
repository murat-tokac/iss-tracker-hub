import "@fontsource-variable/instrument-sans";
import "./style.css";
import { downloadCalendarEvent } from "./calendar.js";
import { cityFromLink, linkForCity } from "./city-link.js";
import { createClock, REVOLUTION_MS } from "./clock.js";
import { applyTranslations, compassNames, formatNumber, getLanguage, initLanguage, setLanguage, t } from "./i18n.js";
import { findNextPlace } from "./next-place.js";
import { createOrbit, findVisiblePasses, passTrack, sunPosition } from "./orbit.js";
import { passQuality } from "./pass-quality.js";
import {
  browserTimeZone,
  describeCountdown,
  describeNextPass,
  describePassRoute,
  formatTime,
  loadSavedCity,
  passDay,
  passTime,
  saveCity,
  searchCities,
} from "./passes.js";
import { describePlace, withArticle } from "./place.js";
import { createScene } from "./scene.js";
import { coveredBy } from "./scene/framing.js";
import { createSkyView } from "./sky-view.js";
import { pickSight } from "./sights.js";
import { createSound } from "./sound.js";
import { createStationPanel } from "./station-panel.js";
import { applyTheme, loadTheme } from "./theme.js";
import { loadTle } from "./tle.js";
import { loadClouds, skyAt } from "./weather.js";

const PASS_DAYS = 5;
const SAME_PASS_MS = 60_000; // start times closer than this belong to the same pass
const MAX_PASSES = 5;
const TICK_MS = 1000;
const SIGHT_REACH = 5; // degrees away from a sight before its text goes
const FAST_TICK_MS = 100; // the distance counter should visibly run
const QUALITY_KEYS = { weak: "qualityWeak", good: "qualityGood", great: "qualityGreat" };
const SKY_KEYS = { clear: "skyClear", partly: "skyPartly", overcast: "skyOvercast" };
const GEOLOCATION_TIMEOUT_MS = 15_000;
const ORBIT_REFRESH_MS = 6 * 3_600_000;
const ORBIT_RETRY_MS = 3_600_000;

const $ = (id) => document.getElementById(id);
const els = {
  scene: $("scene"),
  readout: $("readout"),
  place: $("place"),
  motion: $("motion"),
  travelled: $("travelled"),
  nextPlace: $("next-place"),
  buttons: $("buttons"),
  replayButton: $("replay"),
  replayBar: $("replay-bar"),
  tleError: $("tle-error"),
  retryButton: $("retry-button"),
  openButton: $("open-passes"),
  staleNote: $("stale-note"),
  webglNote: $("webgl-note"),
  views: $("views"),
  viewButtons: document.querySelectorAll("[data-view]"),
  exploreButton: $("explore-button"),
  followButton: $("follow-button"),
  soundButton: $("sound-button"),
  themeButton: $("theme-button"),
  openStation: $("open-station"),
  stationDialog: $("station-dialog"),
  closeStation: $("close-station"),
  langButtons: document.querySelectorAll("[data-lang]"),
  dialog: $("passes-dialog"),
  closeButton: $("close-dialog"),
  form: $("city-form"),
  cityInput: $("city-input"),
  locateButton: $("locate-button"),
  status: $("status"),
  choices: $("choices"),
  result: $("result"),
  resultCity: $("result-city"),
  passDetails: $("pass-details"),
  noPass: $("no-pass"),
  nextPass: $("next-pass"),
  nextDay: $("next-day"),
  nextTime: $("next-time"),
  countdown: $("countdown"),
  verdict: $("verdict"),
  sky: $("sky"),
  calendarButton: $("calendar-button"),
  morePasses: $("more-passes"),
};

const clock = createClock();
const sound = createSound();
const stationPanel = createStationPanel({
  dialog: els.stationDialog,
  screen: $("stream-screen"),
  tabs: $("stream-tabs"),
  facts: $("facts"),
  watchLink: $("watch-link"),
});
let theme = loadTheme();
let lastPlace = null;
let view = "chase";
let sight = null; // the place the visitor was flown to
const seenSights = [];
let arrivedAt = null; // when the position first appeared
let orbit = null;
let refreshOrbitAt = Infinity;
let scene = null; // set only once the scene is ready, so UI code can call it freely
let sceneStarted = false;
let observer = null;
let latestRequest = 0; // a slow answer is ignored once a newer search or location request started
let statusKey = null;
const result = { city: null, passes: [], track: null, selected: 0, computedAt: null, clouds: null };
let upcoming = null; // the next country or sea on the way
const linkedCity = cityFromLink(location.href); // shown at once, but it does not replace the saved city
let home = null; // the saved city and its next pass, shown on the main button

function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

function renderReadout() {
  if (!orbit) {
    setText(els.place, t("loading"));
    setText(els.motion, "");
    setText(els.travelled, "");
    return;
  }
  const now = clock.now();
  const sample = orbit.at(now);
  const place = nameOf(sample);
  if (lastPlace && lastPlace !== place && !clock.replaying) sound.arrive();
  lastPlace = place;
  const spot = clock.replaying ? null : scene?.lookingAt();
  els.nextPlace.hidden = Boolean(spot);
  els.travelled.hidden = Boolean(spot);
  if (spot) {
    renderSpot(spot, place);
    return;
  }
  setText(els.place, t("overPlace", { place }));
  if (clock.replaying) {
    setText(els.motion, t("replayMotion", { time: formatTime(now, browserTimeZone()) }));
    return;
  }
  setText(
    els.motion,
    t("motion", {
      speed: formatNumber(Math.round(sample.speedKmh / 10) * 10),
      alt: formatNumber(Math.round(sample.altKm)),
    }),
  );
}

function nameOf({ lat, lon }) {
  const names = describePlace(lat, lon);
  return getLanguage() === "en" ? withArticle(names.en) : names.tr;
}

// While exploring, the sentence is about the ground in view and not about the station.
function renderSpot(spot, stationPlace) {
  const moved = sight && Math.hypot(spot.lat - sight.lat, spot.lon - sight.lon) > SIGHT_REACH;
  if (moved && !spot.flying) sight = null;
  const name = sight ? sight[getLanguage()][0] : nameOf(spot);
  setText(els.place, name.charAt(0).toLocaleUpperCase(getLanguage()) + name.slice(1));
  setText(els.motion, sight ? sight[getLanguage()][1] : t("stationOver", { place: stationPlace }));
}

// "6 dakika", or seconds during the last minute.
function shortWait(ms) {
  const seconds = Math.max(1, Math.round(ms / 1000));
  if (seconds < 60) return t("seconds", { n: seconds });
  return t("minutesLeft", { n: Math.round(seconds / 60) });
}

function renderNextPlace() {
  if (!orbit || clock.replaying) {
    setText(els.nextPlace, "");
    return;
  }
  const now = new Date();
  if (!upcoming || now >= upcoming.at) upcoming = findNextPlace(orbit, now);
  setText(
    els.nextPlace,
    upcoming
      ? t("nextPlace", { place: upcoming.place[getLanguage()], time: shortWait(upcoming.at - now) })
      : "",
  );
}

function updateHome(city) {
  home = city && { name: city.name.split(",")[0], city, pass: findNextPass(city) };
  renderOpenButton();
}

function findNextPass({ lat, lon }) {
  return findVisiblePasses(orbit, { lat, lon }, { days: PASS_DAYS })[0] ?? null;
}

// Once a city is known, the button itself gives the answer.
function renderOpenButton() {
  const now = new Date();
  if (home?.pass && now > home.pass.end.time) home.pass = findNextPass(home.city);
  setText(els.openButton, openButtonText(now));
}

function openButtonText(now) {
  if (!home?.pass) return t("openPasses");
  if (now >= home.pass.start.time) return t("cityNow", { city: home.name });
  return t("cityCountdown", { city: home.name, countdown: describeCountdown(home.pass, now) });
}

// Whole kilometres since the visitor arrived, or since the replay began.
function renderCounter() {
  if (!orbit) return;
  const { replaying } = clock;
  const now = clock.now();
  const { speedKmh } = orbit.at(now);
  const hours = replaying
    ? (clock.progress() * REVOLUTION_MS) / 3_600_000
    : (performance.now() - arrivedAt) / 3_600_000;
  const km = formatNumber(Math.floor(speedKmh * hours));
  setText(els.travelled, t(replaying ? "replayTravelled" : "travelled", { km }));

  if (els.replayBar.hidden === replaying) renderReplayState();
  if (replaying) {
    els.replayBar.firstElementChild.style.transform = `scaleX(${clock.progress()})`;
    renderReadout();
  }
}

function renderReplayState() {
  els.replayBar.hidden = !clock.replaying;
  els.replayButton.textContent = t(clock.replaying ? "replayStop" : "replay");
  renderReadout();
  renderNextPlace();
}

function toggleReplay() {
  if (clock.replaying) clock.stop();
  else clock.replay();
  scene?.follow();
  sound.whoosh();
  renderReplayState();
}

function chooseView(next) {
  view = next;
  sight = null;
  if (clock.replaying) toggleReplay();
  scene?.setView(view);
  sound.whoosh();
  renderViews(false);
}

function renderViews(free) {
  for (const button of els.viewButtons) {
    button.setAttribute("aria-pressed", String(!free && button.dataset.view === view));
  }
  els.exploreButton.setAttribute("aria-pressed", String(free));
}

function onFree(free) {
  els.followButton.hidden = !free;
  if (!free) sight = null;
  renderViews(free);
  renderReadout();
}

function explore() {
  if (clock.replaying) toggleReplay();
  sight = pickSight(new Date(), seenSights);
  if (!sight) return;
  seenSights.push(sight);
  view = "chase";
  scene.explore(sight);
  sound.whoosh();
  renderReadout();
}

function renderTheme() {
  applyTheme(theme);
  els.themeButton.setAttribute("aria-pressed", String(theme === "light"));
  scene?.setTheme(theme === "light");
}

function toggleSound() {
  sound.setOn(!sound.on); // `on` changes at once, the fade takes a moment
  els.soundButton.setAttribute("aria-pressed", String(sound.on));
}

function renderCountdown() {
  if (!els.dialog.open || !result.city || result.passes.length === 0) return;
  const now = new Date();
  const [first] = result.passes;
  const { timeZone } = result.city;
  // Once a pass is over the next one takes its place, and at midnight "tomorrow" becomes "today".
  const over = now > first.end.time;
  if (over || passDay(first, timeZone, now) !== passDay(first, timeZone, result.computedAt)) refreshPasses();
  else setText(els.countdown, describeCountdown(result.passes[result.selected], now));
}

// Runs by itself while the visitor may be typing or reading, so it keeps the chosen pass and the focus.
function refreshPasses() {
  const chosen = result.passes[result.selected].start.time;
  computePasses(result.city);
  const index = result.passes.findIndex(({ start }) => Math.abs(start.time - chosen) < SAME_PASS_MS);
  selectPass(Math.max(index, 0));
  updateClouds();
}

function setStatus(key) {
  statusKey = key;
  els.status.textContent = key ? t(key) : "";
}

function renderResult() {
  const { city, passes, computedAt } = result;
  els.result.hidden = !city;
  if (!city) return;

  els.resultCity.textContent = city.name ?? t("yourLocation");
  const found = passes.length > 0;
  els.passDetails.hidden = !found;
  els.noPass.hidden = found;
  if (!found) return;

  const pass = passes[result.selected];
  els.nextDay.textContent = passDay(pass, city.timeZone, computedAt);
  els.nextTime.textContent = passTime(pass, city.timeZone);
  els.nextPass.textContent = describeNextPass(pass);
  els.verdict.replaceChildren(qualityBadge(pass), textSpan("sky-note", ""));
  els.sky.replaceChildren(createSkyView(result.track, compassNames()));
  renderCountdown();
  els.morePasses.replaceChildren(...passes.slice(0, MAX_PASSES).map(passRow));
  renderSky();
}

// Fills in the forecast without rebuilding the list, because it arrives later than the passes.
function renderSky() {
  const { passes, selected, clouds } = result;
  const skyOf = (pass) => {
    const sky = skyAt(clouds, pass.start.time);
    return sky ? t(SKY_KEYS[sky]) : "";
  };
  const sky = skyOf(passes[selected]);
  els.verdict.lastElementChild.textContent = sky && t("forecast", { sky: sky.toLocaleLowerCase(getLanguage()) });
  els.morePasses.querySelectorAll(".row-sky").forEach((note, index) => {
    note.textContent = skyOf(passes[index]);
  });
}

// The passes are already on screen; without an answer the page just does not mention the sky.
async function updateClouds() {
  const { city } = result;
  try {
    const clouds = await loadClouds(city);
    if (result.city !== city) return;
    result.clouds = clouds;
  } catch {
    return;
  }
  if (result.passes.length > 0) renderSky();
}

function qualityBadge(pass) {
  const quality = passQuality(pass);
  return textSpan(`quality ${quality}`, t(QUALITY_KEYS[quality]));
}

function textSpan(className, text) {
  const span = document.createElement("span");
  span.className = className;
  span.textContent = text;
  return span;
}

function passRow(pass, index) {
  const { city, computedAt, selected } = result;
  const item = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  const when = `${passDay(pass, city.timeZone, computedAt)} ${passTime(pass, city.timeZone)}`;
  // The spaces keep the parts apart for screen readers.
  button.append(
    textSpan("row-when", when), " ", qualityBadge(pass), " ",
    textSpan("row-route", describePassRoute(pass)), " ", textSpan("row-sky", ""),
  );
  button.setAttribute("aria-pressed", String(index === selected));
  button.addEventListener("click", () => {
    selectPass(index);
    sound.whoosh();
    els.morePasses.children[index].firstElementChild.focus({ preventScroll: true });
  });
  item.append(button);
  return item;
}

// Shows one of the listed passes in the panel and in the sky above the city.
function selectPass(index) {
  const { city, passes } = result;
  result.selected = index;
  result.track = passes.length > 0 ? passTrack(orbit, city, passes[index]) : null;
  renderResult();
  scene?.showPass(city, result.track, cityLabel(city));
}

function cityLabel(city) {
  return city.name?.split(",")[0] ?? t("yourLocation");
}

function addToCalendar() {
  const { city, passes, selected } = result;
  const pass = passes[selected];
  downloadCalendarEvent({
    start: pass.start.time,
    end: pass.end.time,
    title: t("calendarTitle", { city: cityLabel(city) }),
    details: describeNextPass(pass),
  });
}

function renderLanguage() {
  applyTranslations();
  for (const button of els.langButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.lang === getLanguage()));
  }
  lastPlace = null; // a new language is not a new country
  renderReplayState();
  renderOpenButton();
  if (els.stationDialog.open) stationPanel.render();
  setStatus(statusKey);
  renderResult();
}

function setObserver(point) {
  observer = point;
  scene?.setObserver(point);
}

function computePasses(city) {
  result.city = city;
  result.computedAt = new Date();
  result.passes = findVisiblePasses(orbit, { lat: city.lat, lon: city.lon }, {
    from: result.computedAt,
    days: PASS_DAYS,
  });
}

function showCity(city, persist) {
  latestRequest += 1;
  if (persist) saveCity(city);
  setStatus(null);
  els.choices.replaceChildren();
  setObserver({ lat: city.lat, lon: city.lon });

  result.clouds = null;
  history.replaceState(history.state, "", linkForCity(location.href, city));
  computePasses(city);
  selectPass(0);
  updateClouds();
  sound.whoosh();
  if (persist) updateHome(city);
  els.resultCity.focus({ preventScroll: true });
}

function showChoices(cities) {
  setStatus("chooseCity");
  const items = cities.map((city) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = city.name;
    button.addEventListener("click", () => showCity(city, true));
    const item = document.createElement("li");
    item.append(button);
    return item;
  });
  els.choices.replaceChildren(...items);
}

async function onSearch(event) {
  event.preventDefault();
  const name = els.cityInput.value.trim();
  if (!name) return;

  const request = ++latestRequest;
  els.cityInput.blur(); // hides the phone keyboard, which would cover the results
  els.choices.replaceChildren();
  result.city = null;
  renderResult();
  setStatus("searching");

  let cities;
  try {
    cities = await searchCities(name, getLanguage());
  } catch {
    if (request === latestRequest) setStatus("searchError");
    return;
  }
  if (request !== latestRequest) return;

  if (cities.length === 0) setStatus("cityNotFound");
  else if (cities.length === 1) showCity(cities[0], true);
  else showChoices(cities);
}

function getPosition() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      timeout: GEOLOCATION_TIMEOUT_MS,
    });
  });
}

async function onLocate() {
  const request = ++latestRequest;
  els.choices.replaceChildren();
  setStatus("locating");

  let position;
  try {
    position = await getPosition();
  } catch (error) {
    if (request !== latestRequest) return;
    const denied = error.code === 1; // PERMISSION_DENIED
    setStatus(denied ? "locationDenied" : "locationUnavailable");
    return;
  }

  if (request !== latestRequest) return;

  // Not saved: only a city the user chose by name is remembered.
  showCity(
    {
      name: null,
      lat: position.coords.latitude,
      lon: position.coords.longitude,
      timeZone: browserTimeZone(),
    },
    false,
  );
}

// The main button counts down to the saved city, so that is the city it opens.
function openDialog(city = home?.city ?? result.city) {
  if (clock.replaying) toggleReplay();
  els.cityInput.value = "";
  setStatus(null);
  els.choices.replaceChildren();
  els.dialog.showModal();
  if (city) showCity(city, false);
  else els.cityInput.focus();
}

// Tells the camera which part of the screen is hidden behind an open panel.
function updateCovered() {
  const open = [els.dialog, els.stationDialog].find((dialog) => dialog.open);
  const panel = open && { width: open.offsetWidth, height: open.offsetHeight };
  scene?.setCovered(coveredBy(panel, { width: innerWidth, height: innerHeight }));
}

async function startScene() {
  sceneStarted = true;
  const created = createScene(els.scene, { orbit, sunPosition, clock, onFree });
  try {
    await created.ready;
    scene = created;
    updateCovered();
    els.views.hidden = false;
    renderTheme();
  } catch {
    created.dispose();
    els.webglNote.hidden = false;
    return;
  }
  if (observer) scene.setObserver(observer);
  if (els.dialog.open && result.city) scene.showPass(result.city, result.track, cityLabel(result.city));
}

function noteOrbitAge(stale) {
  els.staleNote.hidden = !stale;
  refreshOrbitAt = Date.now() + (stale ? ORBIT_RETRY_MS : ORBIT_REFRESH_MS);
}

// A page left open for days would otherwise keep flying on its first, ageing orbit data.
async function refreshOrbit() {
  if (Date.now() < refreshOrbitAt) return;
  refreshOrbitAt = Infinity; // one request at a time
  try {
    const tle = await loadTle();
    orbit.update(tle);
    noteOrbitAge(tle.stale);
  } catch {
    noteOrbitAge(true); // the old data still works, only less exactly
  }
  upcoming = null;
  updateHome(home?.city ?? null);
}

async function start() {
  els.tleError.hidden = true;
  els.readout.hidden = false;
  renderReadout();
  try {
    const tle = await loadTle();
    orbit = createOrbit(tle);
    noteOrbitAge(tle.stale);
  } catch {
    els.readout.hidden = true;
    els.tleError.hidden = false;
    return;
  }
  els.buttons.hidden = false;
  arrivedAt ??= performance.now();
  updateHome(loadSavedCity());
  renderNextPlace();
  renderReadout();
  if (!sceneStarted) startScene();
  if (linkedCity) openDialog(linkedCity);
}

function wireEvents() {
  for (const button of els.langButtons) {
    button.addEventListener("click", () => {
      setLanguage(button.dataset.lang);
      renderLanguage();
    });
  }
  els.retryButton.addEventListener("click", start);
  els.openButton.addEventListener("click", () => openDialog());
  els.replayButton.addEventListener("click", toggleReplay);
  for (const button of els.viewButtons) {
    button.addEventListener("click", () => chooseView(button.dataset.view));
  }
  els.exploreButton.addEventListener("click", explore);
  els.followButton.addEventListener("click", () => {
    scene.follow();
    sound.whoosh();
  });
  els.soundButton.addEventListener("click", toggleSound);
  els.themeButton.addEventListener("click", () => {
    theme = theme === "light" ? "dark" : "light";
    renderTheme();
  });
  els.openStation.addEventListener("click", stationPanel.open);
  els.closeStation.addEventListener("click", () => els.stationDialog.close());
  document.addEventListener("click", (event) => {
    if (event.target.closest("button")) sound.tap();
  });
  els.closeButton.addEventListener("click", () => els.dialog.close());
  els.dialog.addEventListener("close", () => scene?.hidePass());
  // The sheet fills the whole dialog, so a click on the dialog itself is a click on the backdrop.
  // Listening to the press, not the click, lets a text selection end outside the sheet.
  for (const dialog of [els.dialog, els.stationDialog]) {
    dialog.addEventListener("pointerdown", (event) => {
      if (event.target === dialog) dialog.close();
    });
  }
  // Fires when a panel opens, closes or changes its height.
  const panelSize = new ResizeObserver(updateCovered);
  for (const dialog of [els.dialog, els.stationDialog]) panelSize.observe(dialog);
  els.calendarButton.addEventListener("click", addToCalendar);
  els.form.addEventListener("submit", onSearch);
  els.locateButton.addEventListener("click", onLocate);
}

initLanguage();
const firstCity = linkedCity ?? loadSavedCity();
if (firstCity) observer = { lat: firstCity.lat, lon: firstCity.lon };
renderTheme();
renderLanguage();
wireEvents();
setInterval(() => {
  renderReadout();
  renderNextPlace();
  renderOpenButton();
  renderCountdown();
  refreshOrbit();
  if (scene) sound.setNight(1 - scene.sunlight());
}, TICK_MS);
setInterval(renderCounter, FAST_TICK_MS);
start();
