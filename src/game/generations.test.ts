import { describe, expect, it } from 'vitest'
import { advanceCalendar } from './calendar'
import { finishExam } from './exams'
import { heirloomPicks, rollHeirloom } from './heirlooms'
import { inheritCaps, newFamily, passOn, picksCost, toFamilyStep } from './inheritance'
import { adopts, propose, proposalChance } from './marriage'
import { choosePassion, newRun, playEarlyYear, type Rng } from './rules'
import { chooseEvent, finishClubEvent, finishReport, finishYearEnd, playTurn } from './school'
import { makeStats } from './stats'
import type { ExamResult, Run, WeekPlan } from './types'
import {
  acceptanceChance,
  applyToUniversities,
  careerOptions,
  chooseCareer,
  chooseUniversity,
  chooseVocational,
  incomeClassFor,
  startApplications,
  startRonin,
} from './university'

const child = { gender: 'girl' as const, givenName: 'Aoi', familyName: 'Sato' }
const always = (n: number): Rng => () => n

function seeded(seed: number): Rng {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

/** A run that has just graduated, with a chosen Common Test total and stats. */
function graduated(total: number, stat = 60): Run {
  const run = newRun(child, makeStats(100), 'middle')
  const test: ExamResult = { name: 'University Entrance Common Test', stage: 'high', year: 3, scores: {}, total, rank: 0 }
  return { ...run, stage: 'graduated', age: 18, stats: makeStats(stat), exams: [test] }
}

describe('university applications', () => {
  it('uses the tier gate, then the major stat against the target with steepness (design doc table)', () => {
    // Doc example: a stat at 75% of the target gives 42% (S), 56% (A), 65% (B), 75% (C).
    expect(acceptanceChance(graduated(450, 67.5), 'toto', 'biology')).toBe(0.42)
    expect(acceptanceChance(graduated(450, 52.5), 'wakaba', 'biology')).toBe(0.56)
    expect(acceptanceChance(graduated(450, 37.5), 'kitakaze', 'biology')).toBe(0.65)
    expect(acceptanceChance(graduated(450, 22.5), 'hoshizora', 'biology')).toBe(0.75)
    // Below the minimum total the chance is 0, whatever the stat.
    expect(acceptanceChance(graduated(399, 100), 'toto', 'biology')).toBe(0)
  })

  it('counts club achievements in the major stat', () => {
    const run = { ...graduated(450, 45), awards: ['science' as const, 'science' as const] }
    expect(acceptanceChance(run, 'kitakaze', 'biology')).toBe(1)
    expect(acceptanceChance(run, 'kitakaze', 'law')).toBeLessThan(1)
  })

  it('goes from applications to a career and sets the income class', () => {
    let run = startApplications(graduated(320, 80))
    run = applyToUniversities(run, [{ universityId: 'wakaba', majorId: 'biology' }], always(0))
    expect(run.ending!.applications[0].accepted).toBe(true)
    run = chooseUniversity(run, 0)
    expect(run.result).toBe('A')
    const options = careerOptions(run)
    expect(options.find((o) => o.id === 'doctor')!.open).toBe(true)
    run = chooseCareer(run, 'doctor', seeded(1))
    expect(run.ending!.step).toBe('marriage')
    expect(run.ending!.income).toBe(650000)
    expect(incomeClassFor(run.ending!.income)).toBe('affluent')
    expect(run.ending!.candidates).toHaveLength(4)
  })

  it('locks doctor below tier A, and pays vocational careers by stat', () => {
    let run = applyToUniversities(startApplications(graduated(200, 80)), [{ universityId: 'kitakaze', majorId: 'biology' }], always(0))
    run = chooseUniversity(run, 0)
    expect(careerOptions(run).find((o) => o.id === 'doctor')!.open).toBe(false)

    let voc = applyToUniversities(startApplications(graduated(0, 100)), [{ universityId: 'toto', majorId: 'law' }], always(0))
    expect(voc.ending!.applications[0].accepted).toBe(false)
    voc = chooseVocational(voc)
    expect(voc.result).toBe('D')
    expect(careerOptions(voc).find((o) => o.id === 'localAthlete')!.income).toBe(400000)
  })

  it('allows one ronin year that ends with a Common Test retake', () => {
    const failed = applyToUniversities(startApplications(graduated(0, 30)), [{ universityId: 'toto', majorId: 'law' }], always(0.5))
    let run = startRonin(failed)
    expect([run.stage, run.month, run.age]).toEqual(['ronin', 4, 19])
    const rng = seeded(7)
    const week: WeekPlan = { afterSchool: 'rest', evening: 'selfStudy:math', weekend: 'rest' }
    let turns = 0
    while (run.stage === 'ronin') {
      run = playTurn(run, [week, week, week, week].slice(0, run.half ? 2 : 4), rng)
      while (run.pending.length) {
        const s = run.pending[0]
        if (s.kind === 'event') run = chooseEvent(run, 0)
        else if (s.kind === 'exam') run = finishExam(run, {}, rng)
        else if (s.kind === 'clubEvent') run = finishClubEvent(run, 0, rng)
        else if (s.kind === 'report') run = finishReport(run)
        else run = finishYearEnd(run, null)
      }
      turns++
    }
    expect(turns).toBe(13)
    expect(run.stage).toBe('graduated')
    expect(run.exams.filter((e) => e.name.startsWith('University Entrance Common Test'))).toHaveLength(2)
    const again = applyToUniversities(startApplications(run), [{ universityId: 'toto', majorId: 'law' }], always(0.99))
    expect(() => startRonin(again)).toThrow()
  })

  it('ronin months move like high school months', () => {
    let run: Run = { ...graduated(0), stage: 'ronin', year: 1, month: 12, half: 0 }
    run = advanceCalendar(run)
    expect(run.month).toBe(1)
    run = advanceCalendar(advanceCalendar(advanceCalendar(run)))
    expect(run.stage).toBe('graduated')
  })
})

function married(gender: 'girl' | 'boy', accept: boolean): Run {
  let run = applyToUniversities(startApplications(graduated(320, 80)), [{ universityId: 'wakaba', majorId: 'law' }], always(0))
  run = chooseCareer(chooseUniversity(run, 0), 'lawyer', seeded(3))
  const partner = { ...run.ending!.candidates[0], gender }
  run = { ...run, ending: { ...run.ending!, candidates: [partner, ...run.ending!.candidates.slice(1)] } }
  return propose(run, 0, always(accept ? 0 : 0.999))
}

describe('marriage', () => {
  it('keeps the yes chance between 5% and 95%', () => {
    const run = married('boy', true)
    for (const p of run.ending!.candidates) {
      const c = proposalChance(run, p)
      expect(c).toBeGreaterThanOrEqual(0.05)
      expect(c).toBeLessThanOrEqual(0.95)
    }
  })

  it('marries the candidate on a yes, and arranges a marriage on a no', () => {
    const yes = married('boy', true)
    expect(yes.ending!.partner!.arranged).toBe(false)
    const no = married('boy', false)
    expect(no.ending!.proposal!.accepted).toBe(false)
    expect(no.ending!.partner!.arranged).toBe(true)
  })

  it('same-sex couples adopt', () => {
    const run = married('girl', true)
    expect(adopts(run, run.ending!.partner!)).toBe(true)
  })
})

describe('inheritance', () => {
  it('follows the heirloom pick table', () => {
    const table = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((g) => {
      const p = heirloomPicks(g)
      return `${p.free}+${p.bought}`
    })
    expect(table).toEqual(['0+0', '1+0', '1+1', '2+0', '2+1', '3+0', '3+1', '4+0', '4+1', '4+1'])
    expect(picksCost(3, 2)).toBe(10)
    expect(picksCost(2, 1)).toBe(0)
  })

  it('mixes caps from both parents within −10% and +15%', () => {
    const a = makeStats(80)
    const b = makeStats(60)
    expect(inheritCaps(a, b, always(0)).math).toBe(63)
    expect(inheritCaps(a, b, always(0.999)).math).toBe(80)
  })

  it('passes on caps, money, traits, reputation and heirlooms to the next child', () => {
    let run = married('boy', true)
    run = { ...run, traits: ['calm'], heirlooms: ['abacus', 'microscope', 'familyCrest'] }
    run = toFamilyStep(run, always(0))
    expect(run.ending!.randomHeirloom).toBe('abacus')
    const family = newFamily('Sato', 'middle', makeStats(80))
    const next = passOn(family, run, ['microscope'], seeded(5))
    expect(next.generations).toHaveLength(1)
    expect(next.generations[0].career).toBe('Lawyer')
    expect(next.reputation).toBeGreaterThan(0)
    expect(next.next!.generation).toBe(2)
    expect(next.next!.incomeClass).toBe('affluent')
    expect(next.next!.heirlooms.sort()).toEqual(['abacus', 'familyCrest', 'microscope'])
    expect(next.next!.adopted).toBe(false)
    expect(next.next!.traits.length).toBeGreaterThanOrEqual(1)

    // The next child starts from it.
    const kid = newRun({ gender: 'boy', givenName: 'Ren', familyName: 'Sato' }, next.next!.caps, next.next!.incomeClass, next.next!)
    expect(kid.generation).toBe(2)
    expect(kid.heirlooms).toHaveLength(3)
    expect(kid.log[0]).toContain('born to Aoi and')
  })

  it('stores unpicked rare heirlooms and drops common ones', () => {
    let run = married('boy', true)
    run = { ...run, heirlooms: ['abacus', 'englishDictionary', 'microscope'] }
    run = toFamilyStep(run, always(0))
    const next = passOn(newFamily('Sato', 'middle', makeStats(80)), run, [], seeded(5))
    expect(next.next!.heirlooms).toEqual(['abacus'])
    expect(next.heirloomStorage).toEqual(['microscope'])
    expect(() => passOn(newFamily('Sato', 'middle', makeStats(80)), run, ['englishDictionary', 'microscope'], seeded(5))).toThrow()
  })

  it('rolls heirlooms the child does not have yet', () => {
    expect(rollHeirloom(['abacus'], always(0))).not.toBe('abacus')
  })
})

describe('a whole life', () => {
  it('plays a child from birth to passing on, then starts the next generation', () => {
    const rng = seeded(11)
    let run = newRun(child, makeStats(95), 'middle')
    for (let i = 0; i < 6; i++) run = playEarlyYear(run, ['blocks', 'otherKids'], rng)
    run = choosePassion(run, 'math')
    const week: WeekPlan = { afterSchool: 'hangOut', evening: 'selfStudy:math', weekend: 'rest' }
    while (run.stage !== 'graduated') {
      run = playTurn(run, [week, week, week, week].slice(0, run.half ? 2 : 4), rng)
      while (run.pending.length) {
        const s = run.pending[0]
        if (s.kind === 'event') run = chooseEvent(run, 0)
        else if (s.kind === 'exam') run = finishExam(run, {}, rng)
        else if (s.kind === 'clubEvent') run = finishClubEvent(run, 0, rng)
        else if (s.kind === 'report') run = finishReport(run)
        else run = finishYearEnd(run, s.traitOptions[0] ?? null)
      }
    }
    run = applyToUniversities(startApplications(run), [{ universityId: 'hoshizora', majorId: 'mathematics' }], rng)
    run = run.ending!.applications[0].accepted ? chooseUniversity(run, 0) : chooseVocational(run)
    run = chooseCareer(run, careerOptions(run).find((o) => o.open)!.id, rng)
    run = toFamilyStep(propose(run, 0, rng), rng)
    const family = passOn(newFamily('Sato', 'middle', makeStats(95)), run, [], rng)
    expect(family.generations[0].name).toBe('Aoi Sato')
    expect(family.next!.generation).toBe(2)
  })
})

describe('dev skips', () => {
  it('jumps from birth to the end of high school with stats under the caps and a Common Test', async () => {
    const { skipTo, skipTargets } = await import('./dev')
    const run = newRun(child, makeStats(80), 'middle')
    expect(skipTargets(run)).toEqual(['passion', 'middle', 'high', 'graduation'])
    const done = skipTo(run, 'graduation', seeded(2))
    expect(done.stage).toBe('graduated')
    expect(done.passion).not.toBeNull()
    expect(Math.max(...Object.values(done.stats))).toBeLessThanOrEqual(80)
    expect(skipTargets(done)).toEqual([])
    const apps = applyToUniversities(startApplications(done), [{ universityId: 'hoshizora', majorId: 'law' }], seeded(3))
    expect(apps.ending!.applications).toHaveLength(1)
  })

  it('a skip to high school leaves a playable turn', async () => {
    const { skipTo } = await import('./dev')
    let run = skipTo(newRun(child, makeStats(80), 'middle'), 'high', seeded(4))
    expect([run.stage, run.month, run.highSchoolTier !== null]).toEqual(['high', 4, true])
    const week: WeekPlan = { afterSchool: 'rest', evening: 'selfStudy:math', weekend: 'rest' }
    run = playTurn(run, [week, week, week, week], seeded(5))
    expect(run.month).toBe(5)
  })
})
