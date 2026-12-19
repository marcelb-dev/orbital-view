import { GlobeView } from '../Globe/globeView.tsx'
import { CatalogSync } from '../Hud/catalogSync.tsx'
import { ObjectName } from '../Hud/objectName.tsx'
import type { MissionViewState } from './missionViewModel.ts'
import './missionView.css'

function targetDetail(mission: MissionViewState): string {
  return mission.targetLabel.startsWith(mission.objectLabel)
    ? mission.targetLabel.slice(mission.objectLabel.length)
    : ` · ${mission.targetLabel}`
}

export function MissionView({ mission }: { mission: MissionViewState }) {
  return (
    <main className="shell">
      <GlobeView gp={mission.gp} catalog={<CatalogSync catalog={mission.catalog} />} />
      <header className="shell__header">
        <p className="shell__kicker">Real-time 3D satellite tracker</p>
        <h1>{mission.title}</h1>
        <p className="shell__target">
          <ObjectName label={mission.objectLabel} fullName={mission.fullName} />
          {targetDetail(mission)}
        </p>
      </header>
    </main>
  )
}
