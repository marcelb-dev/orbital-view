# orbital-view

Real-time 3D satellite tracker.

The screen is a React + TypeScript client arranged as MVVM. Domain data and the math that will drive it stay independent of the components that draw them.

## Stack

- [Vite](https://vite.dev/) 8 and React 19
- TypeScript in strict mode
- ESLint (flat config) and Vitest, sharing `vite.config.ts`

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server. Open `http://localhost:5173/orbital-view/`. |
| `npm run build` | Typecheck, then production build. |
| `npm run preview` | Serve the production build locally. |
| `npm run lint` | ESLint. Warnings fail the run. |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest, once. |

## Layout

`App.tsx` is the composition root. It calls the mission view model and hands the result to the shell view.

| Path | Role |
| --- | --- |
| `src/models/` | Domain types (`MissionStatus`, `SatelliteTarget`). No React. |
| `src/services/` | Stateless loaders and, later, orbital math. No React. |
| `src/viewmodels/` | Hooks. They hold state, call services, and format what the screen needs. |
| `src/views/` | Presentational components. Props in, markup out. |
| `src/views/globe/` | Reserved for the 3D globe. |
| `src/views/hud/` | Reserved for the telemetry HUD. |

The starter mission names the ISS and marks ground systems as the active phase. Catalog ingest, propagation, the globe, and the HUD plug into the same split: new model fields, service functions, view-model state, and views.

## GitHub Pages path

`vite.config.ts` sets `base` to `/orbital-view/`. Built asset URLs include that prefix, which is where a project site is hosted.
