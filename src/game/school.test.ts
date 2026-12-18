import { describe, expect, it } from 'vitest'
import { advanceCalendar } from './calendar'
import { examDifficulty, finishExam } from './exams'
import { choosePassion, newRun, playEarlyYear, type Rng } from './rules'
import { allowance, burnout, chooseEvent, finishClubEvent, finishReport, finishYearEnd, joinClub, playTurn, askParents, previewTurn, upcomingEvents } from './school'
import { makeStats } from './stats'
import type { Run, WeekPlan } from './types'

const child = { gender: 'boy' as const, givenName: 'Ren', familyName: 'Ito' }
const always = (n: number): Rng => () => n

/** Small seeded RNG so a whole run is repeatable. */
function seeded(seed: number): Rng {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

function schoolRun(): Run {
  let run = newRun(child, makeStats(90), 'middle')
  for (let i = 0; i < 6; i++) run = playEarlyYear(run, ['blocks', 'otherKids'], always(0.99))
  return choosePassion(run, 'math')
}

/** Answer every waiting step with the first option and no minigame bonus. */
function clearPending(run: Run, rng: Rng): Run {
  while (run.pending.length > 0) {
    const step = run.pending[0]
    if (step.kind === 'event') run = chooseEvent(run, 0)
    else if (step.kind === 'exam') run = finishExam(run, {}, rng)
    else if (step.kind === 'clubEvent') run = finishClubEvent(run, 0, rng)
    else if (step.kind === 'report') run = finishReport(run)
    else run = finishYearEnd(run, step.traitOptions[0] ?? null)
  }
  return run
}

const balanced: WeekPlan = { afterSchool: 'hangOut', evening: 'selfStudy:math', weekend: 'rest' }

describe('calendar', () => {
  it('goes through 3 terms a year in elementary, then monthly turns with a split August', () => {
    let run = schoolRun()
    expect([run.stage, run.year, run.month, run.age]).toEqual(['elementary', 1, 1, 6])
    for (let i = 0; i < 18; i++) run = advanceCalendar(run)
    expect([run.stage, run.year, run.month, run.age]).toEqual(['middle', 1, 4, 12])
    const months: string[] = []
    for (let i = 0; i < 13; i++) {
      months.push(`${run.month}${run.half ? `.${run.half}` : ''}`)
      run = advanceCalendar(run)
    }
    expect(months).toEqual(['4', '5', '6', '7', '8.1', '8.2', '9', '10', '11', '12', '1', '2', '3'])
    expect([run.year, run.age]).toEqual([2, 13])
  })
})

describe('a whole school career', () => {
  it('plays from 1st grade to high school graduation', () => {
    const rng = seeded(42)
    let run = schoolRun()
    let turns = 0
    while (run.stage !== 'graduated') {
      if (run.stage === 'middle' && !run.club) run = joinClub(run, 'scienceClub', rng)
      const week = run.club ? { ...balanced, afterSchool: 'club' } : balanced
      run = playTurn(run, [week, week, week, week].slice(0, run.half ? 2 : 4), rng)
      run = clearPending(run, rng)
      turns++
      if (turns > 200) throw new Error('Run did not end')
    }
    expect(turns).toBe(18 + 39 + 39)
    expect(run.highSchoolTier).not.toBeNull()
    expect(run.exams.some((e) => e.name.includes('Common Test'))).toBe(true)
    expect(run.stats.math).toBeGreaterThan(30)
    expect(run.stats.math).toBeLessThanOrEqual(90)
    expect(run.traits.length).toBe(11)
  })
})

describe('energy and stress', () => {
  it('rests instead when out of Energy, and adds Stress', () => {
    let run = schoolRun()
    run = { ...run, meters: { ...run.meters, energy: 0 } }
    const grind: WeekPlan = { afterSchool: 'exercise', evening: 'selfStudy:math', weekend: 'selfStudy:japanese' }
    const after = playTurn(run, [grind, grind, grind, grind], always(0.99))
    expect(after.log.some((l) => l.includes('too tired'))).toBe(true)
    const report = after.pending[0]
    expect(report.kind === 'report' && report.warnings.some((w) => w.includes('Too tired'))).toBe(true)
    expect(previewTurn(run, [grind, grind, grind, grind]).warnings.length).toBeGreaterThan(0)
  })
  it('burns out at 100 Stress: next turn lost, and a scar can form', () => {
    let run = schoolRun()
    run = burnout(run, always(0.01))
    expect(run.lostTurn).toBe(true)
    expect(run.burnouts).toBe(1)
    expect(run.scars.length).toBe(1)
    const rested = playTurn(run, [], always(0.99))
    expect(rested.lostTurn).toBe(false)
    expect(rested.meters.stress).toBe(0)
  })
})

describe('money and parents', () => {
  it('cuts the allowance by 25% while the parents pay for juku', () => {
    let run = schoolRun()
    const before = allowance(run)
    run = askParents(run, 'juku', always(0.01))
    expect(run.parentPaid).toContain('juku')
    expect(allowance(run)).toBe(Math.round(before * 0.75))
  })
  it('lets the parents say no, once per turn', () => {
    let run = schoolRun()
    run = askParents(run, 'juku', always(0.99))
    expect(run.parentPaid).not.toContain('juku')
    expect(askParents(run, 'juku', always(0.01))).toBe(run)
  })
})

describe('planner helpers', () => {
  it('previews a plan and lists upcoming exams', () => {
    const run = schoolRun()
    const preview = previewTurn(run, [balanced, balanced, balanced, balanced])
    expect(preview.changes.some((c) => c.startsWith('Math +'))).toBe(true)
    const coming = upcomingEvents(run, 3)
    expect(coming[0].events.some((e) => e.kind === 'exam')).toBe(true)
  })
  it('gives class notes after a school turn', () => {
    const after = playTurn(schoolRun(), [balanced, balanced, balanced, balanced], seeded(3))
    const report = after.pending[0]
    expect(report.kind === 'report' && report.notes.length).toBeGreaterThanOrEqual(2)
  })
})

describe('exams', () => {
  it('gets harder each year and for entrance exams', () => {
    expect(examDifficulty('middle', 2, false)).toBeGreaterThan(examDifficulty('middle', 1, false))
    expect(examDifficulty('middle', 3, true)).toBeGreaterThan(examDifficulty('middle', 3, false))
  })
})
