import { useEffect, useState } from 'react'
import { BirthScreen } from './components/BirthScreen'
import { EarlyYearScreen } from './components/EarlyYearScreen'
import { GraduatedScreen } from './components/GraduatedScreen'
import { PassionScreen } from './components/PassionScreen'
import { PlanScreen } from './components/PlanScreen'
import { StatsPanel } from './components/StatsPanel'
import { StepScreen } from './components/StepScreens'
import { incomeClass } from './game/data'
import { EARLY_YEARS, choosePassion, newRun, playEarlyYear, randomFamilyName, rollFirstCaps, rollIncomeClass } from './game/rules'
import { playTurn } from './game/school'
import type { Run } from './game/types'

const SAVE_KEY = 'statsraiser-run-v2'

/** The run is saved in the browser after every step, so a refresh doesn't lose it. */
function loadRun(): Run | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    return raw ? (JSON.parse(raw) as Run) : null
  } catch {
    return null
  }
}

export default function App() {
  const [familyName, setFamilyName] = useState(() => randomFamilyName(Math.random))
  const [income, setIncome] = useState(() => rollIncomeClass(Math.random))
  const [run, setRun] = useState<Run | null>(loadRun)

  useEffect(() => {
    if (run) localStorage.setItem(SAVE_KEY, JSON.stringify(run))
    else localStorage.removeItem(SAVE_KEY)
  }, [run])

  function restart() {
    if (run && run.stage !== 'graduated' && !confirmRestart()) return
    setFamilyName(randomFamilyName(Math.random))
    setIncome(rollIncomeClass(Math.random))
    setRun(null)
  }

  if (!run) {
    return (
      <BirthScreen
        familyName={familyName}
        incomeName={incomeClass(income).name}
        onStart={(child) => setRun(newRun(child, rollFirstCaps(Math.random), income))}
      />
    )
  }

  let screen
  if (run.stage === 'early' && run.age < EARLY_YEARS) {
    screen = <EarlyYearScreen run={run} onPlay={(ids) => setRun(playEarlyYear(run, ids, Math.random))} />
  } else if (run.stage === 'early') {
    screen = <PassionScreen run={run} onChoose={(p) => setRun(choosePassion(run, p))} />
  } else if (run.pending.length > 0) {
    screen = <StepScreen run={run} onDone={setRun} />
  } else if (run.stage === 'graduated') {
    screen = <GraduatedScreen run={run} onRestart={restart} />
  } else {
    // The key resets the planner for each new turn.
    screen = <PlanScreen key={run.turns.length} run={run} onChange={setRun} onPlay={(weeks) => setRun(playTurn(run, weeks, Math.random))} />
  }

  return (
    <div className="layout">
      <div>
        {screen}
        <section className="card log">
          <h3>Story so far</h3>
          <ul>
            {[...run.log].reverse().slice(0, 60).map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </section>
        <p className="muted small center">
          <button onClick={restart}>Start over</button>
        </p>
      </div>
      <StatsPanel run={run} />
    </div>
  )
}

function confirmRestart(): boolean {
  return window.confirm('Start over? This run will be lost.')
}
