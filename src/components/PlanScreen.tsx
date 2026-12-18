import { useState } from 'react'
import { turnLabel, isMonthly } from '../game/calendar'
import { ACTIVITIES, CLUBS, club } from '../game/data'
import {
  SLOT_IDS,
  agreeChance,
  allowance,
  askParents,
  canChangeClub,
  childCost,
  clubsOpen,
  activityOpen,
  activitySummary,
  defaultPlan,
  energyCost,
  previewTurn,
  upcomingEvents,
  joinClub,
  projectEnergy,
  slotLabel,
  slotOptions,
  stopPaid,
} from '../game/school'
import type { Run, SlotId, WeekPlan } from '../game/types'

/** Plan a turn: 4 weeks (2 in a summer half) × 3 slots, plus juku and club requests. */
export function PlanScreen({ run, onChange, onPlay }: { run: Run; onChange: (r: Run) => void; onPlay: (weeks: WeekPlan[]) => void }) {
  const [weeks, setWeeks] = useState<WeekPlan[]>(() => defaultPlan(run))
  const [clubPick, setClubPick] = useState(CLUBS[0].id)
  const name = run.child.givenName

  // If a request changes what is open (juku approved, club joined), keep the plan but drop anything no longer open.
  const fitted = weeks.map((w) => {
    const out = { ...w }
    for (const slot of SLOT_IDS) if (!slotOptions(run, slot).some((o) => o.value === out[slot])) out[slot] = 'rest'
    return out
  })
  const energy = projectEnergy(run, fitted)
  const preview = previewTurn(run, fitted)
  const coming = upcomingEvents(run)

  function set(week: number, slot: SlotId, value: string) {
    setWeeks(fitted.map((w, i) => (i === week ? { ...w, [slot]: value } : w)))
  }

  if (run.lostTurn) {
    return (
      <main className="card">
        <h1>{turnLabel(run)}</h1>
        <p>{name} is burned out and spends this turn resting. Stress will drop, and nothing else happens.</p>
        <button className="primary" onClick={() => onPlay([])}>
          Rest
        </button>
      </main>
    )
  }

  const weekNote = run.stage === 'elementary' ? ' This term plays these 4 weeks 3 times.' : ''
  const chance = Math.round(agreeChance(run) * 100)

  return (
    <main className="card">
      <h1>{turnLabel(run)}</h1>
      <p className="muted">
        Allowance ¥{allowance(run).toLocaleString()} a month. Energy refills a little each week; Rest and hobbies bring more back.{weekNote}
      </p>

      <section className="upcoming">
        <h3>Coming up</h3>
        <ul>
          {coming.map((c) => (
            <li key={c.label}>
              <strong>{c.label}:</strong>{' '}
              {c.events.length === 0
                ? <span className="muted">nothing special</span>
                : c.events.map((e, i) => (
                    <span key={e.id} className={e.kind === 'exam' ? 'exam-tag' : ''}>
                      {i > 0 && ', '}
                      {e.name}
                    </span>
                  ))}
            </li>
          ))}
        </ul>
      </section>

      <section className="requests">
        <div className="row">
          <strong>Juku:</strong>
          {run.parentPaid.includes('juku') ? (
            <>
              <span>your parents pay.</span>
              <button onClick={() => confirm('Stop juku? Your parents may say no if you ask again later.') && onChange(stopPaid(run, 'juku'))}>Stop juku</button>
            </>
          ) : run.asked.includes('juku') ? (
            <span className="muted">your parents said no. Ask again next turn.</span>
          ) : (
            <button onClick={() => onChange(askParents(run, 'juku', Math.random))}>Ask parents to pay ({chance}% yes)</button>
          )}
        </div>
        {isMonthly(run.stage) && (
          <div className="row">
            <strong>Club:</strong>
            {run.club ? <span>{club(run.club).name}</span> : <span className="muted">{clubsOpen(run) ? 'none' : 'retired for exams'}</span>}
            {canChangeClub(run) && !(run.asked.includes('club') && !run.club) && (
              <>
                <select value={clubPick} onChange={(e) => setClubPick(e.target.value)}>
                  {CLUBS.filter((c) => c.id !== run.club).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.kind})
                    </option>
                  ))}
                </select>
                <button onClick={() => onChange(joinClub(run, clubPick, Math.random))}>
                  {run.club ? 'Switch (once a year)' : `Join (parents pay fees, ${chance}% yes)`}
                </button>
              </>
            )}
            {run.club && <button onClick={() => confirm(`Quit the ${club(run.club!).name} club? You can only join or switch once a school year.`) && onChange(stopPaid(run, 'club'))}>Quit</button>}
          </div>
        )}
      </section>

      <table className="plan">
        <thead>
          <tr>
            <th></th>
            {fitted.map((_, i) => (
              <th key={i}>Week {i + 1}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SLOT_IDS.map((slot) => {
            const options = slotOptions(run, slot)
            return (
              <tr key={slot}>
                <th>{slotLabel(run, slot)}</th>
                {fitted.map((w, i) => (
                  <td key={i}>
                    <select value={w[slot] ?? 'rest'} onChange={(e) => set(i, slot, e.target.value)}>
                      {options.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label} ({energyCost(run, o.activity)}E{costLabel(childCost(run, o.activity))})
                        </option>
                      ))}
                    </select>
                  </td>
                ))}
              </tr>
            )
          })}
          <tr>
            <th>Energy after</th>
            {energy.map((e, i) => (
              <td key={i} className={e < 3 ? 'warn' : ''}>
                {e} / 20
              </td>
            ))}
          </tr>
          <tr>
            <th></th>
            {fitted.map((_, i) => (
              <td key={i}>{i > 0 && <button onClick={() => setWeeks(fitted.map((w, j) => (j === i ? { ...fitted[i - 1] } : w)))}>Repeat last week</button>}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <div className="row">
        <button onClick={() => setWeeks(fitted.map(() => ({ ...fitted[0] })))}>Copy week 1 to all weeks</button>
        <button onClick={() => setWeeks(fitted.map(() => ({ afterSchool: 'rest', evening: 'rest', weekend: 'rest' })))}>Reset all to Rest</button>
        <button className="primary" onClick={() => onPlay(fitted)}>
          Play this {run.stage === 'elementary' ? 'term' : run.half ? 'half-month' : 'month'}
        </button>
      </div>
      <section className="preview">
        <h3>Expected this {run.stage === 'elementary' ? 'term' : run.half ? 'half-month' : 'month'}</h3>
        <p>{preview.changes.join(', ') || 'No changes.'}</p>
        {preview.warnings.map((w) => (
          <p key={w} className="warn">
            {w}
          </p>
        ))}
        <p className="muted small">Includes the allowance. Events, luck and tests can change the real result.</p>
      </section>

      <details className="guide">
        <summary>What each action does</summary>
        <table>
          <tbody>
            {ACTIVITIES.filter((a) => activityOpen(run, a)).map((a) => (
              <tr key={a.id}>
                <td>
                  <strong>{a.id === 'club' && run.club ? `${club(run.club).name} club` : a.name}</strong>
                </td>
                <td>{activitySummary(run, a)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small">
          Gains are base values: they grow as a stat gets higher, and Passion, traits, the school stage and high Stress change them.
          {run.stage === 'elementary' && ' Elementary gains are halved, but each term plays 12 weeks.'}
        </p>
      </details>

      <p className="muted small">
        If Energy runs out, a slot becomes Rest and adds Stress. Above {70} Stress, gains drop 30%; at 100, {name} burns out.
      </p>
    </main>
  )
}

function costLabel(cost: number): string {
  if (cost > 0) return `, ¥${cost.toLocaleString()}`
  if (cost < 0) return `, +¥${(-cost).toLocaleString()}`
  return ''
}
