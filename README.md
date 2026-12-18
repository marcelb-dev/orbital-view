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

`App.tsx` is the composition root. It calls `useMissionViewModel` and renders `MissionView`.

Each UI element is one folder under `src/components/`. The model, view model, view, and test sit together so the element can be reused on its own. Shared loaders stay in `src/services/`.

| Path | Role |
| --- | --- |
| `src/components/MissionShell/` | `missionModel.ts`, `missionViewModel.ts`, `missionView.tsx`, and the view-model test. |
| `src/components/Globe/` | Reserved for the 3D globe. |
| `src/components/Hud/` | Reserved for the telemetry HUD. |
| `src/services/` | Stateless loaders and, later, orbital math. No React. |

The starter mission names the ISS and marks ground systems as the active phase. Catalog ingest and propagation land in `src/services/`. The globe and the HUD land as their own component folders.

## GitHub Pages path

`vite.config.ts` sets `base` to `/orbital-view/`. Built asset URLs include that prefix, which is where a project site is hosted.
