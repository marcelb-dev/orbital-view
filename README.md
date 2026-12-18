# orbital-view

Real-time 3D satellite tracker for the International Space Station.

The client is React and TypeScript. This phase caches the ISS general-perturbations (GP) element set and shows whether that set is still fresh. Propagation, the globe, and the HUD come next.

## CelesTrak

CelesTrak is a public satellite-tracking service started in 1985 by Dr. T.S. Kelso. It mirrors the catalog kept by the US Space Force 18th Space Defense Squadron — the same NORAD element sets Space-Track publishes — and it does not need an API key.

The station is listed as `ISS (ZARYA) · NORAD 25544`. Zarya was the first ISS module, launched in November 1998, and the catalog kept that name. `25544` is the permanent NORAD catalog number for that object.

## Why a six-hour cache

The browser does not call CelesTrak. `.github/workflows/update-gp-data.yml` fetches

`https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=CSV`

every six hours, and when the workflow is run by hand. It checks that the header contains `OBJECT_NAME` and `NORAD_CAT_ID` and that a row contains `25544`, then commits `public/data/iss-gp.csv` only if the file changed. A bad response leaves the previous file in place.

GP CSV is the current element format: one row of mean elements plus the drag term `BSTAR`, in place of the legacy two-line element set. Six hours is enough for a low-Earth orbit and avoids a CelesTrak request on every page view.

Freshness comes from `EPOCH`, the UTC time the element set was generated, not from the commit time. Twelve hours or less is fresh, twenty-four or less is aging, and older than that is stale.

## SGP4 in PR #3

A GP row is not a position. It is a mean orbit at `EPOCH`. `MEAN_MOTION`, `ECCENTRICITY`, `INCLINATION`, `RA_OF_ASC_NODE`, `ARG_OF_PERICENTER`, `MEAN_ANOMALY`, and `BSTAR` are the inputs to SGP4. PR #3 passes that record to satellite.js and samples latitude, longitude, altitude, and velocity in the browser once a second.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies. |
| `npm run dev` | Dev server at `http://localhost:5173/orbital-view/`. |
| `npm test` | Vitest, once. |
| `npm run lint` | ESLint. Warnings fail the run. |
| `npm run build` | Typecheck, then production build. |

## Layout

`App.tsx` calls `useMissionViewModel` and renders `MissionView`. The shell, including the catalog sync box, lives in `src/components/MissionShell/`. `src/services/celestrak.ts` parses the cached CSV. `vite.config.ts` sets `base` to `/orbital-view/`.
