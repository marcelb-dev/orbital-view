import { useCatalogStatusViewModel } from './components/CatalogStatus/catalogStatusViewModel.ts'
import { CatalogStatusView } from './components/CatalogStatus/catalogStatusView.tsx'
import { useMissionViewModel } from './components/MissionShell/missionViewModel.ts'
import { MissionView } from './components/MissionShell/missionView.tsx'

export default function App() {
  const mission = useMissionViewModel()
  const catalog = useCatalogStatusViewModel()

  return (
    <MissionView mission={mission}>
      <CatalogStatusView catalog={catalog} />
    </MissionView>
  )
}
