// Passing on to the next generation (see "Inheritance across generations" in the design doc).
// Five things carry down: Talent caps, traits, family money, family reputation and heirlooms.
import { HEIRLOOM_REPUTATION_COST, TRAITS, UNIVERSITY_TIERS, major, university } from './data'
import { canStore, heirloomPicks, isSpecial } from './heirlooms'
import { clamp, pick, type Rng } from './rules'
import { STAT_IDS, STAT_MAX, makeStats } from './stats'
import { careerName, incomeClassFor } from './university'
import type { Family, GenerationRecord, IncomeClassId, NextChild, Partner, Run, TalentCaps } from './types'

/** Talent cap roll per stat: −10% to +15% on the parents' average. */
export const CAP_ROLL_MIN = -0.1
export const CAP_ROLL_MAX = 0.15
/** Most club achievements that count toward the run score. */
const MAX_ACHIEVEMENT_POINTS = 30

/** A brand new family line. The first child has rolled caps and no heirlooms. */
export function newFamily(familyName: string, incomeClass: IncomeClassId, caps: TalentCaps): Family {
  return {
    familyName,
    generations: [],
    reputation: 0,
    legacyPoints: 0,
    heirloomStorage: [],
    next: { generation: 1, caps, incomeClass, traits: [], heirlooms: [], parents: '', adopted: false },
  }
}

/**
 * Run score (design doc): result tier points + club results + (100 − peak Stress) / 2.
 * The best friend bonus comes with the friends update.
 */
export function runScore(run: Run): number {
  const tier = run.ending?.tier ?? run.result ?? 'D'
  const clubs = Math.min(MAX_ACHIEVEMENT_POINTS, run.achievements.length * 5)
  return Math.round(UNIVERSITY_TIERS[tier].points + clubs + (100 - run.peakStress) / 2)
}

/** Family reputation a run earns: a tenth of its score. */
export function reputationEarned(run: Run): number {
  return Math.round(runScore(run) / 10)
}

/** The heirloom that always passes down: a random one from the parent's set (specials pass anyway). */
export function rollHeirloomForFamily(run: Run, rng: Rng): string | null {
  const pool = run.heirlooms.filter((id) => !isSpecial(id))
  return pool.length ? pick(pool, rng) : null
}

/** After the wedding: open the family step and roll the heirloom that always passes down. */
export function toFamilyStep(run: Run, rng: Rng): Run {
  const e = run.ending
  if (!e || e.step !== 'marriage' || !e.partner) throw new Error('Not married yet')
  return { ...run, ending: { ...e, step: 'family', randomHeirloom: rollHeirloomForFamily(run, rng) } }
}

/** Heirlooms that pass down with no pick: the random one and every special one. */
export function autoHeirlooms(run: Run): string[] {
  const out = run.heirlooms.filter(isSpecial)
  const random = run.ending?.randomHeirloom
  if (random && !out.includes(random)) out.unshift(random)
  return out
}

/** Heirlooms the player can pick for the next child: the rest of the parent's set plus storage. */
export function pickableHeirlooms(run: Run, family: Family): string[] {
  const auto = autoHeirlooms(run)
  const out = run.heirlooms.filter((id) => !auto.includes(id))
  for (const id of family.heirloomStorage) if (!out.includes(id) && !auto.includes(id)) out.push(id)
  return out
}

/** Reputation the picks cost: anything past the free picks is bought. */
export function picksCost(generation: number, count: number): number {
  return Math.max(0, count - heirloomPicks(generation).free) * HEIRLOOM_REPUTATION_COST
}

/** Next child's caps: both parents' caps averaged, then a roll per stat. */
export function inheritCaps(a: TalentCaps, b: TalentCaps, rng: Rng): TalentCaps {
  const caps = makeStats(0)
  for (const id of STAT_IDS) {
    const roll = CAP_ROLL_MIN + rng() * (CAP_ROLL_MAX - CAP_ROLL_MIN)
    caps[id] = Math.round(clamp(((a[id] + b[id]) / 2) * (1 + roll), 1, STAT_MAX))
  }
  return caps
}

/** Next child's starting traits: one from each parent at 50% each, plus one random. */
export function inheritTraits(run: Run, partner: Partner, rng: Rng): string[] {
  const out: string[] = []
  if (run.traits.length && rng() < 0.5) out.push(pick(run.traits, rng))
  if (partner.trait && !out.includes(partner.trait) && rng() < 0.5) out.push(partner.trait)
  const pool = TRAITS.filter((t) => t.kind === 'good' && !out.includes(t.id))
  if (pool.length) out.push(pick(pool, rng).id)
  return out
}

/** A short record of a finished run for the family tree. */
export function generationRecord(run: Run): GenerationRecord {
  const e = run.ending!
  const bestStat = [...STAT_IDS].sort((a, b) => run.stats[b] - run.stats[a])[0]
  return {
    generation: run.generation,
    name: `${run.child.givenName} ${run.child.familyName}`,
    gender: run.child.gender,
    adopted: run.adopted,
    university: e.university ? university(e.university.universityId).name : null,
    major: e.university ? major(e.university.majorId).name : null,
    tier: e.tier ?? 'D',
    career: careerName(e.career),
    income: e.income,
    bestStat,
    partner: e.partner?.name ?? '',
    score: runScore(run),
    burnouts: run.burnouts,
  }
}

/**
 * The run ends: record it in the family tree, earn reputation, pay for heirloom
 * picks, store what can be stored, and set up the next child.
 */
export function passOn(family: Family, run: Run, picks: string[], rng: Rng): Family {
  const e = run.ending
  if (!e || e.step !== 'family' || !e.partner) throw new Error('Not ready to pass on')
  const generation = run.generation + 1
  const { free, bought } = heirloomPicks(generation)
  const pickable = pickableHeirlooms(run, family)
  if (picks.some((id) => !pickable.includes(id))) throw new Error('That heirloom cannot be picked')
  if (new Set(picks).size !== picks.length) throw new Error('Duplicate heirloom pick')
  if (picks.length > free + bought) throw new Error('Too many heirloom picks')
  const reputation = family.reputation + reputationEarned(run)
  const cost = picksCost(generation, picks.length)
  if (cost > reputation) throw new Error('Not enough reputation')

  const heirlooms = [...autoHeirlooms(run), ...picks]
  const storage = [...family.heirloomStorage]
  for (const id of run.heirlooms) if (canStore(id) && !storage.includes(id)) storage.push(id)

  const partner = e.partner
  const adopted = run.child.gender === partner.gender
  const next: NextChild = {
    generation,
    caps: inheritCaps(run.caps, partner.caps, rng),
    incomeClass: incomeClassFor(e.income),
    traits: inheritTraits(run, partner, rng),
    heirlooms,
    parents: `${run.child.givenName} and ${partner.name.split(' ')[0]}`,
    adopted,
  }
  return {
    ...family,
    generations: [...family.generations, generationRecord(run)],
    reputation: reputation - cost,
    legacyPoints: family.legacyPoints + runScore(run),
    heirloomStorage: storage.filter((id) => !heirlooms.includes(id)),
    next,
  }
}
