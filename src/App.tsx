import { useEffect, useState } from 'react'
import { BirthScreen } from './components/BirthScreen'
import { EarlyYearScreen } from './components/EarlyYearScreen'
import { DevPanel } from './components/DevPanel'
import { EndingScreen } from './components/EndingScreens'
import { PassionScreen } from './components/PassionScreen'
import { PlanScreen } from './components/PlanScreen'
import { StatsPanel } from './components/StatsPanel'
import { StepScreen } from './components/StepScreens'
import { incomeClass } from './game/data'
import { newFamily } from './game/inheritance'
import { EARLY_YEARS, choosePassion, newRun, playEarlyYear, randomFamilyName, rollFirstCaps, rollIncomeClass } from './game/rules'
import { playTurn } from './game/school'
import type { Family, Run } from './game/types'

const SAVE_KEY = 'statsraiser-run-v2'
const FAMILY_KEY = 'statsraiser-family-v1'

/** The run is saved in the browser after every step, so a refresh doesn't lose it. */
function loadRun(): Run | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return null
    // Saves from before generations were built lack the newer fields.
    const defaults = { generation: 1, parents: '', adopted: false, heirlooms: [], awards: [], peakStress: 0, romance: {}, romanceSeen: [] }
    return { ...defaults, ...(JSON.parse(raw) as Run) }
  } catch {
    return null
  }
}

/** A new family line with a random name, income and Talent caps. */
function freshFamily(): Family {
  return newFamily(randomFamilyName(Math.random), rollIncomeClass(Math.random), rollFirstCaps(Math.random))
}

/** The family line is saved next to the run. Older saves only had a run, so a family is made for it. */
function loadFamily(run: Run | null): Family {
  try {
    const raw = localStorage.getItem(FAMILY_KEY)
    if (raw) return JSON.parse(raw) as Family
  } catch {
    // fall through to a new family
  }
  if (run) return { ...newFamily(run.child.familyName, run.incomeClass, run.caps), next: null }
  return freshFamily()
}

export default function App() {
  const [run, setRun] = useState<Run | null>(loadRun)
  const [family, setFamily] = useState<Family>(() => loadFamily(run))

  useEffect(() => {
    if (run) localStorage.setItem(SAVE_KEY, JSON.stringify(run))
    else localStorage.removeItem(SAVE_KEY)
  }, [run])

  useEffect(() => {
    localStorage.setItem(FAMILY_KEY, JSON.stringify(family))
  }, [family])

  /** Start a whole new family line. */
  function restart() {
    if ((run || family.generations.length > 0) && !confirmRestart()) return
    setFamily(freshFamily())
    setRun(null)
  }

  if (!run) {
    const next = family.next ?? freshFamily().next!
    return (
      <>
        <BirthScreen
          family={family}
          next={next}
          incomeName={incomeClass(next.incomeClass).name}
          onStart={(child) => {
            setRun(newRun(child, next.caps, next.incomeClass, next))
            setFamily({ ...family, next: null })
          }}
        />
        {family.generations.length > 0 && (
          <p className="muted small center">
            <button onClick={restart}>Start a new family</button>
          </p>
        )}
      </>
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
    screen = (
      <EndingScreen
        run={run}
        family={family}
        onChange={setRun}
        onPassOn={(f) => {
          setFamily(f)
          setRun(null)
        }}
      />
    )
  } else {
    // The key resets the planner for each new turn.
    screen = <PlanScreen key={run.turns.length} run={run} onChange={setRun} onPlay={(weeks) => setRun(playTurn(run, weeks, Math.random))} />
  }

  return (
    <div className="layout">
      <div>
        {screen}
        <DevPanel run={run} onChange={setRun} />
        <section className="card log">
          <h3>Story so far</h3>
          <ul>
            {[...run.log].reverse().slice(0, 60).map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </section>
        <p className="muted small center">
          <button onClick={restart}>Start a new family</button>
        </p>
      </div>
      <StatsPanel run={run} />
    </div>
  )
}

function confirmRestart(): boolean {
  return window.confirm('Start a new family? This family line and the current run will be lost.')
}
