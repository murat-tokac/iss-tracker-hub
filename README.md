# ISS Tracker

[![Tests](https://github.com/murat-tokac/iss-tracker-hub/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/murat-tokac/iss-tracker-hub/actions/workflows/test.yml)
[![Deploy](https://github.com/murat-tokac/iss-tracker-hub/actions/workflows/deploy.yml/badge.svg)](https://github.com/murat-tokac/iss-tracker-hub/actions/workflows/deploy.yml)

Fly along with the International Space Station, live, in the browser.

**[Open the live page](https://murat-tokac.github.io/iss-tracker-hub/)**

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
- Its last orbit replayed in 45 seconds
- NASA's live cameras on the station, and facts about life on board
- Generated ambient sound, light and dark themes, Turkish and English
- No account, no API key and no backend

## How it works

The app downloads a Two-Line Element set (TLE) from CelesTrak (with `wheretheiss.at` and `tle.ivanstanojevic.me` as fallbacks) and caches it in `localStorage` for 6 hours (usable while the data is under 7 days old). Instead of polling a position API, `satellite.js` runs SGP4 in the browser to compute the station's position every frame.

A pass counts as visible only when the station is at least 10 degrees up, still in sunlight outside Earth's shadow, and the observer's sky is dark (Sun at or below -6 degrees). Pass predictions are checked in `test/orbit.test.js` against Heavens-Above reference passes for Ankara.

Up close, one photo of the whole Earth is too soft (about 10 km per pixel). So the page asks [NASA GIBS](https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api) for one square picture of the area in view and swaps it when the view moves on. From afar the shader takes only the fine structure from it, so its colours never clash with the photo around it. Without GIBS the softer photo stays.

The sound is made with the Web Audio API, without audio files. The YouTube player loads only after pressing play.

Clouds come from [live-cloud-maps](https://github.com/matteason/live-cloud-maps), rebuilt every three hours from EUMETSAT satellite data. If that service is down, the Earth is shown without clouds.

## Run it

Requires Node.js 20 or newer.

```sh
npm install
npm run dev
npm test
```

## Structure

- `src/orbit.js` - SGP4 propagation, sun position, and visible pass calculation
- `src/tle.js` - TLE fetching, parsing, and `localStorage` caching
- `src/place.js` - name of the country or sea below a point
- `src/scene.js` and `src/scene/` - the 3D view: Earth, atmosphere, station, orbit line, camera
- `src/scene/camera-rig.js` - the views, free exploring and touch controls
- `src/scene/detail.js` - sharp satellite pictures of the area in view
- `src/station-panel.js` - live cameras and facts
- `src/sights.js` - the places "Explore" flies to
- `src/sound.js` - generated ambient sound and effects
- `src/theme.js` - light and dark themes
- `src/clock.js` - the time shown by the page: now, or the replay of the last orbit
- `src/sky-view.js` - the drawing of where to look in the sky
- `src/passes.js` - city search and the wording of pass times
- `src/i18n.js` - Turkish and English texts
- `src/main.js` - connects the page to the modules above

## Credits

- CelesTrak
- satellite.js
- three.js
- Natural Earth via world-atlas
- Open-Meteo geocoding
- Satellite pictures from NASA GIBS (Blue Marble, Black Marble)
- Live streams and station facts by NASA
- Live cloud maps by Matt Eason, contains modified EUMETSAT data
- Earth textures from the three-globe package
- ISS model by NASA, compressed from 44 MB to 3 MB

It began as a first-year homework about fetching data from an API.
