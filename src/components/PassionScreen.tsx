import { PASSION_LABELS } from '../game/stats'
import { topPassions } from '../game/rules'
import type { PassionId, Run } from '../game/types'

/** Age 6: the three Passions with the most exposure, pick one. */
export function PassionScreen({ run, onChoose }: { run: Run; onChoose: (p: PassionId) => void }) {
  return (
    <main className="card">
      <h1>What does {run.child.givenName} love?</h1>
      <p>School starts soon. Pick the Passion that will shape the rest of this run.</p>
      <div className="row">
        {topPassions(run).map((p) => (
          <button key={p} onClick={() => onChoose(p)}>
            {PASSION_LABELS[p]} ({run.exposure[p]})
          </button>
        ))}
      </div>
    </main>
  )
}
