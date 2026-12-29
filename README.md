# Orbital View

[![CI](https://github.com/marcelb-dev/orbital-view/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/marcelb-dev/orbital-view/actions/workflows/ci.yml)

Real-time 3D tracker for the International Space Station.

**[Live demo](https://marcelb-dev.github.io/orbital-view/)**

![Orbital View globe with the ISS and its trajectory](docs/hero.png)

The client is React and TypeScript. It loads the ISS general-perturbations (GP) element set, propagates that set with SGP4, and draws the station on a 3D Earth that fills the browser viewport, with a floating catalog panel for the title, lock-on control, live telemetry, and catalog sync.

## Highlights

- **GP CSV orbit propagation.** The app parses the ISS CelesTrak GP CSV, builds a satellite.js `SatRec` with `json2satrec`, and samples SGP4 latitude, longitude, altitude, and speed once a second.
- **Separate data pipeline, bundled fallback.** [orbital-view-data](https://github.com/marcelb-dev/orbital-view-data) refreshes the CelesTrak GP CSV every 6 hours. If that feed fails, times out, or is invalid, the app uses the snapshot in `public/data`. Catalog sync shows a Current / Aging / Stale badge from the element-set `EPOCH`. An open tab checks for newer published data every 10 minutes and updates in place.
- **Trackball controls and tests.** A drag spins the globe freely, desktop roll uses right-drag or Shift-drag, a two-finger twist rolls the camera, and Vitest covers orbit math, catalog loading, status bar freshness, and globe controls.

## CelesTrak

CelesTrak is a public satellite-tracking service started in 1985 by Dr. T.S. Kelso. It mirrors the catalog kept by the US Space Force 18th Space Defense Squadron — the same NORAD element sets Space-Track publishes — and it does not need an API key.

The station is listed as `ISS (ZARYA) · NORAD 25544`. Zarya was the first ISS module, launched in November 1998, and the catalog kept that name. `25544` is the permanent NORAD catalog number for that object.

## Live catalog feed

The browser does not call CelesTrak. It first loads the live feed published by [orbital-view-data](https://github.com/marcelb-dev/orbital-view-data):

- `https://marcelb-dev.github.io/orbital-view-data/iss-gp.csv`
- `https://marcelb-dev.github.io/orbital-view-data/iss-gp-meta.json`

That repository runs the automated six-hour CelesTrak pipeline, validates each download, and republishes GitHub Pages when the ISS element set changes. If the remote feed request fails, times out, or returns invalid GP data, the app falls back to the bundled snapshot in `public/data/iss-gp.csv` and `public/data/iss-gp-meta.json`. Refresh metadata always comes from the same source as the CSV that actually loaded.

While the tab is visible, the app checks the published metadata every 10 minutes and pauses that check while the tab is hidden. When newer data is published, it loads the CSV and swaps the element set in place, so an open tab does not need a manual reload. Camera, zoom, selection, toggles, and an open catalog popover stay as they are. A failed background check keeps the current data and tries again on the next interval.

GP CSV is the current element format: one row of mean elements plus the drag term `BSTAR`, in place of the legacy two-line element set. Six hours is enough for a low-Earth orbit and avoids a CelesTrak request on every page view.

The catalog popover shows two clocks. Last refresh is the age of `syncedAt` from the feed that supplied the CSV. CelesTrak data age and the Current / Aging / Stale badge come from `EPOCH`, the UTC time the element set was generated. Data under 24 hours old is current, 24 to 72 hours is aging, and older than 72 hours is stale.

## Orbit

A GP row is a mean orbit at `EPOCH`, not a position. `MEAN_MOTION`, `ECCENTRICITY`, `INCLINATION`, `RA_OF_ASC_NODE`, `ARG_OF_PERICENTER`, `MEAN_ANOMALY`, `BSTAR`, and the mean-motion derivatives are the SGP4 inputs. `src/services/orbit/orbitModel.ts` turns the parsed record into a satellite.js `SatRec` with `json2satrec`. `propagate` returns Earth-centered inertial position and velocity. `gstime` and `eciToGeodetic` convert that to latitude, longitude, and altitude, and speed is the magnitude of the velocity. The page samples this once a second from the loaded element set, so it never calls CelesTrak for a position.

One ISS revolution is `1440 / MEAN_MOTION` minutes. `computeOrbitRing` samples that period in the Earth frame at the current time, so the path is a closed 3D ring through the live station. `three-globe` unwraps ±180° before it interpolates, so the ring stays one continuous path. A small gold chevron pulses forward along that ring in the same color as the ISS position ping; its place and heading come from later SGP4 samples in 3D, so the travel direction stays readable through dateline crossings.

The Orbit trail switch starts off and keeps that single ring. Turning it on replaces the ring with 3 past Earth-fixed revolutions and 1 future revolution by default. The settings popover can set past and future counts independently to Off, 1, 3, 6, or 10. Older past orbits and later future orbits fade by opacity, the future path uses the station gold, and tracks split at ±180° so a dateline crossing cannot draw a chord across the globe.

## Globe

`src/components/Globe/view/` mounts `globe.gl` in a WebGL canvas that fills the viewport: Blue Marble imagery, a cyan atmosphere, the live ISS marker, and the orbital path. The globe is lit from the Sun’s real position for the current UTC time, with a soft day/night terminator and city lights on the night side. The camera opens on the station. Drag and zoom stay with the user after that. A drag spins the globe freely around the screen axes, including over the poles, and a right-drag, Shift-drag, or two-finger twist rolls the view. Recenter and Lock on ISS ease the camera back to north-up. A lock-on toggle follows the station, keeps the current zoom, and returns after a drag. Recenter flies the camera back to the live station at the default zoom. A first visit shows a short hint card for drag, zoom, and the ISS name. After it closes, the existing controls button pulses and its popover can open the short hint again. That same popover still lists the full set, including roll and reset. On phones, Refresh reloads the page because a downward swipe rotates the globe instead of pulling to refresh. If WebGL cannot start, the page shows a fallback notice and keeps live telemetry visible.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies. |
| `npm run dev` | Dev server at `http://localhost:5173/orbital-view/`. |
| `npm test` | Vitest, once. |
| `npm run lint` | ESLint. Warnings fail the run. |
| `npm run build` | Typecheck, then production build. |

## Layout

`App.tsx` composes MissionShell through its feature entry point. Globe, ControlsHint, the status bar, MissionShell, and ISS are grouped under `src/components/` by model, view-model, and view where those layers apply. ISS keeps its identity and presentation data in `model/` and its Three.js renderers, label styles, and tests in `view/`, with no view-model layer because it has no UI state of its own. Each feature's `index.ts` exports its public entry points. Data loading/parsing is under `src/services/`, and the reusable orbit calculations stay in `src/services/orbit/`, separate from the ISS component folders. `vite.config.ts` sets `base` to `/orbital-view/`.

## Credits

3D ISS model attribution is in [`public/models/ATTRIBUTION.md`](public/models/ATTRIBUTION.md). Earth texture attribution is in [`public/textures/ATTRIBUTION.md`](public/textures/ATTRIBUTION.md). Orbital elements come from [CelesTrak](https://celestrak.org/). Day imagery is NASA Blue Marble. Night imagery is NASA Black Marble / Earth at Night.

## License

This project is licensed under the [MIT License](LICENSE).
