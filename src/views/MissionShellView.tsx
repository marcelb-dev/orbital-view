import type { MissionViewState } from '../viewmodels/useMissionViewModel.ts'
import './MissionShellView.css'

export function MissionShellView({ mission }: { mission: MissionViewState }) {
  return (
    <main className="shell">
      <header className="shell__header">
        <p className="shell__kicker">Real-time 3D satellite tracker</p>
        <h1>{mission.title}</h1>
        <p className="shell__target">{mission.targetLabel}</p>
      </header>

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
    </main>
  )
}
