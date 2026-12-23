# ISS Tracker Hub

Fly along with the International Space Station: a live 3D view with real day and night and real clouds, a sentence saying what it is flying over, its last orbit in 45 seconds, and visible passes drawn above a chosen city.

https://murat-tokac.github.io/iss-tracker-hub/

![](public/preview.jpg)

## How it works

The app downloads a Two-Line Element set (TLE) from CelesTrak (with `wheretheiss.at` and `tle.ivanstanojevic.me` as fallbacks) and caches it in `localStorage` for 6 hours (usable while the data is under 7 days old). Instead of polling a position API, `satellite.js` runs SGP4 in the browser to compute the station's position every frame.

A pass counts as visible only when the station is at least 10 degrees up, still in sunlight outside Earth's shadow, and the observer's sky is dark (Sun at or below -6 degrees). Pass predictions are checked in `test/orbit.test.js` against Heavens-Above reference passes for Ankara.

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
- Live cloud maps by Matt Eason, contains modified EUMETSAT data
- Earth textures from the three-globe package
- ISS model by NASA, compressed from 44 MB to 3 MB

It began as a first-year homework about fetching data from an API.
