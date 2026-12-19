import { DEV_TOOLS, SKIP_LABELS, skipTargets, skipTo } from '../game/dev'
import type { Run } from '../game/types'

/** Dev-only buttons to skip ahead with random stats. Hidden when DEV_TOOLS is false. */
export function DevPanel({ run, onChange }: { run: Run; onChange: (r: Run) => void }) {
  const targets = skipTargets(run)
  if (!DEV_TOOLS || targets.length === 0) return null
  return (
    <section className="card dev">
      <h3>Dev tools</h3>
      <p className="muted small">Skip ahead with random stats. Only for testing.</p>
      <div className="row">
        {targets.map((t) => (
          <button key={t} onClick={() => onChange(skipTo(run, t, Math.random))}>
            Skip to {SKIP_LABELS[t].toLowerCase()}
          </button>
        ))}
      </div>
    </section>
  )
}
