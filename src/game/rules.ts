// Game rules as plain functions. They never change their inputs: each one
// returns a new Run, which keeps React state updates simple and testable.
import { EARLY_ACTIVITIES, NAMES, RANDOM_EVENTS } from './data'
import { PASSION_IDS, PASSION_LABELS, PASSION_STATS, STAT_IDS, STAT_MAX, makeStats } from './stats'
import type {
  ChildProfile,
  Effects,
  Gender,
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
export const PASSION_BONUS = 0.25
export const SPARK_CHANCE = 0.2
export const SPARK_STREAK = 3
export const HIGH_STRESS = 70
export const HIGH_STRESS_PENALTY = 0.3

const METER_IDS: MeterId[] = ['energy', 'stress', 'mood', 'money', 'popularity']
const METER_LIMITS: Record<MeterId, [number, number]> = {
  energy: [0, Infinity],
  stress: [0, 100],
  mood: [-2, 2],
  money: [-Infinity, Infinity],
  popularity: [0, 100],
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

function pick<T>(list: T[], rng: Rng): T {
  return list[Math.floor(rng() * list.length)]
}

/** Max Energy = 6 + Stamina / 200 (design doc, Meters). */
export function maxEnergy(stamina: number): number {
  return 6 + Math.floor(stamina / 200)
}

/**
 * Growth rule: a gain shrinks as the stat nears its cap, so the last points
 * are the hardest. Losses are applied in full. Returns the new stat value.
 */
export function applyGain(value: number, gain: number, cap: number): number {
  if (gain <= 0) return clamp(value + gain, 0, STAT_MAX)
  if (value >= cap) return value
  const room = 1 - value / cap
  const scaled = Math.max(1, Math.round(gain * room))
  return clamp(value + scaled, 0, Math.min(cap, STAT_MAX))
}

/** How much a Passion multiplies gains for one stat. */
export function passionMultiplier(run: Run, stat: StatId): number {
  let m = 1
  if (run.passion && PASSION_STATS[run.passion].includes(stat)) m += PASSION_BONUS
  if (run.sparkPassion && PASSION_STATS[run.sparkPassion].includes(stat)) m += PASSION_BONUS / 2
  if (run.meters.stress > HIGH_STRESS) m *= 1 - HIGH_STRESS_PENALTY
  return m
}

/** Apply stat and meter changes to a run. */
export function applyEffects(run: Run, effects: Effects): Run {
  const stats = { ...run.stats }
  const meters: Meters = { ...run.meters }
  for (const [key, amount] of Object.entries(effects)) {
    if (amount === undefined) continue
    if ((STAT_IDS as string[]).includes(key)) {
      const id = key as StatId
      const gain = amount > 0 ? amount * passionMultiplier(run, id) : amount
      stats[id] = applyGain(stats[id], gain, run.caps[id])
    } else if ((METER_IDS as string[]).includes(key)) {
      const id = key as MeterId
      const [min, max] = METER_LIMITS[id]
      meters[id] = clamp(meters[id] + amount, min, max)
    }
  }
  return { ...run, stats, meters }
}

/** Starting Talent caps for the first generation: a random 300 to 600 per stat. */
export function rollFirstCaps(rng: Rng): TalentCaps {
  const caps = makeStats(0)
  for (const id of STAT_IDS) caps[id] = 300 + Math.floor(rng() * 301)
  return caps
}

/** Random button on the birth screen: rolls gender and a Japanese given name. */
export function randomChild(familyName: string, rng: Rng): ChildProfile {
  const gender: Gender = rng() < 0.5 ? 'girl' : 'boy'
  return { gender, givenName: pick(NAMES[gender], rng), familyName }
}

export function randomFamilyName(rng: Rng): string {
  return pick(NAMES.family, rng)
}

/** A new run at birth (age 0). */
export function newRun(child: ChildProfile, caps: TalentCaps, money: number): Run {
  const exposure = Object.fromEntries(PASSION_IDS.map((p) => [p, 0])) as Record<PassionId, number>
  return {
    child,
    stats: makeStats(0),
    caps,
    meters: { energy: maxEnergy(0), stress: 0, mood: 0, money, popularity: 50 },
    age: 0,
    stage: 'early',
    exposure,
    passion: null,
    sparkPassion: null,
    traits: [],
    turns: [],
    log: [`${child.givenName} ${child.familyName} is born.`],
    result: null,
  }
}

/** True if the same early activity was picked in each of the last `SPARK_STREAK` years. */
function onStreak(run: Run, activityId: string): boolean {
  const early = run.turns.filter((t) => t.stage === 'early')
  if (early.length < SPARK_STREAK) return false
  return early.slice(-SPARK_STREAK).every((t) => Object.values(t.slots).includes(activityId))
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
        slots: { afterSchool: activityIds[0], evening: activityIds[1], weekend: null },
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
  next.meters = { ...next.meters, energy: maxEnergy(next.stats.stamina) }
  return next
}

/** The three Passions with the most exposure, offered at age 6. Ties go to list order. */
export function topPassions(run: Run, count = 3): PassionId[] {
  return [...PASSION_IDS].sort((a, b) => run.exposure[b] - run.exposure[a]).slice(0, count)
}

/** Lock in the Passion at age 6 and move on to elementary school. */
export function choosePassion(run: Run, passion: PassionId): Run {
  if (run.age < EARLY_YEARS) throw new Error('Passion is picked at age 6')
  const sparkPassion = run.sparkPassion === passion ? null : run.sparkPassion
  return {
    ...run,
    passion,
    sparkPassion,
    stage: 'elementary',
    log: [...run.log, `${run.child.givenName} loves ${PASSION_LABELS[passion]}. Elementary school begins.`],
  }
}
