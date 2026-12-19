// Dev tools: skip ahead in a run with randomized stats, to test later parts quickly.
// Turn the whole panel off by setting DEV_TOOLS to false before release.
import { CLUBS } from './data'
import { CAST } from './romance'
import { examDifficulty, examScore, highSchoolTier } from './exams'
import { PASSION_IDS, STAT_IDS, SUBJECTS } from './stats'
import { EARLY_YEARS, pick, round1, topPassions, type Rng } from './rules'
import type { ExamResult, PassionId, Run, Stage } from './types'

export const DEV_TOOLS = true

export type SkipTarget = 'passion' | 'middle' | 'high' | 'graduation'

export const SKIP_LABELS: Record<SkipTarget, string> = {
  passion: 'Passion pick (age 6)',
  middle: 'Start of middle school',
  high: 'Start of high school',
  graduation: 'End of high school',
}

/** Typical stat range at each skip point (test build, 0 to 100). */
const STAT_RANGE: Record<SkipTarget, [number, number]> = {
  passion: [2, 10],
  middle: [12, 30],
  high: [30, 60],
  graduation: [35, 95],
}

const ORDER: Stage[] = ['early', 'elementary', 'middle', 'high', 'ronin', 'graduated']

/** Skip points still ahead of this run. */
export function skipTargets(run: Run): SkipTarget[] {
  const at = ORDER.indexOf(run.stage)
  const out: SkipTarget[] = []
  if (run.stage === 'early' && run.age < EARLY_YEARS) out.push('passion')
  if (at < ORDER.indexOf('middle')) out.push('middle')
  if (at < ORDER.indexOf('high')) out.push('high')
  if (at < ORDER.indexOf('graduated')) out.push('graduation')
  return out
}

/** Random stats in the target's range, never below the current value or above the Talent cap. */
function randomStats(run: Run, target: SkipTarget, rng: Rng): Run['stats'] {
  const [lo, hi] = STAT_RANGE[target]
  const stats = { ...run.stats }
  for (const id of STAT_IDS) stats[id] = round1(Math.min(run.caps[id], Math.max(stats[id], lo + rng() * (hi - lo))))
  return stats
}

function passionFor(run: Run, rng: Rng): PassionId {
  return run.passion ?? (run.age >= EARLY_YEARS ? topPassions(run)[0] : pick(PASSION_IDS, rng))
}

/** Jump to a later point of the run. Waiting steps are dropped. */
export function skipTo(run: Run, target: SkipTarget, rng: Rng): Run {
  let next: Run = { ...run, stats: randomStats(run, target, rng), pending: [], lostTurn: false, log: [...run.log] }

  if (target === 'passion') {
    for (const p of PASSION_IDS) next.exposure = { ...next.exposure, [p]: Math.floor(rng() * 5) }
    next = { ...next, stage: 'early', age: EARLY_YEARS, year: 0, month: 0, half: 0 }
  } else if (target === 'middle') {
    next = { ...next, passion: passionFor(run, rng), stage: 'middle', year: 1, month: 4, half: 0, age: 12 }
  } else if (target === 'high') {
    const total = SUBJECTS.reduce((sum, s) => sum + examScore(next, s, examDifficulty('middle', 3, true), 0, rng), 0)
    next = { ...next, passion: passionFor(run, rng), stage: 'high', year: 1, month: 4, half: 0, age: 15, highSchoolTier: highSchoolTier(total), club: null, parentPaid: next.parentPaid.filter((p) => p !== 'club') }
  } else {
    next.passion = passionFor(run, rng)
    if (!next.highSchoolTier) next.highSchoolTier = pick(['elite', 'upper', 'mid', 'lower', 'vocational'] as const, rng)
    // A real Common Test from the new stats, so university chances make sense.
    const difficulty = examDifficulty('high', 3, true)
    const scores: ExamResult['scores'] = {}
    let total = 0
    for (const s of SUBJECTS) {
      scores[s] = examScore(next, s, difficulty, 0, rng)
      total += scores[s]!
    }
    next.exams = [...next.exams, { name: 'University Entrance Common Test', stage: 'high', year: 3, scores, total, rank: 0 }]
    // A few club achievements, which add points to matching majors.
    const wins = Math.floor(rng() * 4)
    for (let i = 0; i < wins; i++) {
      const c = pick(CLUBS, rng)
      next.achievements = [...next.achievements, `${c.name} prize (dev skip)`]
      next.awards = [...next.awards, c.stat]
    }
    next.peakStress = Math.max(next.peakStress, Math.round(20 + rng() * 70))
    // Random Romance with one or two candidates, so the marriage picker has someone from high school.
    const romance = { ...(next.romance ?? {}) }
    for (const c of CAST) if (rng() < 0.5) romance[c.id] = Math.max(romance[c.id] ?? 0, Math.round(10 + rng() * 85))
    next.romance = romance
    next.romanceSeen = [...new Set([...(next.romanceSeen ?? []), 'intro'])]
    next = { ...next, stage: 'graduated', year: 3, month: 3, half: 0, age: 18, club: null, parentPaid: [] }
  }
  next.log.push(`[Dev] Skipped to: ${SKIP_LABELS[target]}.`)
  return next
}
