// The marriage picker (see "Social systems" in the design doc).
// The picker shows every romance candidate the child has Romance with, plus a
// few random NPCs. One proposal: a no means the parents arrange a marriage
// (omiai), so the family line always continues.
import { NAMES, TRAITS, UNIVERSITY_TIERS } from './data'
import { clamp, pick, type Rng } from './rules'
import { CAST, romancePartners } from './romance'
import { STAT_IDS, STAT_MAX, makeStats } from './stats'
import type { Ending, Gender, LookingFor, Partner, Run, StatId } from './types'

export const CANDIDATE_COUNT = 4

export const LOOKING_FOR: Record<LookingFor, { name: string; weighs: string }> = {
  goldDigger: { name: 'Gold digger', weighs: 'career income' },
  vain: { name: 'Vain', weighs: 'Charm' },
  intellectual: { name: 'Intellectual', weighs: 'university tier' },
  homebody: { name: 'Homebody', weighs: 'Etiquette and parent favor' },
  romantic: { name: 'Romantic', weighs: 'Creativity and Arts' },
}

const LOOKING_IDS = Object.keys(LOOKING_FOR) as LookingFor[]
const TIER_SHARE = { S: 1, A: 0.8, B: 0.6, C: 0.4, D: 0.2 }

function randomName(gender: Gender, rng: Rng): string {
  return `${pick(NAMES[gender], rng)} ${pick(NAMES.family, rng)}`
}

/** A random NPC: Talent caps between 50 and 90, with three standout stats. */
export function randomPartner(rng: Rng): Partner {
  const gender: Gender = rng() < 0.5 ? 'girl' : 'boy'
  const caps = makeStats(0)
  for (const id of STAT_IDS) caps[id] = Math.round(50 + rng() * 40)
  for (let i = 0; i < 3; i++) {
    const id = pick(STAT_IDS, rng)
    caps[id] = Math.min(STAT_MAX, caps[id] + Math.round(10 + rng() * 15))
  }
  const goodTraits = TRAITS.filter((t) => t.kind === 'good')
  return {
    name: randomName(gender, rng),
    gender,
    caps,
    lookingFor: pick(LOOKING_IDS, rng),
    trait: rng() < 0.5 ? pick(goodTraits, rng).id : null,
    arranged: false,
  }
}

/** The arranged partner: plain, even Talent caps and no trait. */
export function arrangedPartner(rng: Rng, familyName = ''): Partner {
  const gender: Gender = rng() < 0.5 ? 'girl' : 'boy'
  let name = randomName(gender, rng)
  for (let i = 0; i < 10 && name.endsWith(` ${familyName}`); i++) name = randomName(gender, rng)
  const caps = makeStats(0)
  for (const id of STAT_IDS) caps[id] = Math.round(55 + rng() * 20)
  return { name, gender, caps, lookingFor: null, trait: null, arranged: true }
}

/**
 * Romance candidates first (highest Romance first), then random NPCs with
 * different names, none sharing the child's family name or a cast name.
 */
export function makeCandidates(run: Run, rng: Rng): Partner[] {
  const romance = romancePartners(run)
  const castNames = CAST.map((c) => c.givenName)
  const out: Partner[] = []
  for (let tries = 0; out.length < CANDIDATE_COUNT && tries < 50; tries++) {
    const p = randomPartner(rng)
    const clash =
      p.name.endsWith(` ${run.child.familyName}`) || out.some((o) => o.name === p.name) || castNames.includes(p.name.split(' ')[0])
    if (!clash || tries >= 40) out.push(p)
  }
  return [...romance, ...out]
}

/** A partner's three best Talent caps, to show on their card. */
export function strengths(p: Partner): StatId[] {
  return [...STAT_IDS].sort((a, b) => p.caps[b] - p.caps[a]).slice(0, 3)
}

function average(caps: Record<StatId, number>): number {
  return STAT_IDS.reduce((sum, id) => sum + caps[id], 0) / STAT_IDS.length
}

/** How much the child offers on what this NPC looks for, 0 to 1. */
function lookingForShare(run: Run, e: Ending, lf: LookingFor): number {
  const s = run.stats
  switch (lf) {
    case 'goldDigger':
      return clamp(e.income / UNIVERSITY_TIERS.S.income, 0, 1)
    case 'vain':
      return s.charm / STAT_MAX
    case 'intellectual':
      return e.tier ? TIER_SHARE[e.tier] : 0
    case 'homebody':
      return (s.etiquette / STAT_MAX + run.parentFavor / 100) / 2
    case 'romantic':
      return (s.creativity + s.arts) / (2 * STAT_MAX)
  }
}

/**
 * Chance of a yes (design doc). Romance candidates: their Romance. Random NPCs:
 * half Charm, half career, with the Looking for stat counted double, and
 * partners with better Talent caps are pickier.
 */
export function proposalChance(run: Run, p: Partner): number {
  const e = run.ending
  if (!e) return 0
  // Romance candidates: Romance is the % chance of a yes.
  if (p.castId) return clamp((p.romance ?? 0) / 100, 0, 1)
  const charm = run.stats.charm / STAT_MAX
  const career = (clamp(e.income / UNIVERSITY_TIERS.S.income, 0, 1) + (e.tier ? TIER_SHARE[e.tier] : 0)) / 2
  const lf = p.lookingFor ? lookingForShare(run, e, p.lookingFor) : 0.5
  const base = (charm + career + 2 * lf) / 4
  const picky = (average(p.caps) - 75) / 100
  return Math.round(clamp(base - picky, 0.05, 0.95) * 100) / 100
}

/** The one proposal. A yes marries that candidate; a no means an arranged marriage. */
export function propose(run: Run, index: number, rng: Rng): Run {
  const e = run.ending
  if (!e || e.step !== 'marriage' || e.proposal) throw new Error('No proposal to make')
  const candidate = e.candidates[index]
  if (!candidate) throw new Error('No such candidate')
  const accepted = rng() < proposalChance(run, candidate)
  const partner = accepted ? candidate : arrangedPartner(rng, run.child.familyName)
  const name = run.child.givenName
  const line = accepted
    ? `${name} proposes to ${candidate.name}, who says yes!`
    : `${name} proposes to ${candidate.name}, who says no. ${name}'s parents arrange an omiai with ${partner.name}, and the two marry.`
  return { ...run, ending: { ...e, proposal: { index, accepted }, partner }, log: [...run.log, line] }
}

/** Same-sex couples adopt the next child. */
export function adopts(run: Run, partner: Partner): boolean {
  return run.child.gender === partner.gender
}
