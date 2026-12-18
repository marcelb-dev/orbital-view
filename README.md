# orbital-view

Real-time 3D satellite tracker for the International Space Station.

The client is React and TypeScript. This phase caches a general-perturbations (GP) element set for the ISS and shows whether that set is still fresh. Orbit propagation, the live globe, and the mission HUD come next.

## CelesTrak and the ISS catalog name

CelesTrak is a public satellite-tracking data service started in 1985 by Dr. T.S. Kelso. It mirrors the official catalog kept by the US Space Force 18th Space Defense Squadron (the same NORAD element sets Space-Track publishes) and does not require an API key.

The station is listed as `ISS (ZARYA)`, catalog number `25544`. Zarya was the first ISS module, launched in November 1998, and the catalog kept that name. `25544` is the permanent NORAD catalog number assigned to that object.

## Data pipeline and sync cadence

The browser does not call CelesTrak. A GitHub Action (`.github/workflows/update-gp-data.yml`) fetches

`https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=CSV`

every six hours, and when someone runs the workflow by hand. It turns CRLF into LF, then replaces `public/data/iss-gp.csv` only if the body has an `OBJECT_NAME` / `NORAD_CAT_ID` header and a data row for `25544`. An error page or an empty response leaves the checked-in file alone. The action commits only when the snapshot changed.

GP CSV is the current CelesTrak element format: one row of mean orbital elements, including the drag term `BSTAR`. That is the replacement for the legacy two-line element (TLE) text.

Six hours is a cache, not a per-visitor refresh. The ISS set is updated several times a day upstream, and a low-Earth element set is still usable for a rough track for about a day. Serving the file from the repo avoids a CelesTrak request on every page view, and the site still loads when CelesTrak does not.

Freshness is the age of the record's `EPOCH`, the UTC time the element set was generated, not the time the file was committed. The panel classifies that age as:

| Age | State |
| --- | --- |
| 12 hours or less | Fresh |
| 24 hours or less | Aging |
| Older than 24 hours | Stale |

A snapshot that landed on schedule can still read as stale if the epoch inside it is old.

## How ISS position math works (SGP4)

A GP row is not a latitude and longitude. It is a mean element set at one instant. The fields the propagator needs:

| Field | Meaning |
| --- | --- |
| `EPOCH` | UTC time the elements describe |
| `MEAN_MOTION` | Mean revolutions per day |
| `ECCENTRICITY` | Shape of the orbit |
| `INCLINATION` | Tilt, in degrees |
| `RA_OF_ASC_NODE` | Right ascension of the ascending node, in degrees |
| `ARG_OF_PERICENTER` | Argument of perigee, in degrees |
| `MEAN_ANOMALY` | Position along the orbit at epoch, in degrees |
| `BSTAR` | Drag term |

SGP4 (Simplified General Perturbations 4) propagates those mean elements to a later time. The next phase passes this record into [satellite.js](https://github.com/shashwatak/satellite-js), which implements SGP4, and samples it in the browser once a second. Each sample is latitude, longitude, altitude, and velocity for the globe and the HUD. The track does not need a server round-trip. It needs a current element file and a clock.

## Scripts

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies. |
| `npm run dev` | Dev server. Open `http://localhost:5173/orbital-view/`. |
| `npm test` | Vitest, once. |
| `npm run lint` | ESLint. Warnings fail the run. |
| `npm run build` | Typecheck, then production build. |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm run preview` | Serve the production build locally. |

## Layout

`App.tsx` is the composition root. It calls the view models and renders the shell.

Each UI element is one folder under `src/components/`. The model, view model, view, stylesheet, and test sit together. Parsers and loaders stay in `src/services/` and do not import React.

| Path | Role |
| --- | --- |
| `src/components/MissionShell/` | Phase list and page shell. |
| `src/components/CatalogStatus/` | Sync panel: object, epoch, age, freshness, and the key elements. |
| `src/components/Globe/` | Reserved for the 3D globe. |
| `src/components/Hud/` | Reserved for the telemetry HUD. |
| `src/services/celestrakParser.ts` | GP CSV parser and the epoch-age check. |
| `src/services/satelliteCatalog.ts` | Loads `${import.meta.env.BASE_URL}data/iss-gp.csv` and returns NORAD 25544. |
| `src/services/missionStatus.ts` | Mission phases. Ground systems are complete. The catalog is active. |
| `public/data/iss-gp.csv` | Cached CelesTrak GP snapshot. |
| `.github/workflows/update-gp-data.yml` | Six-hour refresh. |

## GitHub Pages path

`vite.config.ts` sets `base` to `/orbital-view/`. The catalog request uses that prefix, which is where a project site is hosted.
