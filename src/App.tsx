import { useMissionViewModel } from './viewmodels/useMissionViewModel.ts'
import { MissionShellView } from './views/MissionShellView.tsx'

export default function App() {
  const mission = useMissionViewModel()
  return <MissionShellView mission={mission} />
}
