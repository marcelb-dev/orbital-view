import { useMissionViewModel } from './components/MissionShell/missionViewModel.ts'
import { MissionView } from './components/MissionShell/missionView.tsx'

export default function App() {
  const mission = useMissionViewModel()
  return <MissionView mission={mission} />
}
