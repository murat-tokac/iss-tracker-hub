# Changelog

All notable changes to ISS Tracker Hub will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.3.0] - Unreleased

### Added
- Passes are labelled weak, good or very good, from their height and length.
- The cloud forecast at the time of each pass, from Open-Meteo.
- The chosen city is kept in the address, so a link opens the same city.
- Lint, tests and build run on every push and pull request.

### Fixed
- The station is no longer cut off at the edge of a phone screen or hidden behind an open panel.
- The city search shows only towns and cities, not mountains or airports.
- A failed service worker registration is caught.

## [2.2.1] - 2026-12-24

### Fixed
- The orbit data renews itself while the page stays open, instead of ageing until a reload.
- When a pass ends with the panel open, the chosen pass, a search in progress and the keyboard focus are kept. The day names also change at midnight.
- Clouds no longer turn speckled when they fade behind a city or up close.
- With a panel open, the top bar no longer lies unreadable on the Earth in the light theme.
- The light theme no longer starts with a dark flash.
- "Try again" shows that it is loading.

### Changed
- The main button says that its countdown is for a pass, and the city field shows an example.

## [2.2.0] - 2026-12-24

### Added
- Sharp satellite pictures of the area in view, day and night, loaded from NASA GIBS while flying.
- Three views: behind the station, out of its window, and the whole globe.
- Free exploring: drag or zoom to let go of the station and go down to the ground, then return with one button.
- "Explore": flies to one of 17 famous places that is in daylight now, with a sentence about it. While exploring, the title names the place in view.
- Arrow keys move the view, + and - zoom, Escape goes back to the station.
- NASA's two official live streams from the station, and facts about it with their source.
- Quiet generated sound, off until turned on. A bell rings when the station reaches a new country.
- Light theme, remembered on the device.

### Changed
- Thin cloud is drawn more lightly, because cold winter ground looked like cloud.

### Fixed
- English place names take "the" where they should.
- The time to the next country is exact to the second instead of up to ten seconds late.

## [2.1.0] - 2026-12-24

### Added
- Real clouds, updated every three hours, with shadows and sunset colours.
- "Watch its last orbit": the last 92 minutes in 45 seconds, ending at the live position.
- A live counter of the distance flown since the visitor arrived.
- Choosing a city flies the camera there and draws the next pass above it, with a countdown and a drawing of where to look in the sky.
- The next country or sea on the way, and the countdown to the saved city's next pass on the main button.
- Every listed pass can be picked and drawn in the sky, or added to a calendar with a reminder.
- Drawing resolution drops on slow devices, and fast screens no longer render more frames than needed.

### Fixed
- Predicted orbits dated days ahead are refused. One backup source serves them, which moved pass times by minutes whenever CelesTrak was unavailable. wheretheiss.at is now the first backup.

### Changed
- The camera now flies close behind the station, facing the sunlit edge of the Earth. Zooming out still shows the whole globe.
- Night side: natural colours and city lights only, without the blue tint of the source photo.

## [2.0.0] - 2026-12-24

### Changed
- Rebuilt from scratch as a single full-screen three.js Earth scene with real day and night, live ISS motion computed per frame in the browser with SGP4 (`satellite.js`) from CelesTrak TLE data, a sentence stating what the station is flying over, and visible pass times for a chosen city.
- GitHub Pages workflow now runs `npm test` and `npm run build` on Node 22.

### Fixed
- Visible pass predictions now require at least 10 degrees elevation, a sunlit station, and a dark sky (Sun at or below -6 degrees); v1 marked passes as visible without checking darkness or sunlight.

### Added
- Automated tests (`node --test`) checking visible passes against Heavens-Above reference data, Sun position, orbital bounds, and TLE validation.

## [1.0.0] - 2025-12-25

### 🎉 Initial Production Release

This release marks the first stable version of ISS Tracker Hub, featuring comprehensive
refactoring, security fixes, and professional-grade documentation.

### Session 2 Changes (Dec 25, 2025)

#### Fixed
- **3D Trajectory Lines** - Fixed antimeridian crossing issue causing chaotic lines
- **2D ISS Marker** - Added z-index fixes for MapLibre marker visibility
- **NASA Live Streams** - Updated YouTube video IDs to current working streams

#### Added
- **Intro Animation** (`src/ui/intro.js`) - Premium loading screen on first visit
- **Motion Utilities** (`src/utils/motionUtils.js`) - Reusable animation helpers
- **Temporary Follow Pause** - Globe can be interacted with, resumes follow after 5s
- **Locked Languages** - Settings shows unavailable languages with "Coming Soon"

#### Improved
- **Stars Rendering** - Much larger sphere (5000 units) for realistic look at any zoom
- **Button Micro-interactions** - Hover scale and active press effects
- **Scroll Reveal animations** - CSS classes for staggered entrance animations

### Added
- **Centralized Utilities** (`src/utils/utils.js`)
  - Common helper functions (fmtNum, fmtInt, pad2, fmtHMS)
  - Coordinate utilities (clampLat, normalizeLon, haversineDistance)
  - Safe localStorage wrapper with error handling
  - Debounce and throttle functions
  - DOM builder helper (buildEl)

- **Expanded Configuration** (`src/constants/config.js`)
  - Centralized API endpoints
  - ISS constants (NORAD ID, orbital parameters)
  - Globe and Map settings
  - UI timing configuration
  - Storage key management
  - Frozen config objects for immutability

- **Animation System** (`src/styles/animations.css`)
  - View mode transitions (2D ↔ 3D fade)
  - ISS marker pulse animation
  - Loading spinners (spinner, dots, skeleton)
  - Modal slide animations
  - Toast notification transitions
  - Reduced motion media query support (A11y)

- **Dynamic Crew Fetching** (`src/services/crew.js`)
  - Live crew data from Open Notify API
  - Agency detection heuristics
  - Fallback to static data for offline mode

- **ESLint Configuration** (`.eslintrc.json`)
  - Code style enforcement
  - ES2022 module support
  - Sensible rule defaults

- **Comprehensive README**
  - Feature table
  - Quick start guide
  - Tech stack documentation
  - Project structure diagram
  - Configuration instructions
  - PWA capabilities explanation

### Changed
- **Updated Dependencies**
  - Vite: 5.4.0 → 6.2.0 (security fix for esbuild vulnerability)
  - date-fns: 2.30.0 → 4.1.0 (major version upgrade)
  - Added ESLint 8.57.0

- **Security Improvements**
  - Changed Open Notify API from HTTP to HTTPS
  - Removed API key exposure from console logs
  - Enhanced .gitignore with security patterns

- **i18n Enhancements**
  - Added missing translation keys (nasaNote, skinRealistic, skinLiquid, skinCyberpunk)
  - Both TR and EN dictionaries updated

### Fixed
- **Duplicate startMotion() Call** in boot.js
  - Motion system was being initialized twice, causing potential performance issues
  - Removed duplicate call, keeping the more comprehensive instance

- **Hardcoded Turkish Strings**
  - NASA note text now uses i18n system with fallback

### Security
- CVE-2024-XXXX: esbuild development server vulnerability mitigated by Vite 6.x upgrade
- API keys no longer partially exposed in browser console

---

## [0.3.3] - 2025-12-15

### Added
- Mobile bottom navigation bar
- GitHub Pages compatibility fixes
- Network status indicators
- Landing hero component

### Changed
- 3D Globe singleton pattern improvements
- Pass card redesign

---

## [0.3.2] - 2025-12-10

### Added
- PWA Phase 2: Runtime caching with Workbox
- Offline/stale data indicators

---

## [0.3.1] - 2025-12-05

### Added
- i18n Phase 2: Full TR/EN translation
- Smart unit conversion (km/h for TR, mph for EN)

---

## [0.3.0] - 2025-12-01

### Added
- 3D Globe visualization with Globe.gl
- SGP4 pass prediction calculations
- Weather integration (Open-Meteo)

---

## [0.2.0] - 2025-11-15

### Added
- MapLibre GL integration
- Real-time ISS tracking
- 3-tier API fallback system

---

## [0.1.0] - 2025-11-01

### Added
- Initial project setup
- Basic HTML/CSS/JS structure
- Vite build system
