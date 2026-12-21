import { MissionView, useMissionViewModel } from './components/MissionShell/index.ts'

export default function App() {
  const mission = useMissionViewModel()
  return <MissionView mission={mission} />
}
