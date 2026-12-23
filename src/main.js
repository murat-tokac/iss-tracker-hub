import "@fontsource-variable/instrument-sans";
import "./style.css";
import { applyTranslations, formatNumber, getLanguage, initLanguage, setLanguage, t } from "./i18n.js";
import { createOrbit, findVisiblePasses, sunPosition } from "./orbit.js";
import {
  browserTimeZone,
  describeNextPass,
  describePassRow,
  loadSavedCity,
  saveCity,
  searchCities,
} from "./passes.js";
import { describePlace } from "./place.js";
import { createScene } from "./scene.js";
import { loadTle } from "./tle.js";

const PASS_DAYS = 5;
const MORE_PASSES = 4;
const TICK_MS = 1000;
const GEOLOCATION_TIMEOUT_MS = 15_000;

const $ = (id) => document.getElementById(id);
const els = {
  scene: $("scene"),
  readout: $("readout"),
  place: $("place"),
  motion: $("motion"),
  tleError: $("tle-error"),
  retryButton: $("retry-button"),
  openButton: $("open-passes"),
  staleNote: $("stale-note"),
  webglNote: $("webgl-note"),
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
  morePasses: $("more-passes"),
};

let orbit = null;
let scene = null; // set only once the scene is ready, so UI code can call it freely
let sceneStarted = false;
let observer = null;
let latestRequest = 0; // a slow answer is ignored once a newer search or location request started
let statusKey = null;
const result = { city: null, passes: [], computedAt: null };

function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

function renderReadout() {
  if (!orbit) {
    setText(els.place, t("loading"));
    setText(els.motion, "");
    return;
  }
  const sample = orbit.at(new Date());
  const place = describePlace(sample.lat, sample.lon)[getLanguage()];
  setText(els.place, t("overPlace", { place }));
  setText(
    els.motion,
    t("motion", {
      speed: formatNumber(Math.round(sample.speedKmh / 10) * 10),
      alt: formatNumber(Math.round(sample.altKm)),
    }),
  );
}

function setStatus(key) {
  statusKey = key;
  els.status.textContent = key ? t(key) : "";
}

function listItem(text) {
  const item = document.createElement("li");
  item.textContent = text;
  return item;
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

  els.nextPass.textContent = describeNextPass(passes[0], city.timeZone, computedAt);
  const more = passes.slice(1, 1 + MORE_PASSES);
  els.morePasses.replaceChildren(
    ...more.map((pass) => listItem(describePassRow(pass, city.timeZone, computedAt))),
  );
}

function renderLanguage() {
  applyTranslations();
  for (const button of els.langButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.lang === getLanguage()));
  }
  renderReadout();
  setStatus(statusKey);
  renderResult();
}

function setObserver(point) {
  observer = point;
  scene?.setObserver(point);
}

function showCity(city, persist) {
  latestRequest += 1;
  if (persist) saveCity(city);
  setStatus(null);
  els.choices.replaceChildren();
  setObserver({ lat: city.lat, lon: city.lon });

  const computedAt = new Date();
  result.city = city;
  result.computedAt = computedAt;
  result.passes = findVisiblePasses(orbit, { lat: city.lat, lon: city.lon }, {
    from: computedAt,
    days: PASS_DAYS,
  });
  renderResult();
  els.resultCity.focus();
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

function openDialog() {
  els.cityInput.value = "";
  setStatus(null);
  els.choices.replaceChildren();
  els.dialog.showModal();
  const city = result.city ?? loadSavedCity();
  if (city) showCity(city, false);
  else els.cityInput.focus();
}

async function startScene() {
  sceneStarted = true;
  const created = createScene(els.scene, { orbit, sunPosition });
  try {
    await created.ready;
    scene = created;
  } catch {
    created.dispose();
    els.webglNote.hidden = false;
    return;
  }
  if (observer) scene.setObserver(observer);
}

async function start() {
  els.retryButton.disabled = true;
  renderReadout();
  try {
    const tle = await loadTle();
    orbit = createOrbit(tle);
    els.staleNote.hidden = !tle.stale;
  } catch {
    els.readout.hidden = true;
    els.tleError.hidden = false;
    return;
  } finally {
    els.retryButton.disabled = false;
  }
  els.readout.hidden = false;
  els.tleError.hidden = true;
  els.openButton.hidden = false;
  renderReadout();
  if (!sceneStarted) startScene();
}

function wireEvents() {
  for (const button of els.langButtons) {
    button.addEventListener("click", () => {
      setLanguage(button.dataset.lang);
      renderLanguage();
    });
  }
  els.retryButton.addEventListener("click", start);
  els.openButton.addEventListener("click", openDialog);
  els.closeButton.addEventListener("click", () => els.dialog.close());
  // The sheet fills the whole dialog, so a click on the dialog itself is a click on the backdrop.
  // Listening to the press, not the click, lets a text selection end outside the sheet.
  els.dialog.addEventListener("pointerdown", (event) => {
    if (event.target === els.dialog) els.dialog.close();
  });
  els.form.addEventListener("submit", onSearch);
  els.locateButton.addEventListener("click", onLocate);
}

initLanguage();
const savedCity = loadSavedCity();
if (savedCity) observer = { lat: savedCity.lat, lon: savedCity.lon };
renderLanguage();
wireEvents();
setInterval(renderReadout, TICK_MS);
start();
