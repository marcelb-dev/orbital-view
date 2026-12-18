import { GlobeView } from '../Globe/globeView.tsx'
import type { MissionViewState } from './missionViewModel.ts'
import './missionView.css'

export function MissionView({ mission }: { mission: MissionViewState }) {
  const { catalog } = mission
  return (
    <main className="shell">
      <header className="shell__header">
        <p className="shell__kicker">Real-time 3D satellite tracker</p>
        <h1>{mission.title}</h1>
        <p className="shell__target">{mission.targetLabel}</p>
      </header>

      <GlobeView gp={mission.gp} />

      <section className="shell__status" aria-labelledby="mission-status">
        <div className="shell__status-head">
          <h2 id="mission-status">Mission status</h2>
          <p>
            Active phase <strong>{mission.activePhase.label}</strong>
          </p>
        </div>
        <ol className="phases">
          {mission.phases.map((phase) => (
            <li key={phase.id} className="phase" data-status={phase.status}>
              <div className="phase__row">
                <span className="phase__label">{phase.label}</span>
                <span className="phase__status">{phase.status}</span>
              </div>
              <p className="phase__summary">{phase.summary}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="shell__status shell__sync" aria-labelledby="catalog-sync" aria-live="polite">
        <div className="shell__status-head">
          <h2 id="catalog-sync">Catalog sync</h2>
          <p>CelesTrak GP · 6h sync</p>
        </div>
        {catalog.kind === 'ready' ? (
          <>
            <p className="sync__identity">{catalog.identity}</p>
            <p className="sync__meta">
              <span>Epoch {catalog.epochUtc}</span>
              <span>{catalog.ageLabel}</span>
              <span className="sync__badge" data-freshness={catalog.freshness}>
                {catalog.freshness}
              </span>
            </p>
            <p className="sync__params">{catalog.elements}</p>
          </>
        ) : (
          <p className="sync__message" role={catalog.kind === 'error' ? 'alert' : undefined}>
            {catalog.kind === 'error' ? catalog.message : 'Loading elements.'}
          </p>
        )}
      </section>
    </main>
  )
}
