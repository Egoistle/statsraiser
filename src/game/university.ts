// After high school: university applications, results and careers
// (see "Endings and scoring" in the design doc).
// Steps are kept in run.ending, so a refresh keeps the player where they were.
import {
  AWARD_POINTS,
  CAREERS,
  INCOME_THRESHOLDS,
  MAJORS,
  UNIVERSITY_TIERS,
  VOCATIONAL_CAREERS,
  VOCATIONAL_INCOME,
  major,
  university,
} from './data'
import { makeCandidates } from './marriage'
import { clamp, type Rng } from './rules'
import { STAT_MAX, statLabel } from './stats'
import type { Career, Ending, IncomeClassId, ResultTier, Run, StatId, VocationalCareer } from './types'

export const MAX_APPLICATIONS = 3
const TIER_ORDER: ResultTier[] = ['S', 'A', 'B', 'C', 'D']

/** The latest Common Test total (out of 500). A ronin retake replaces the first try. */
export function commonTestTotal(run: Run): number {
  const tests = run.exams.filter((e) => e.name.startsWith('University Entrance Common Test'))
  return tests.length ? tests[tests.length - 1].total : 0
}

/** Points a major gets from club achievements that used its stat. */
export function awardPoints(run: Run, stat: StatId): number {
  return run.awards.filter((s) => s === stat).length * AWARD_POINTS
}

/**
 * Acceptance chance for one university and major (0 to 1):
 * 0 below the tier's minimum Common Test total, otherwise
 * (major stat + achievement points) / target, raised to the tier's steepness.
 */
export function acceptanceChance(run: Run, universityId: string, majorId: string): number {
  const tier = UNIVERSITY_TIERS[university(universityId).tier]
  if (commonTestTotal(run) < tier.minTotal) return 0
  const m = major(majorId)
  const share = Math.min(1, (run.stats[m.stat] + awardPoints(run, m.stat)) / tier.target)
  return Math.round(Math.pow(share, tier.steepness) * 100) / 100
}

export function hadRoninYear(run: Run): boolean {
  return run.turns.some((t) => t.stage === 'ronin')
}

function emptyEnding(): Ending {
  return {
    step: 'apply',
    applications: [],
    university: null,
    tier: null,
    career: null,
    income: 0,
    candidates: [],
    proposal: null,
    partner: null,
    randomHeirloom: null,
  }
}

/** Open the application step after graduation. */
export function startApplications(run: Run): Run {
  if (run.stage !== 'graduated') throw new Error('Not graduated yet')
  return { ...run, ending: emptyEnding() }
}

function ending(run: Run, step: Ending['step']): Ending {
  if (!run.ending || run.ending.step !== step) throw new Error(`Not at the ${step} step`)
  return run.ending
}

/** Apply to up to 3 university and major pairs. Each one rolls on its own. */
export function applyToUniversities(run: Run, picks: { universityId: string; majorId: string }[], rng: Rng): Run {
  const e = ending(run, 'apply')
  if (picks.length === 0 || picks.length > MAX_APPLICATIONS) throw new Error(`Pick 1 to ${MAX_APPLICATIONS} applications`)
  const applications = picks.map((p) => {
    const chance = acceptanceChance(run, p.universityId, p.majorId)
    return { ...p, chance, accepted: rng() < chance }
  })
  const name = run.child.givenName
  const lines = applications.map(
    (a) => `${university(a.universityId).name} (${major(a.majorId).name}): ${a.accepted ? 'accepted!' : 'not accepted.'}`,
  )
  return {
    ...run,
    ending: { ...e, step: 'results', applications },
    log: [...run.log, `${name}'s university results. ${lines.join(' ')}`],
  }
}

/** Go to one of the universities that accepted the child. */
export function chooseUniversity(run: Run, index: number): Run {
  const e = ending(run, 'results')
  const a = e.applications[index]
  if (!a?.accepted) throw new Error('That university did not accept the child')
  const u = university(a.universityId)
  return {
    ...run,
    result: u.tier,
    ending: { ...e, step: 'career', university: { universityId: u.id, majorId: a.majorId }, tier: u.tier },
    log: [...run.log, `${run.child.givenName} enrolls at ${u.name} to study ${major(a.majorId).name}.`],
  }
}

/** Skip university: vocational school or a first job (tier D). Not a loss: some careers pay well. */
export function chooseVocational(run: Run): Run {
  const e = ending(run, 'results')
  return {
    ...run,
    result: 'D',
    ending: { ...e, step: 'career', university: null, tier: 'D' },
    log: [...run.log, `${run.child.givenName} skips university and heads for vocational school and work.`],
  }
}

/** No luck this year: one ronin year at a prep school (yobiko), then the Common Test again. */
export function startRonin(run: Run): Run {
  ending(run, 'results')
  if (hadRoninYear(run)) throw new Error('Only one ronin year')
  return {
    ...run,
    stage: 'ronin',
    year: 1,
    month: 4,
    half: 0,
    age: run.age + 1,
    club: null,
    parentPaid: run.parentPaid.filter((p) => p !== 'club'),
    ending: undefined,
    log: [...run.log, `${run.child.givenName} becomes a ronin and spends a year at a yobiko to try again.`],
  }
}

export function tierAtLeast(tier: ResultTier, min: ResultTier): boolean {
  return TIER_ORDER.indexOf(tier) <= TIER_ORDER.indexOf(min)
}

export interface CareerOption {
  id: string
  name: string
  income: number
  open: boolean
  /** Why it is closed, or which stat sets the pay. */
  note: string
}

/** Monthly income for a university career: the tier's base income times the career's factor. */
export function careerIncome(c: Career, tier: ResultTier): number {
  return Math.round((UNIVERSITY_TIERS[tier].income * c.factor) / 1000) * 1000
}

/** Monthly income for a vocational career: a base plus a share by the matching stat. */
export function vocationalIncome(run: Run, c: VocationalCareer): number {
  const share = clamp(run.stats[c.stat] / STAT_MAX, 0, 1)
  return Math.round((VOCATIONAL_INCOME.base + VOCATIONAL_INCOME.perStat * share) / 1000) * 1000
}

/** Careers to pick from: the major's list, or the vocational list on the D route. */
export function careerOptions(run: Run): CareerOption[] {
  const e = run.ending
  if (!e?.tier) return []
  if (!e.university) {
    return VOCATIONAL_CAREERS.map((c) => ({ id: c.id, name: c.name, income: vocationalIncome(run, c), open: true, note: `pay rises with ${statLabel(c.stat)}` }))
  }
  return major(e.university.majorId).careers.map((id) => {
    const c = CAREERS.find((x) => x.id === id)!
    const open = !c.minTier || tierAtLeast(e.tier!, c.minTier)
    return { id, name: c.name, income: careerIncome(c, e.tier!), open, note: open ? '' : `needs a tier ${c.minTier} university or better` }
  })
}

/** Income class for a monthly income (sets the next child's allowance and juku chances). */
export function incomeClassFor(income: number): IncomeClassId {
  for (const t of INCOME_THRESHOLDS) if (income >= t.min) return t.id
  return 'poor'
}

/** Pick a career. This sets the family income and opens the marriage picker. */
export function chooseCareer(run: Run, careerId: string, rng: Rng): Run {
  const e = ending(run, 'career')
  const option = careerOptions(run).find((o) => o.id === careerId)
  if (!option || !option.open) throw new Error('That career is not open')
  const next: Run = {
    ...run,
    ending: { ...e, career: careerId, income: option.income },
    log: [...run.log, `${run.child.givenName} graduates and becomes a ${option.name.toLowerCase()} (¥${option.income.toLocaleString()} a month).`],
  }
  return { ...next, ending: { ...next.ending!, step: 'marriage', candidates: makeCandidates(next, rng) } }
}

/** Display name of the chosen career. */
export function careerName(id: string | null): string {
  if (!id) return ''
  return CAREERS.find((c) => c.id === id)?.name ?? VOCATIONAL_CAREERS.find((c) => c.id === id)?.name ?? id
}

/** All majors, for the application picker. */
export function majorsList() {
  return MAJORS
}
