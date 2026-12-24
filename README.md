# ISS Tracker

**[Live demo: murat-tokac.github.io/iss-tracker-hub](https://murat-tokac.github.io/iss-tracker-hub/)**

[![Tests](https://github.com/murat-tokac/iss-tracker-hub/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/murat-tokac/iss-tracker-hub/actions/workflows/test.yml)
[![Deploy](https://github.com/murat-tokac/iss-tracker-hub/actions/workflows/deploy.yml/badge.svg)](https://github.com/murat-tokac/iss-tracker-hub/actions/workflows/deploy.yml)

Fly along with the International Space Station, live, in the browser.

![The station above the Earth](public/preview.jpg)

| Out of the window | Down to the ground | Light theme |
| --- | --- | --- |
| ![Horizon seen from the station](docs/window.jpg) | ![Satellite picture up close](docs/ground.jpg) | ![The globe in the light theme](docs/light.jpg) |

## Features

- The real position of the station, computed every frame, with real day, night and clouds
- Follow it, look out of its window, or let go and explore the Earth yourself
- "Explore" flies to a famous place that is in daylight right now
- Sharp NASA satellite pictures that load for the area in view
- When it will be visible from your city, where to look, and a calendar reminder
- How good each pass is (weak, good, very good) and whether the sky should be clear
- A link that opens the passes of the chosen city for someone else
- Its last orbit replayed in 45 seconds
- NASA's live cameras on the station, and facts about life on board
- Generated ambient sound, light and dark themes, Turkish and English
- No account, no API key and no backend

## Architecture

A static page without a backend. Everything is calculated in the browser from a few public services:

```mermaid
flowchart LR
  tle[CelesTrak and two backups] --> orbit[orbit.js: SGP4]
  orbit --> scene[scene.js: three.js]
  orbit --> passes[visible passes]
  search[Open-Meteo city search] --> passes
  weather[Open-Meteo cloud forecast] --> panel[city panel]
  passes --> panel
  passes --> scene
  gibs[NASA GIBS and live clouds] --> scene
```

`src/main.js` connects the parts. The orbit data is required; every other service is optional, and without it only its own part is missing.

- `src/orbit.js` - SGP4 propagation, sun position, and visible pass calculation
- `src/tle.js` - TLE fetching, parsing, and `localStorage` caching
- `src/place.js` - name of the country or sea below a point
- `src/scene.js` and `src/scene/` - the 3D view: Earth, atmosphere, station, orbit line, camera
- `src/scene/camera-rig.js` - the views, free exploring and touch controls
- `src/scene/framing.js` - keeps the station clear of the screen edges and open panels
- `src/scene/detail.js` - sharp satellite pictures of the area in view
- `src/station-panel.js` - live cameras and facts
- `src/sights.js` - the places "Explore" flies to
- `src/sound.js` - generated ambient sound and effects
- `src/theme.js` - light and dark themes
- `src/clock.js` - the time shown by the page: now, or the replay of the last orbit
- `src/sky-view.js` - the drawing of where to look in the sky
- `src/passes.js` - city search and the wording of pass times
- `src/pass-quality.js` - the limits for a weak, good or very good pass
- `src/weather.js` - cloud forecast for the time of a pass
- `src/city-link.js` - the chosen city in the address
- `src/i18n.js` - Turkish and English texts
- `src/main.js` - connects the page to the modules above

## Technical decisions

**SGP4 in the browser instead of a position API.** An API gives one point per request, so a smooth picture needs constant polling, and it cannot say when the station will pass over a city. A Two-Line Element set (TLE) describes the whole orbit in two lines. `satellite.js` runs the standard SGP4 model on it, which gives the position for every frame, the replay of the last orbit and the passes of the next five days from a single small download.

**Orbit data with backups.** The TLE comes from CelesTrak, then `wheretheiss.at`, then `tle.ivanstanojevic.me`. It is kept in `localStorage` for 6 hours and renewed while the page stays open. If nothing answers, saved data up to 7 days old is used with a note on the page. Data dated more than 12 hours ahead is refused: one backup serves predicted orbits, which moved pass times by minutes.

**Passes checked against Heavens-Above.** A pass counts only when the station is at least 10 degrees up, still in sunlight, and the sky at the city is dark (Sun at or below -6 degrees). `test/orbit.test.js` compares four consecutive passes over Ankara with the ones published by Heavens-Above: start, peak and end within 15 seconds, height within 1 degree.

**Sharp ground without a tile engine.** One photo of the whole Earth is too soft up close (about 10 km per pixel). The page asks [NASA GIBS](https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api) for one square picture of the area in view and swaps it when the view moves on. From afar the shader takes only the fine structure from it, so its colours never clash with the photo around it.

**Little leaves the device.** A position from "Use my location" is never written into the shareable link, and the weather request rounds it to about 10 km. The YouTube player loads only after pressing play. The sound is generated with the Web Audio API.

## Run it

Requires Node.js 20 or newer.

```sh
npm install
npm run dev
npm test
```

## Credits

- CelesTrak
- satellite.js
- three.js
- Natural Earth via world-atlas
- Open-Meteo city search and weather forecast
- Satellite pictures from NASA GIBS (Blue Marble, Black Marble)
- Live streams and station facts by NASA
- Live cloud maps by Matt Eason, contains modified EUMETSAT data
- Earth textures from the three-globe package
- ISS model by NASA, compressed from 44 MB to 3 MB

It began as a first-year homework about fetching data from an API.
