# orbital-view

Real-time 3D satellite tracker for the International Space Station.

**[Live demo](https://marcelb-dev.github.io/orbital-view/)**

The client is React and TypeScript. It caches the ISS general-perturbations (GP) element set, propagates that set with SGP4, and draws the station on a 3D Earth that fills the browser viewport, with a floating HUD for the title, lock-on control, live telemetry, and catalog sync.

## CelesTrak

CelesTrak is a public satellite-tracking service started in 1985 by Dr. T.S. Kelso. It mirrors the catalog kept by the US Space Force 18th Space Defense Squadron — the same NORAD element sets Space-Track publishes — and it does not need an API key.

The station is listed as `ISS (ZARYA) · NORAD 25544`. Zarya was the first ISS module, launched in November 1998, and the catalog kept that name. `25544` is the permanent NORAD catalog number for that object.

## Why a six-hour cache

The browser does not call CelesTrak. `.github/workflows/update-gp-data.yml` fetches

`https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=CSV`

every six hours, and when the workflow is run by hand. It checks that the header contains `OBJECT_NAME` and `NORAD_CAT_ID` and that a row contains `25544`, then commits `public/data/iss-gp.csv` only if the file changed. A bad response leaves the previous file in place.

GP CSV is the current element format: one row of mean elements plus the drag term `BSTAR`, in place of the legacy two-line element set. Six hours is enough for a low-Earth orbit and avoids a CelesTrak request on every page view.

Freshness comes from `EPOCH`, the UTC time the element set was generated, not from the commit time. Twelve hours or less is fresh, twenty-four or less is aging, and older than that is stale.

## Orbit

A GP row is a mean orbit at `EPOCH`, not a position. `MEAN_MOTION`, `ECCENTRICITY`, `INCLINATION`, `RA_OF_ASC_NODE`, `ARG_OF_PERICENTER`, `MEAN_ANOMALY`, `BSTAR`, and the mean-motion derivatives are the SGP4 inputs. `src/services/orbit.ts` turns the parsed record into a satellite.js `SatRec` with `json2satrec`. `propagate` returns Earth-centered inertial position and velocity. `gstime` and `eciToGeodetic` convert that to latitude, longitude, and altitude, and speed is the magnitude of the velocity. The page samples this once a second from the cached file, so it never calls CelesTrak for a position.

One ISS revolution is `1440 / MEAN_MOTION` minutes. `computeOrbitRing` samples that period in the Earth frame at the current time, so the path is a closed 3D ring through the live station. `three-globe` unwraps ±180° before it interpolates, so the ring stays one continuous path. A small chevron sits about three minutes ahead on that ring; its place and heading come from later SGP4 samples in 3D, so the travel direction stays readable through dateline crossings.

## Globe

`src/components/Globe/` mounts `globe.gl` in a WebGL canvas that fills the viewport: Blue Marble imagery, a cyan atmosphere, the live ISS marker, and the orbital path. The camera opens on the station. Drag and zoom stay with the user after that. A lock-on toggle follows the station, keeps the current zoom, and returns after a drag.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies. |
| `npm run dev` | Dev server at `http://localhost:5173/orbital-view/`. |
| `npm test` | Vitest, once. |
| `npm run lint` | ESLint. Warnings fail the run. |
| `npm run build` | Typecheck, then production build. |

## Layout

`App.tsx` calls `useMissionViewModel` and renders `MissionView`. The shell lives in `src/components/MissionShell/`, the globe in `src/components/Globe/`, the floating catalog panel in `src/components/Hud/`, and the ISS marker in `src/components/Objects/Iss/`. `src/services/celestrak.ts` parses the cached CSV and `src/services/orbit.ts` propagates it. `src/services/trajectoryArrow.ts` places the forward direction chevron. `vite.config.ts` sets `base` to `/orbital-view/`.
