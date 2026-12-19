import { describe, expect, it } from 'vitest'
import { finishExam } from './exams'
import { makeCandidates, proposalChance, propose } from './marriage'
import { CAST, addRomance, canDate, queueRomance, romanceWith } from './romance'
import { newRun, type Rng } from './rules'
import { chooseEvent, finishClubEvent, finishReport, finishYearEnd, playTurn, slotOptions } from './school'
import { makeStats } from './stats'
import type { Run, WeekPlan } from './types'

const child = { gender: 'boy' as const, givenName: 'Ren', familyName: 'Ito' }
const always = (n: number): Rng => () => n

/** A first-year high schooler in April with enough money for dates. */
function highSchooler(): Run {
  const run = newRun(child, makeStats(90), 'middle')
  return { ...run, stage: 'high', year: 1, month: 4, age: 15, passion: 'math', highSchoolTier: 'mid', stats: makeStats(40), meters: { ...run.meters, money: 100000 } }
}

function clearPending(run: Run, rng: Rng): Run {
  while (run.pending.length > 0) {
    const step = run.pending[0]
    if (step.kind === 'event') run = chooseEvent(run, 0)
    else if (step.kind === 'exam') run = finishExam(run, {}, rng)
    else if (step.kind === 'clubEvent') run = finishClubEvent(run, 0, rng)
    else if (step.kind === 'report') run = finishReport(run)
    else run = finishYearEnd(run, null)
  }
  return run
}

const dating: WeekPlan = { afterSchool: 'date:kotone', evening: 'rest', weekend: 'rest' }

describe('romance', () => {
  it('has the four placeholder candidates', () => {
    expect(CAST.map((c) => c.id)).toEqual(['kotone', 'shun', 'reina', 'takeru'])
    for (const c of CAST) expect(c.story.map((s) => s.at)).toEqual([20, 40, 60, 80, 90])
  })

  it('meets the cast after the first high school turn, then opens dates', () => {
    let run = highSchooler()
    expect(canDate(run)).toBe(false)
    expect(slotOptions(run, 'afterSchool').some((o) => o.value.startsWith('date:'))).toBe(false)
    run = playTurn(run, Array(4).fill({ afterSchool: 'rest', evening: 'rest', weekend: 'rest' }), always(0.99))
    expect(run.pending.some((p) => p.kind === 'event' && p.title === 'New faces at high school')).toBe(true)
    run = clearPending(run, always(0.5))
    expect(canDate(run)).toBe(true)
    expect(slotOptions(run, 'afterSchool').filter((o) => o.value.startsWith('date:'))).toHaveLength(4)
    // Not before high school.
    expect(canDate({ ...run, stage: 'middle' })).toBe(false)
  })

  it('raises Romance with dates and unlocks the storyline in order', () => {
    let run = { ...highSchooler(), romanceSeen: ['intro'] }
    run = playTurn(run, Array(4).fill(dating), always(0.99))
    expect(romanceWith(run, 'kotone')).toBeGreaterThan(5)
    expect(romanceWith(run, 'shun')).toBe(0)
    // At 20, the first story step is queued, once.
    run = clearPending({ ...run, romance: { kotone: 20 } }, always(0.5))
    const queued = queueRomance(run, always(0.99))
    const story = queued.pending.find((p) => p.kind === 'event' && p.castId === 'kotone')
    expect(story && story.kind === 'event' && story.title).toBe('Kotone: the empty music room')
    expect(queued.romanceSeen).toContain('kotone-20')
    expect(queueRomance(queued, always(0.99)).pending).toHaveLength(queued.pending.length)
    // Its choice adds Romance.
    const chosen = chooseEvent({ ...queued, pending: [story!] }, 0)
    expect(romanceWith(chosen, 'kotone')).toBe(26)
  })

  it('gives club time with a candidate in the same club a little Romance', () => {
    const run = { ...highSchooler(), romanceSeen: ['intro'], club: 'kendo', parentPaid: ['club'] }
    const after = playTurn(run, Array(4).fill({ afterSchool: 'club', evening: 'rest', weekend: 'rest' }), always(0.99))
    expect(romanceWith(after, 'takeru')).toBeGreaterThan(0)
    expect(romanceWith(after, 'kotone')).toBe(0)
  })

  it('slows Romance with the Withdrawn scar', () => {
    const run = { ...highSchooler(), scars: [{ id: 'withdrawn', eased: false }] }
    expect(romanceWith(addRomance(run, 'reina', 10), 'reina')).toBe(7)
    expect(romanceWith(addRomance(run, 'reina', 50), 'reina')).toBe(35)
  })
})

describe('Valentine and White Day', () => {
  it('lets chocolate go to a candidate, who answers on White Day', () => {
    let run: Run = { ...highSchooler(), month: 2, romanceSeen: ['intro'] }
    run = playTurn(run, Array(4).fill({ afterSchool: 'rest', evening: 'rest', weekend: 'rest' }), always(0.99))
    run = finishReport(run)
    const step = run.pending[0]
    expect(step.kind === 'event' && step.title).toBe("Valentine's Day")
    const choices = step.kind === 'event' ? step.choices : []
    expect(choices.map((c) => c.text)).toContain('Give homemade chocolate to Shun')
    expect(choices[0].text).toBe('Hand out chocolates to friends')
    run = chooseEvent(run, choices.findIndex((c) => c.castId === 'shun'))
    expect(romanceWith(run, 'shun')).toBe(8)
    run = clearPending(run, always(0.5))
    expect(run.month).toBe(3)
    run = playTurn(run, Array(4).fill({ afterSchool: 'rest', evening: 'rest', weekend: 'rest' }), always(0.99))
    expect(run.pending.some((p) => p.kind === 'event' && p.title === 'White Day with Shun')).toBe(true)
  })

  it('keeps the old choices before the cast is met', () => {
    let run: Run = { ...highSchooler(), month: 2, romanceSeen: [] }
    run = finishReport(playTurn(run, Array(4).fill({ afterSchool: 'rest', evening: 'rest', weekend: 'rest' }), always(0.99)))
    const step = run.pending.find((p) => p.kind === 'event' && p.title === "Valentine's Day")
    expect(step && step.kind === 'event' && step.choices).toHaveLength(2)
  })
})

describe('romance in the marriage picker', () => {
  function atMarriage(romance: Record<string, number>): Run {
    const run = { ...highSchooler(), stage: 'graduated' as const, romance }
    const ending = {
      step: 'marriage' as const,
      applications: [],
      university: null,
      tier: null,
      career: 'clerk',
      income: 200000,
      candidates: [],
      proposal: null,
      partner: null,
      randomHeirloom: null,
    }
    const withEnding = { ...run, ending }
    return { ...withEnding, ending: { ...ending, candidates: makeCandidates(withEnding, always(0.3)) } }
  }

  it('lists candidates with Romance first, and Romance is the chance of a yes', () => {
    const run = atMarriage({ reina: 72, shun: 30 })
    const [first, second, ...rest] = run.ending!.candidates
    expect(first.castId).toBe('reina')
    expect(second.castId).toBe('shun')
    expect(rest.every((p) => !p.castId)).toBe(true)
    expect(rest.length).toBe(4)
    expect(proposalChance(run, first)).toBe(0.72)
    expect(first.caps.stamina).toBe(95)
    expect(first.trait).toBe('athletic')
  })

  it('marries the candidate on a yes', () => {
    const run = atMarriage({ takeru: 90 })
    const yes = propose(run, 0, always(0.5))
    expect(yes.ending!.partner!.castId).toBe('takeru')
    const no = propose(run, 0, always(0.95))
    expect(no.ending!.partner!.arranged).toBe(true)
  })

  it('shows only random NPCs without any Romance', () => {
    expect(atMarriage({}).ending!.candidates.every((p) => !p.castId)).toBe(true)
  })
})
