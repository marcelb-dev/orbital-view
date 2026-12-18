import type { MissionStatus } from '../components/MissionShell/missionModel.ts'

export function loadStarterMission(): MissionStatus {
  return {
    title: 'Orbital View',
    activePhaseId: 'scaffold',
    target: {
      name: 'ISS (ZARYA)',
      noradId: 25544,
    },
    phases: [
      {
        id: 'scaffold',
        label: 'Ground systems',
        summary: 'App shell, toolchain, and mission status',
      },
      {
        id: 'catalog',
        label: 'Satellite catalog',
        summary: 'General perturbations for the tracked objects',
      },
      {
        id: 'propagation',
        label: 'Orbit propagation',
        summary: 'Position and velocity from the element set',
      },
      {
        id: 'globe',
        label: 'Live globe',
        summary: 'ISS ground track on a 3D Earth',
      },
      {
        id: 'hud',
        label: 'Mission HUD',
        summary: 'Telemetry readout beside the globe',
      },
    ],
  }
}
