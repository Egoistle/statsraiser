import { useState } from 'react'
import { BirthScreen } from './components/BirthScreen'
import { EarlyYearScreen } from './components/EarlyYearScreen'
import { PassionScreen } from './components/PassionScreen'
import { StatsPanel } from './components/StatsPanel'
import { EARLY_YEARS, choosePassion, newRun, playEarlyYear, randomFamilyName, rollFirstCaps } from './game/rules'
import type { Run } from './game/types'

const STARTING_MONEY = 300000

export default function App() {
  const [familyName] = useState(() => randomFamilyName(Math.random))
  const [run, setRun] = useState<Run | null>(null)

  if (!run) {
    return (
      <BirthScreen
        familyName={familyName}
        onStart={(child) => setRun(newRun(child, rollFirstCaps(Math.random), STARTING_MONEY))}
      />
    )
  }

  let screen
  if (run.stage === 'early' && run.age < EARLY_YEARS) {
    screen = <EarlyYearScreen run={run} onPlay={(ids) => setRun(playEarlyYear(run, ids, Math.random))} />
  } else if (run.stage === 'early') {
    screen = <PassionScreen run={run} onChoose={(p) => setRun(choosePassion(run, p))} />
  } else {
    screen = (
      <main className="card">
        <h1>Elementary school</h1>
        <p>School years are not built yet. This is where the term and month turns will go.</p>
        <button onClick={() => setRun(null)}>Start over</button>
      </main>
    )
  }

  return (
    <div className="layout">
      <div>
        {screen}
        <section className="card log">
          <h3>Story so far</h3>
          <ul>
            {[...run.log].reverse().map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </section>
      </div>
      <StatsPanel run={run} />
    </div>
  )
}
