import { useState } from 'react'
import { EARLY_ACTIVITIES } from '../game/data'
import { EARLY_PICKS_PER_YEAR } from '../game/rules'
import type { Run } from '../game/types'

/** One early-childhood year: pick 2 activities. */
export function EarlyYearScreen({ run, onPlay }: { run: Run; onPlay: (ids: string[]) => void }) {
  const [picked, setPicked] = useState<string[]>([])

  function toggle(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < EARLY_PICKS_PER_YEAR ? [...p, id] : p))
  }

  return (
    <main className="card">
      <h1>Age {run.age}</h1>
      <p>Pick {EARLY_PICKS_PER_YEAR} things to do this year.</p>
      <ul className="choices">
        {EARLY_ACTIVITIES.map((a) => (
          <li key={a.id}>
            <label>
              <input type="checkbox" checked={picked.includes(a.id)} onChange={() => toggle(a.id)} /> {a.name}
            </label>
          </li>
        ))}
      </ul>
      <button
        className="primary"
        disabled={picked.length !== EARLY_PICKS_PER_YEAR}
        onClick={() => {
          onPlay(picked)
          setPicked([])
        }}
      >
        Next year
      </button>
    </main>
  )
}
