// Romance (see "Social systems" in the design doc). A fixed cast of romance
// candidates appears in every run from high school. Dates raise Romance; each
// candidate has a five-step storyline unlocked at Romance 20, 40, 60, 80 and 90;
// the candidate with the highest Romance gets small extra date moments. At the
// marriage step, Romance is the % chance a candidate says yes.
import romanceJson from '../data/romance.json'
import { BALANCE } from './data'
import { clamp, pick, round1, scarStrength, type Rng } from './rules'
import { STAT_IDS, STAT_MAX, makeStats } from './stats'
import type { CastMember, EventChoice, Partner, Pending, RomanceMoment, Run } from './types'

export const CAST = romanceJson.cast as CastMember[]
export const MOMENTS = romanceJson.moments as RomanceMoment[]

const R = BALANCE.romance

export function castMember(id: string): CastMember {
  const c = CAST.find((x) => x.id === id)
  if (!c) throw new Error(`Unknown romance candidate ${id}`)
  return c
}

export function castName(c: CastMember): string {
  return `${c.givenName} ${c.familyName}`
}

/** Romance with one candidate (0 if never met). */
export function romanceWith(run: Run, id: string): number {
  return run.romance?.[id] ?? 0
}

/** Dating starts in high school (and goes on through a ronin year). */
export function romanceStage(run: Run): boolean {
  return run.stage === 'high' || run.stage === 'ronin'
}

/** The cast is met at the end of the first high school turn; dates open after that. */
export function canDate(run: Run): boolean {
  return romanceStage(run) && (run.romanceSeen ?? []).includes('intro')
}

/** Raise Romance with a candidate. The Withdrawn scar slows it like Charm. */
export function addRomance(run: Run, id: string, amount: number): Run {
  const withdrawn = amount > 0 ? 1 - 0.3 * scarStrength(run, 'withdrawn') : 1
  const value = round1(clamp(romanceWith(run, id) + amount * withdrawn, 0, 100))
  return { ...run, romance: { ...run.romance, [id]: value } }
}

/** Romance from one date: a base gain, up to +50% with high Charm. Summer doubling is applied by the caller. */
export function dateGain(run: Run): number {
  return R.dateGain * (1 + R.charmBonus * (run.stats.charm / STAT_MAX))
}

/** The candidate with the highest Romance, if any is above zero. Ties go to cast order. */
export function topCandidate(run: Run): CastMember | null {
  let best: CastMember | null = null
  for (const c of CAST) if (romanceWith(run, c.id) > 0 && (!best || romanceWith(run, c.id) > romanceWith(run, best.id))) best = c
  return best
}

/** The intro step, shown once when high school starts. */
function introStep(run: Run): Pending {
  const lines = CAST.map((c) => c.intro).join('\n\n')
  return {
    kind: 'event',
    title: 'New faces at high school',
    text: `${lines}\n\nFrom now on, ${run.child.givenName} can go on dates in the After school and Weekend slots.`,
    choices: [{ text: 'Looking forward to it', effects: {} }],
  }
}

/** Valentine's Day: once the cast is met, chocolate can go to one romance candidate instead of friends. */
export function valentineChoices(run: Run, base: EventChoice[]): EventChoice[] {
  if (!canDate(run)) return base
  const gifts: EventChoice[] = CAST.map((c) => ({
    text: `Give homemade chocolate to ${c.givenName}`,
    effects: { money: -1500, stress: -3 },
    romance: R.valentineGain,
    castId: c.id,
    whiteDay: true,
  }))
  return [base[0], ...gifts, ...base.slice(1)]
}

/** Marks who got Valentine's chocolate this school year. */
export function whiteDayKey(run: Run): string {
  return `whiteday-${run.stage}-${run.year}`
}

/** The White Day answer in March, from whoever got chocolate in February. */
function whiteDayStep(run: Run): Pending | null {
  if (run.month !== 3) return null
  const key = (run.romanceSeen ?? []).find((s) => s.startsWith(`${whiteDayKey(run)}:`))
  if (!key) return null
  const c = castMember(key.split(':')[1])
  return {
    kind: 'event',
    title: `White Day with ${c.givenName}`,
    text: `${c.givenName} remembers the Valentine's chocolate and gives ${run.child.givenName} a small gift in return, wrapped with great care.`,
    choices: [{ text: 'Thank them', effects: { mood: 1 }, romance: R.momentGain }],
    castId: c.id,
  }
}

/** How many storyline steps of a candidate have been seen. */
export function storyProgress(run: Run, c: CastMember): number {
  const seen = run.romanceSeen ?? []
  return c.story.filter((s) => seen.includes(`${c.id}-${s.at}`)).length
}

/** The next unseen storyline step a candidate has reached, if any. */
export function nextStoryStep(run: Run, c: CastMember) {
  const seen = run.romanceSeen ?? []
  return c.story.find((s) => romanceWith(run, c.id) >= s.at && !seen.includes(`${c.id}-${s.at}`)) ?? null
}

function fill(text: string, run: Run, c: CastMember): string {
  return text.replaceAll('{name}', run.child.givenName).replaceAll('{partner}', c.givenName)
}

/**
 * Romance steps after a turn: the cast intro on the first high school turn,
 * then at most one storyline step, then maybe a date moment with the top candidate.
 */
export function queueRomance(run: Run, rng: Rng): Run {
  if (!romanceStage(run)) return run
  const seen = run.romanceSeen ?? []
  if (!seen.includes('intro')) {
    return { ...run, romanceSeen: [...seen, 'intro'], pending: [...run.pending, introStep(run)] }
  }
  const pending: Pending[] = []
  const whiteDay = whiteDayStep(run)
  if (whiteDay) pending.push(whiteDay)
  let newSeen = seen
  for (const c of CAST) {
    const step = nextStoryStep(run, c)
    if (!step) continue
    newSeen = [...newSeen, `${c.id}-${step.at}`]
    pending.push({ kind: 'event', title: step.title, text: step.text, choices: step.choices, castId: c.id })
    break
  }
  const top = topCandidate(run)
  if (top && romanceWith(run, top.id) >= R.momentMin && pending.length === 0 && rng() < R.momentChance) {
    const months = run.half === 1 ? [] : [run.month]
    const options = MOMENTS.filter((m) => (m.month ? months.includes(m.month) : true))
    const dated = options.filter((m) => m.month)
    const m = dated.length > 0 ? dated[0] : pick(options.filter((o) => !o.month), rng)
    const choice: EventChoice = { text: 'A happy memory', effects: { stress: -5 }, romance: R.momentGain }
    pending.push({ kind: 'event', title: `${m.title} with ${top.givenName}`, text: fill(m.text, run, top), choices: [choice], castId: top.id })
  }
  return { ...run, romanceSeen: newSeen, pending: [...run.pending, ...pending] }
}

/** A romance candidate as a marriage partner: their standout caps, and average caps elsewhere. */
export function castPartner(run: Run, c: CastMember): Partner {
  const caps = makeStats(0)
  for (const id of STAT_IDS) caps[id] = c.strengths[id] ?? 65
  return {
    name: castName(c),
    gender: c.gender,
    caps,
    lookingFor: null,
    trait: c.trait,
    arranged: false,
    castId: c.id,
    romance: Math.round(romanceWith(run, c.id)),
  }
}

/** Every candidate the child has Romance with, highest first. */
export function romancePartners(run: Run): Partner[] {
  return CAST.filter((c) => romanceWith(run, c.id) >= 1)
    .sort((a, b) => romanceWith(run, b.id) - romanceWith(run, a.id))
    .map((c) => castPartner(run, c))
}
