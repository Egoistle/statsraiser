// Tests and entrance exams (see "Stats" and "Japanese school calendar" in the design doc).
// score = min(100, 100 × stat / difficulty + 5 × mood + roll(-8, 8)) + minigame bonus
import { BALANCE, heirloom } from './data'
import { applyEffects, clamp, hasTrait, round1, scarStrength, type Rng } from './rules'
import { statLabel } from './stats'
import type { ExamResult, HighSchoolTier, Pending, Run, Stage, StatId } from './types'

type ExamPending = Extract<Pending, { kind: 'exam' }>

const E = BALANCE.exam

/** How hard a test is: the stat an average student has at that point, as 60% of the difficulty. */
export function examDifficulty(stage: Stage, year: number, entrance: boolean): number {
  const table = (E.expected as Record<string, number[]>)[stage] ?? [50]
  const expected = table[Math.min(year, table.length) - 1]
  const base = Math.max(10, expected / E.expectedShare)
  return Math.round(entrance ? base * E.entranceBoost : base)
}

/** Points taken off by Test anxiety and added by Cool head. */
function examModifier(run: Run): number {
  const anxiety = scarStrength(run, 'testAnxiety')
  const penalty = anxiety === 1 ? 5 : anxiety > 0 ? 2 : 0
  const charms = run.heirlooms.reduce((sum, id) => sum + (heirloom(id).exam ?? 0), 0)
  return (hasTrait(run, 'coolHead') ? 3 : 0) + charms - penalty
}

/** Score for one subject, 0 to 100. */
export function examScore(run: Run, stat: StatId, difficulty: number, bonus: number, rng: Rng): number {
  const roll = (rng() * 2 - 1) * E.roll
  const base = Math.min(100, (100 * run.stats[stat]) / difficulty + E.moodPoints * run.meters.mood + roll)
  return Math.round(clamp(base + clamp(bonus, 0, E.minigameMax) + examModifier(run), 0, 100))
}

/** Standard normal CDF (good enough approximation for class ranks). */
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const d = 0.3989423 * Math.exp((-z * z) / 2)
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
  return z > 0 ? 1 - p : p
}

/** Place in a class of 35 from the average score. Classmates average 60. */
export function classRank(average: number, rng: Rng): number {
  const share = 1 - normalCdf((average - E.classMean) / E.classSd)
  const noisy = share + (rng() - 0.5) * 0.06
  return clamp(1 + Math.round((E.classSize - 1) * noisy), 1, E.classSize)
}

export function highSchoolTier(total: number): HighSchoolTier {
  for (const t of E.highSchoolTiers) if (total >= t.min) return t.tier as HighSchoolTier
  return 'vocational'
}

export const HIGH_SCHOOL_TIER_NAMES: Record<HighSchoolTier, string> = {
  elite: 'an elite high school',
  upper: 'an upper-tier high school',
  mid: 'a mid-tier high school',
  lower: 'a lower-tier high school',
  vocational: 'a vocational high school',
}

/**
 * Finish the test at the front of the queue. `bonuses` are minigame points per
 * subject (0 to 10; skipped minigames give 0).
 */
export function finishExam(run: Run, bonuses: Partial<Record<StatId, number>>, rng: Rng): Run {
  const exam = run.pending[0]
  if (!exam || exam.kind !== 'exam') throw new Error('No exam waiting')
  const scores: Partial<Record<StatId, number>> = {}
  let total = 0
  for (const s of exam.subjects) {
    scores[s] = examScore(run, s, exam.difficulty, bonuses[s] ?? 0, rng)
    total += scores[s]!
  }
  const average = total / exam.subjects.length
  const name = run.child.givenName
  const detail = exam.subjects.map((s) => `${statLabel(s)} ${scores[s]}`).join(', ')
  let next: Run = { ...run, pending: run.pending.slice(1), log: [...run.log] }
  let rank = 0

  if (exam.entrance === 'highSchool') {
    const tier = highSchoolTier(total)
    next.highSchoolTier = tier
    next.log.push(`${exam.name}: ${total} / ${exam.subjects.length * 100} (${detail}). ${name} gets into ${HIGH_SCHOOL_TIER_NAMES[tier]}.`)
  } else if (exam.entrance === 'commonTest') {
    next.log.push(`${exam.name}: ${total} / ${exam.subjects.length * 100} (${detail}).`)
  } else {
    rank = classRank(average, rng)
    next.log.push(`${exam.name}: rank ${rank} of ${E.classSize} (${detail}).`)
    next = applyRankEffects(next, rank)
  }

  const result: ExamResult = { name: exam.name, stage: exam.stage, year: exam.year, scores, total, rank }
  next.exams = [...next.exams, result]
  return next
}

/** Good ranks please the parents; poor ranks add Stress (doubled by Perfectionist). */
function applyRankEffects(run: Run, rank: number): Run {
  if (rank <= E.goodRank) return applyEffects(run, { favor: E.rankFavor, willpower: 0.5, stress: -3 })
  if (rank >= E.poorRank) {
    const stress = E.poorRankStress * (1 + scarStrength(run, 'perfectionist'))
    return applyEffects(run, { favor: -E.rankFavor, stress })
  }
  return run
}

/** Build the exam step for a calendar exam. */
export function makeExam(run: Run, name: string, id: string, subjects: StatId[]): ExamPending {
  const entrance = id === 'entranceExams' ? 'highSchool' : id.startsWith('commonTest') ? 'commonTest' : null
  return {
    kind: 'exam',
    name,
    subjects,
    difficulty: examDifficulty(run.stage, run.year, entrance !== null),
    entrance,
    stage: run.stage,
    year: run.year,
  }
}

/** Average score of a school year's class tests, for the report card. */
export function yearAverage(run: Run, stage: Stage, year: number): number | null {
  const tests = run.exams.filter((e) => e.stage === stage && e.year === year)
  if (tests.length === 0) return null
  const sum = tests.reduce((a, e) => a + e.total / Object.keys(e.scores).length, 0)
  return round1(sum / tests.length)
}
