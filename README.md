# ISS Tracker Hub

A full-screen 3D view of the Earth with real day and night, the International Space Station moving on it, a sentence saying what it is flying over, and visible pass times for a chosen city.

https://murat-tokac.github.io/iss-tracker-hub/

![](public/preview.jpg)

## How it works

The app downloads a Two-Line Element set (TLE) from CelesTrak (with `tle.ivanstanojevic.me` as fallback) and caches it in `localStorage` for 6 hours (usable while the data is under 7 days old). Instead of polling a position API, `satellite.js` runs SGP4 in the browser to compute the station's position every frame.

A pass counts as visible only when the station is at least 10 degrees up, still in sunlight outside Earth's shadow, and the observer's sky is dark (Sun at or below -6 degrees). Pass predictions are checked in `test/orbit.test.js` against Heavens-Above reference passes for Ankara.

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
- `src/place.js`
- `src/scene.js` and `src/scene/`
- `src/passes.js`
- `src/i18n.js`
- `src/main.js`

## Credits

- CelesTrak
- satellite.js
- three.js
- Natural Earth via world-atlas
- Open-Meteo geocoding
- Earth textures from the three-globe package
- ISS model: TODO-MODEL-SOURCE

It began as a first-year homework about fetching data from an API.
