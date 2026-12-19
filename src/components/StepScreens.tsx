import { useState } from 'react'
import { finishExam } from '../game/exams'
import { scarStrength } from '../game/rules'
import { describeChanges } from '../game/changes'
import { chooseEvent, finishClubEvent, finishReport, finishYearEnd, yearReport } from '../game/school'
import { statLabel } from '../game/stats'
import { trait } from '../game/data'
import type { MinigameId, Pending, Run, StatId } from '../game/types'
import { Minigame } from './minigames/Minigame'
import { MINIGAME_NAMES } from './minigames/questions'

const SUBJECT_GAMES: Partial<Record<StatId, MinigameId>> = {
  japanese: 'kanji',
  math: 'sums',
  english: 'words',
  science: 'lab',
  social: 'timeline',
}

function level(run: Run): number {
  return run.stage === 'elementary' ? 1 : run.stage === 'middle' ? 2 : 3
}

/** Shows the step at the front of the queue. */
export function StepScreen({ run, onDone }: { run: Run; onDone: (r: Run) => void }) {
  const step = run.pending[0]
  switch (step.kind) {
    case 'report':
      return <ReportScreen step={step} onDone={() => onDone(finishReport(run))} />
    case 'event':
      return <EventScreen key={run.log.length} run={run} step={step} onDone={onDone} />
    case 'exam':
      return <ExamScreen key={run.exams.length} run={run} step={step} onDone={onDone} />
    case 'clubEvent':
      return <ClubEventScreen key={run.log.length} run={run} step={step} onDone={onDone} />
    case 'yearEnd':
      return <YearEndScreen run={run} step={step} onDone={onDone} />
  }
}

function ReportScreen({ step, onDone }: { step: Extract<Pending, { kind: 'report' }>; onDone: () => void }) {
  return (
    <main className="card">
      <h1>{step.title}</h1>
      <h3>Changes</h3>
      <p>{step.changes.join(', ') || 'Nothing changed.'}</p>
      {step.warnings.map((w) => (
        <p key={w} className="muted">
          {w}
        </p>
      ))}
      {step.notes.length > 0 && (
        <>
          <h3>Notes from class</h3>
          <ul>
            {step.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          <p className="muted small">These come up in the Kanji and Timeline minigames.</p>
        </>
      )}
      <button className="primary" onClick={onDone}>
        Continue
      </button>
    </main>
  )
}

function EventScreen({ run, step, onDone }: { run: Run; step: Extract<Pending, { kind: 'event' }>; onDone: (r: Run) => void }) {
  const [result, setResult] = useState<{ run: Run; choice: string; changes: string[] } | null>(null)
  if (result) {
    return (
      <main className="card">
        <h1>{step.title}</h1>
        <p>{result.choice}.</p>
        <p>
          <strong>Result:</strong> {result.changes.join(', ') || 'nothing changes.'}
        </p>
        <button className="primary" onClick={() => onDone(result.run)}>
          Continue
        </button>
      </main>
    )
  }
  return (
    <main className="card">
      <h1>{step.title}</h1>
      {step.text && <p style={{ whiteSpace: 'pre-line' }}>{step.text}</p>}
      <div className="choices-col">
        {step.choices.map((c, i) => (
          <button
            key={i}
            onClick={() => {
              const next = chooseEvent(run, i)
              setResult({ run: next, choice: c.text, changes: describeChanges(run, next) })
            }}
          >
            {c.text}
          </button>
        ))}
      </div>
    </main>
  )
}

function ExamScreen({ run, step, onDone }: { run: Run; step: Extract<Pending, { kind: 'exam' }>; onDone: (r: Run) => void }) {
  const [bonuses, setBonuses] = useState<Partial<Record<StatId, number>>>({})
  const [playing, setPlaying] = useState<StatId | null>(null)
  const [result, setResult] = useState<Run | null>(null)
  const anxious = scarStrength(run, 'testAnxiety') === 1
  const remaining = step.subjects.filter((s) => bonuses[s] === undefined)

  if (result) {
    const r = result.exams[result.exams.length - 1]
    return (
      <main className="card">
        <h1>{step.name}: results</h1>
        <table>
          <tbody>
            {step.subjects.map((s) => (
              <tr key={s}>
                <td>{statLabel(s)}</td>
                <td className="num">{r.scores[s]}</td>
                <td className="muted">{bonuses[s] ? `(+${bonuses[s]} minigame)` : ''}</td>
              </tr>
            ))}
            <tr>
              <td>
                <strong>Total</strong>
              </td>
              <td className="num">
                <strong>{r.total}</strong>
              </td>
              <td></td>
            </tr>
          </tbody>
        </table>
        <p>{r.rank ? `Class rank: ${r.rank} of 35.` : result.log[result.log.length - 1]}</p>
        <button className="primary" onClick={() => onDone(result)}>
          Continue
        </button>
      </main>
    )
  }

  if (playing) {
    const game = SUBJECT_GAMES[playing]!
    return (
      <main className="card">
        <h1>
          {statLabel(playing)}: {MINIGAME_NAMES[game]}
        </h1>
        <Minigame
          id={game}
          level={level(run)}
          anxious={anxious}
          onDone={(bonus) => {
            setBonuses((b) => ({ ...b, [playing]: bonus }))
            setPlaying(null)
          }}
        />
      </main>
    )
  }

  return (
    <main className="card">
      <h1>{step.name}</h1>
      <p>
        Scores come from {run.child.givenName}'s stats plus a small roll. Each subject has an optional minigame worth up to +10 points. Skipping costs
        nothing.
        {step.entrance === 'highSchool' && ' This exam decides which high school you get into.'}
      </p>
      <table>
        <tbody>
          {step.subjects.map((s) => (
            <tr key={s}>
              <td>{statLabel(s)}</td>
              <td>
                {bonuses[s] === undefined ? (
                  <>
                    <button onClick={() => setPlaying(s)}>Play {MINIGAME_NAMES[SUBJECT_GAMES[s]!]}</button>{' '}
                    <button onClick={() => setBonuses((b) => ({ ...b, [s]: 0 }))}>Skip</button>
                  </>
                ) : (
                  <span className="muted">bonus +{bonuses[s]}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="row">
        {remaining.length > 0 && <button onClick={() => setBonuses((b) => ({ ...Object.fromEntries(remaining.map((s) => [s, 0])), ...b }))}>Skip the rest</button>}
        <button className="primary" disabled={remaining.length > 0} onClick={() => setResult(finishExam(run, bonuses, Math.random))}>
          Take the test
        </button>
      </div>
    </main>
  )
}

function ClubEventScreen({ run, step, onDone }: { run: Run; step: Extract<Pending, { kind: 'clubEvent' }>; onDone: (r: Run) => void }) {
  const [playing, setPlaying] = useState(false)
  const [result, setResult] = useState<Run | null>(null)
  const anxious = scarStrength(run, 'testAnxiety') === 1

  if (result) {
    return (
      <main className="card">
        <h1>{step.title}</h1>
        <p>{result.log[result.log.length - 1]}</p>
        <button className="primary" onClick={() => onDone(result)}>
          Continue
        </button>
      </main>
    )
  }
  if (playing && step.minigame) {
    return (
      <main className="card">
        <h1>
          {step.title}: {MINIGAME_NAMES[step.minigame]}
        </h1>
        <Minigame id={step.minigame} level={level(run)} anxious={anxious} onDone={(bonus) => setResult(finishClubEvent(run, bonus, Math.random))} />
      </main>
    )
  }
  return (
    <main className="card">
      <h1>{step.title}</h1>
      <p>The result checks {run.child.givenName}'s club stat against this year's target ({step.target}).</p>
      <div className="row">
        {step.minigame && <button onClick={() => setPlaying(true)}>Play {MINIGAME_NAMES[step.minigame]} for up to +10</button>}
        <button className={step.minigame ? '' : 'primary'} onClick={() => setResult(finishClubEvent(run, 0, Math.random))}>
          {step.minigame ? 'Skip and compete' : 'Compete'}
        </button>
      </div>
    </main>
  )
}

function YearEndScreen({ run, step, onDone }: { run: Run; step: Extract<Pending, { kind: 'yearEnd' }>; onDone: (r: Run) => void }) {
  const report = yearReport(run, step.stage, step.year)
  return (
    <main className="card">
      <h1>End of the school year</h1>
      <p>
        Report card{report.average !== null && <>: average test score {report.average}</>}. {report.text}
      </p>
      <p>Pick one new trait for {run.child.givenName}:</p>
      <div className="choices-col">
        {step.traitOptions.map((id) => {
          const t = trait(id)
          return (
            <button key={id} onClick={() => onDone(finishYearEnd(run, id))}>
              <strong>{t.name}</strong>: {t.description}
            </button>
          )
        })}
        {step.traitOptions.length === 0 && <button onClick={() => onDone(finishYearEnd(run, null))}>Continue</button>}
      </div>
    </main>
  )
}
