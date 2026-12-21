# orbital-view

[![Deploy to GitHub Pages](https://github.com/marcelb-dev/orbital-view/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/marcelb-dev/orbital-view/actions/workflows/deploy-pages.yml)

Real-time 3D satellite tracker for the International Space Station.

**[Live demo](https://marcelb-dev.github.io/orbital-view/)**

![Orbital View — live 3D ISS tracker](public/og-preview.png)

The client is React and TypeScript. It loads the ISS general-perturbations (GP) element set, propagates that set with SGP4, and draws the station on a 3D Earth that fills the browser viewport, with a floating catalog panel for the title, lock-on control, live telemetry, and catalog sync.

## Highlights

- **Zero-cost data pipeline.** [orbital-view-data](https://github.com/marcelb-dev/orbital-view-data) syncs CelesTrak GP elements on a six-hour schedule and publishes them to GitHub Pages. This repository deploys the static app to GitHub Pages.
- **Real-time 3D orbital view.** Three.js, three-globe, and satellite.js SGP4 propagate the live ISS state and draw it on a WebGL globe.
- **Tested TypeScript + React.** Strict TypeScript, a Vitest unit suite, ESLint, CI checks on pull requests, and a graceful WebGL fallback.

## CelesTrak

CelesTrak is a public satellite-tracking service started in 1985 by Dr. T.S. Kelso. It mirrors the catalog kept by the US Space Force 18th Space Defense Squadron — the same NORAD element sets Space-Track publishes — and it does not need an API key.

The station is listed as `ISS (ZARYA) · NORAD 25544`. Zarya was the first ISS module, launched in November 1998, and the catalog kept that name. `25544` is the permanent NORAD catalog number for that object.

## Live catalog feed

The browser does not call CelesTrak. It first loads the live feed published by [orbital-view-data](https://github.com/marcelb-dev/orbital-view-data):

- `https://marcelb-dev.github.io/orbital-view-data/iss-gp.csv`
- `https://marcelb-dev.github.io/orbital-view-data/iss-gp-meta.json`

That repository runs the automated six-hour CelesTrak pipeline, validates each download, and republishes GitHub Pages when the ISS element set changes. If the remote feed request fails, times out, or returns invalid GP data, the app falls back to the bundled snapshot in `public/data/iss-gp.csv` and `public/data/iss-gp-meta.json`. Refresh metadata always comes from the same source as the CSV that actually loaded.

GP CSV is the current element format: one row of mean elements plus the drag term `BSTAR`, in place of the legacy two-line element set. Six hours is enough for a low-Earth orbit and avoids a CelesTrak request on every page view.

The catalog popover shows two clocks. Last refresh is the age of `syncedAt` from the feed that supplied the CSV. CelesTrak data age and the Current / Aging / Stale badge come from `EPOCH`, the UTC time the element set was generated. Data under 24 hours old is current, 24 to 72 hours is aging, and older than 72 hours is stale.

## Orbit

A GP row is a mean orbit at `EPOCH`, not a position. `MEAN_MOTION`, `ECCENTRICITY`, `INCLINATION`, `RA_OF_ASC_NODE`, `ARG_OF_PERICENTER`, `MEAN_ANOMALY`, `BSTAR`, and the mean-motion derivatives are the SGP4 inputs. `src/services/orbit/orbitModel.ts` turns the parsed record into a satellite.js `SatRec` with `json2satrec`. `propagate` returns Earth-centered inertial position and velocity. `gstime` and `eciToGeodetic` convert that to latitude, longitude, and altitude, and speed is the magnitude of the velocity. The page samples this once a second from the loaded element set, so it never calls CelesTrak for a position.

One ISS revolution is `1440 / MEAN_MOTION` minutes. `computeOrbitRing` samples that period in the Earth frame at the current time, so the path is a closed 3D ring through the live station. `three-globe` unwraps ±180° before it interpolates, so the ring stays one continuous path. A small gold chevron pulses forward along that ring in the same color as the ISS position ping; its place and heading come from later SGP4 samples in 3D, so the travel direction stays readable through dateline crossings.

## Globe

`src/components/Globe/` mounts `globe.gl` in a WebGL canvas that fills the viewport: Blue Marble imagery, a cyan atmosphere, the live ISS marker, and the orbital path. The camera opens on the station. Drag and zoom stay with the user after that. A two-finger twist rolls the view clockwise or counter-clockwise, and a one-finger drag still moves the surface with the finger; Recenter and Lock on ISS ease that roll back to north-up. A lock-on toggle follows the station, keeps the current zoom, and returns after a drag. Recenter flies the camera back to the live station at the default zoom. On phones, Refresh reloads the page because a downward swipe rotates the globe instead of pulling to refresh. If WebGL cannot start, the page shows a fallback notice and keeps live telemetry visible.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies. |
| `npm run dev` | Dev server at `http://localhost:5173/orbital-view/`. |
| `npm test` | Vitest, once. |
| `npm run lint` | ESLint. Warnings fail the run. |
| `npm run build` | Typecheck, then production build. |

## Layout

`App.tsx` calls `useMissionViewModel` and renders `MissionView`. The shell lives in `src/components/MissionShell/`, the globe in `src/components/Globe/`, the floating catalog panel in `src/components/Hud/`, and the ISS marker in `src/components/Objects/Iss/`. The reusable orbit model is grouped in `src/services/orbit/`. `src/services/issGpCatalog.ts` loads the live feed or the bundled snapshot, `src/services/celestrak.ts` parses the CSV, `src/services/issGpMeta.ts` reads the refresh timestamp, and `src/services/trajectoryArrow.ts` computes the forward direction chevron. `vite.config.ts` sets `base` to `/orbital-view/`.

## Credits

3D ISS model attribution is in [`public/models/ATTRIBUTION.md`](public/models/ATTRIBUTION.md). Orbital elements come from [CelesTrak](https://celestrak.org/). Earth imagery is NASA Blue Marble.

## License

This project is licensed under the [MIT License](LICENSE).
