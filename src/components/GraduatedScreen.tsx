import { HIGH_SCHOOL_TIER_NAMES } from '../game/exams'
import type { Run } from '../game/types'

/** End of high school. University applications come in a later update. */
export function GraduatedScreen({ run, onRestart }: { run: Run; onRestart: () => void }) {
  const common = run.exams.find((e) => e.name.includes('Common Test'))
  return (
    <main className="card">
      <h1>{run.child.givenName} graduates from high school</h1>
      <ul>
        {run.highSchoolTier && <li>Went to {HIGH_SCHOOL_TIER_NAMES[run.highSchoolTier]}.</li>}
        {common && <li>Common Test total: {common.total} / 500.</li>}
        <li>Club achievements: {run.achievements.length}</li>
        <li>Burnouts: {run.burnouts}</li>
      </ul>
      <p className="muted">University applications, careers and the next generation are the next part to build.</p>
      <button className="primary" onClick={onRestart}>
        Start a new run
      </button>
    </main>
  )
}
