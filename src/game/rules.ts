// Shared game rules plus early childhood. They never change their inputs:
// each one returns a new Run, which keeps React state updates simple and testable.
// School-year rules are in school.ts, tests in exams.ts.
import { BALANCE, EARLY_ACTIVITIES, NAMES, RANDOM_EVENTS, heirloom } from './data'
import { PASSION_IDS, PASSION_LABELS, PASSION_STATS, STAT_IDS, STAT_MAX, makeStats } from './stats'
import type {
  ChildProfile,
  Effects,
  Gender,
  IncomeClassId,
  MeterId,
  Meters,
  PassionId,
  Run,
  StatId,
  TalentCaps,
} from './types'

/** A random number in [0, 1). Passed in so tests can use fixed values. */
export type Rng = () => number

export const EARLY_YEARS = 6
export const EARLY_PICKS_PER_YEAR = 2
export const SPARK_CHANCE = 0.2
export const SPARK_STREAK = 3

const METER_IDS: MeterId[] = ['energy', 'stress', 'mood', 'money', 'popularity']
const METER_LIMITS: Record<MeterId, [number, number]> = {
  energy: [0, BALANCE.energyMax],
  stress: [0, 100],
  mood: [-2, 2],
  money: [0, Infinity],
  popularity: [0, 100],
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export function pick<T>(list: T[], rng: Rng): T {
  return list[Math.floor(rng() * list.length)]
}

/** Pick `count` different items. */
export function pickSome<T>(list: T[], count: number, rng: Rng): T[] {
  const pool = [...list]
  const out: T[] = []
  while (out.length < count && pool.length > 0) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0])
  return out
}

/** Keep a value tidy: one decimal place. */
export function round1(n: number): number {
  return Math.round(n * 10) / 10
}

/** Stats keep two decimals so small weekly gains still add up. */
function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/** Max Energy (design doc, Meters). */
export function maxEnergy(): number {
  return BALANCE.energyMax
}

/** How strong a Burnout scar is: 0 = none, 0.5 = eased, 1 = full. */
export function scarStrength(run: Run, id: string): number {
  const scar = run.scars.find((s) => s.id === id)
  if (!scar) return 0
  return scar.eased ? 0.5 : 1
}

export function hasTrait(run: Run, id: string): boolean {
  return run.traits.includes(id)
}

/** Stress level where gains start dropping (70, or lower with the Fragile scar). */
export function stressThreshold(run: Run): number {
  return BALANCE.highStress - 20 * scarStrength(run, 'fragile')
}

/**
 * Growth rule from the design doc: gain = base × (1 + stat / growthScale) × multipliers.
 * Gains get bigger as the child gets better, and the Talent cap is a hard ceiling.
 * Losses are applied in full. Returns the new stat value.
 */
export function applyGain(value: number, gain: number, cap: number): number {
  if (gain <= 0) return round2(clamp(value + gain, 0, STAT_MAX))
  const limit = Math.min(cap, STAT_MAX)
  if (value >= limit) return value
  const grown = gain * (1 + value / BALANCE.growthScale)
  return round2(clamp(value + grown, 0, limit))
}

const TRAIT_STAT_BONUS: Record<string, [StatId[], number]> = {
  bookworm: [['japanese', 'social'], 0.15],
  numberSense: [['math', 'science'], 0.15],
  worldly: [['english'], 0.2],
  athletic: [['sports', 'stamina'], 0.15],
  artistic: [['arts', 'creativity'], 0.15],
  sociable: [['charm'], 0.2],
}

/** Everything that multiplies gains for one stat: Passion, traits, scars and high Stress. */
export function gainMultiplier(run: Run, stat: StatId): number {
  let m = 1
  if (run.passion && PASSION_STATS[run.passion].includes(stat)) m += BALANCE.passionBonus
  if (run.sparkPassion && PASSION_STATS[run.sparkPassion].includes(stat)) m += BALANCE.passionBonus / 2
  for (const [id, [stats, bonus]] of Object.entries(TRAIT_STAT_BONUS)) {
    if (hasTrait(run, id) && stats.includes(stat)) m += bonus
  }
  for (const id of run.heirlooms) {
    const h = heirloom(id)
    if (h.bonus && h.stats?.includes(stat)) m += h.bonus
  }
  if (stat === 'charm') m *= 1 - 0.3 * scarStrength(run, 'withdrawn')
  if (run.meters.stress > stressThreshold(run)) m *= 1 - BALANCE.highStressPenalty
  return m
}

/** Stress gains are cut by Willpower and the Calm trait. Relief is applied in full. */
export function stressChange(run: Run, amount: number): number {
  if (amount <= 0) return amount
  let m = 1 - (BALANCE.willpowerStressCut * run.stats.willpower) / STAT_MAX
  if (hasTrait(run, 'calm')) m *= 0.85
  for (const id of run.heirlooms) m *= 1 - (heirloom(id).stressCut ?? 0)
  return amount * m
}

/**
 * Apply stat and meter changes to a run. `mult` scales positive stat gains
 * (used for stage, summer and school-tier bonuses).
 */
export function applyEffects(run: Run, effects: Effects, mult = 1): Run {
  const stats = { ...run.stats }
  const meters: Meters = { ...run.meters }
  let parentFavor = run.parentFavor
  for (const [key, amount] of Object.entries(effects)) {
    if (amount === undefined || amount === 0) continue
    if ((STAT_IDS as string[]).includes(key)) {
      const id = key as StatId
      const gain = amount > 0 ? amount * mult * gainMultiplier(run, id) : amount
      stats[id] = applyGain(stats[id], gain, run.caps[id])
    } else if (key === 'favor') {
      const change = amount < 0 ? amount * (1 + 0.5 * scarStrength(run, 'rebellious')) : amount
      parentFavor = round1(clamp(parentFavor + change, 0, 100))
    } else if ((METER_IDS as string[]).includes(key)) {
      const id = key as MeterId
      let change = amount
      if (id === 'stress') change = stressChange(run, amount)
      if (id === 'popularity' && amount > 0) change = amount * (1 - 0.3 * scarStrength(run, 'withdrawn'))
      const [min, max] = METER_LIMITS[id]
      meters[id] = id === 'money' ? Math.max(min, Math.round(meters[id] + change)) : round1(clamp(meters[id] + change, min, max))
    }
  }
  return { ...run, stats, meters, parentFavor }
}

/** Starting Talent caps for the first generation: a random value per stat. */
export function rollFirstCaps(rng: Rng): TalentCaps {
  const caps = makeStats(0)
  const span = BALANCE.firstCapMax - BALANCE.firstCapMin + 1
  for (const id of STAT_IDS) caps[id] = BALANCE.firstCapMin + Math.floor(rng() * span)
  return caps
}

/** First-generation income class: middle is most likely. */
export function rollIncomeClass(rng: Rng): IncomeClassId {
  const r = rng()
  if (r < 0.12) return 'poor'
  if (r < 0.35) return 'lowerMiddle'
  if (r < 0.7) return 'middle'
  if (r < 0.9) return 'upperMiddle'
  return 'affluent'
}

/** Random button on the birth screen: rolls gender and a Japanese given name. */
export function randomChild(familyName: string, rng: Rng): ChildProfile {
  const gender: Gender = rng() < 0.5 ? 'girl' : 'boy'
  return { gender, givenName: pick(NAMES[gender], rng), familyName }
}

export function randomFamilyName(rng: Rng): string {
  return pick(NAMES.family, rng)
}

/** What a child inherits at birth. The first generation starts with nothing. */
export interface Inheritance {
  generation: number
  traits: string[]
  heirlooms: string[]
  parents: string
  adopted: boolean
}

const FIRST_GENERATION: Inheritance = { generation: 1, traits: [], heirlooms: [], parents: '', adopted: false }

/** A new run at birth (age 0). */
export function newRun(
  child: ChildProfile,
  caps: TalentCaps,
  incomeClass: IncomeClassId = 'middle',
  inherit: Inheritance = FIRST_GENERATION,
): Run {
  const exposure = Object.fromEntries(PASSION_IDS.map((p) => [p, 0])) as Record<PassionId, number>
  return {
    child,
    stats: makeStats(0),
    caps,
    meters: { energy: maxEnergy(), stress: 0, mood: 0, money: 0, popularity: 50 },
    age: 0,
    stage: 'early',
    year: 0,
    month: 0,
    half: 0,
    incomeClass,
    parentFavor: 50,
    parentPaid: [],
    asked: [],
    club: null,
    clubSwitched: null,
    highSchoolTier: null,
    exposure,
    passion: null,
    sparkPassion: null,
    traits: [...inherit.traits],
    scars: [],
    burnouts: 0,
    lostTurn: false,
    counselorStreak: 0,
    calmStreak: 0,
    exams: [],
    achievements: [],
    pending: [],
    turns: [],
    log: [birthLine(child, inherit)],
    result: null,
    generation: inherit.generation,
    parents: inherit.parents,
    adopted: inherit.adopted,
    heirlooms: [...inherit.heirlooms],
    awards: [],
    peakStress: 0,
    romance: {},
    romanceSeen: [],
  }
}

function birthLine(child: ChildProfile, inherit: Inheritance): string {
  const name = `${child.givenName} ${child.familyName}`
  if (!inherit.parents) return `${name} is born.`
  return inherit.adopted ? `${inherit.parents} adopt ${name}.` : `${name} is born to ${inherit.parents}.`
}

/** True if the same early activity was picked in each of the last `SPARK_STREAK` years. */
function onStreak(run: Run, activityId: string): boolean {
  const early = run.turns.filter((t) => t.stage === 'early')
  if (early.length < SPARK_STREAK) return false
  return early.slice(-SPARK_STREAK).every((t) => Object.values(t.weeks[0]).includes(activityId))
}

/**
 * Play one early-childhood year with the chosen activities (2 per year).
 * Each gives its stat boost and 1 exposure to its Passion, then a random
 * baby event may fire. Advances the age by one.
 */
export function playEarlyYear(run: Run, activityIds: string[], rng: Rng): Run {
  if (run.stage !== 'early' || run.age >= EARLY_YEARS) throw new Error('Not in early childhood')
  if (activityIds.length !== EARLY_PICKS_PER_YEAR) throw new Error(`Pick ${EARLY_PICKS_PER_YEAR} activities`)

  let next: Run = {
    ...run,
    exposure: { ...run.exposure },
    turns: [
      ...run.turns,
      {
        stage: 'early',
        year: run.age,
        month: 0,
        half: 0,
        weeks: [{ afterSchool: activityIds[0], evening: activityIds[1], weekend: null }],
      },
    ],
    log: [...run.log],
  }

  for (const id of activityIds) {
    const activity = EARLY_ACTIVITIES.find((a) => a.id === id)
    if (!activity) throw new Error(`Unknown activity ${id}`)
    next = applyEffects(next, activity.effects)
    next.exposure[activity.passion] += 1
    if (!next.sparkPassion && onStreak(next, id) && rng() < SPARK_CHANCE) {
      next.sparkPassion = activity.passion
      next.log.push(`Early spark! ${next.child.givenName} has a second love: ${PASSION_LABELS[activity.passion]}.`)
    }
  }

  // Half the time a random event fires between turns.
  const pool = RANDOM_EVENTS.filter((e) => e.stage === 'early')
  if (pool.length > 0 && rng() < 0.5) {
    const event = pick(pool, rng)
    next = applyEffects(next, event.effects)
    next.log.push(`Age ${run.age}: ${event.text}`)
  }

  next.age = run.age + 1
  return next
}

/** The three Passions with the most exposure, offered at age 6. Ties go to list order. */
export function topPassions(run: Run, count = 3): PassionId[] {
  return [...PASSION_IDS].sort((a, b) => run.exposure[b] - run.exposure[a]).slice(0, count)
}

/** Lock in the Passion at age 6 and move on to elementary school (1st term of 1st grade). */
export function choosePassion(run: Run, passion: PassionId): Run {
  if (run.age < EARLY_YEARS) throw new Error('Passion is picked at age 6')
  const sparkPassion = run.sparkPassion === passion ? null : run.sparkPassion
  return {
    ...run,
    passion,
    sparkPassion,
    stage: 'elementary',
    year: 1,
    month: 1,
    half: 0,
    log: [...run.log, `${run.child.givenName} loves ${PASSION_LABELS[passion]}. Elementary school begins.`],
  }
}
