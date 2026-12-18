// Heirlooms: family items with small permanent buffs (see "Heirlooms" in the design doc).
// The buffs themselves are applied in rules.ts (stat gains, Stress), exams.ts (exam points)
// and school.ts (allowance).
import { HEIRLOOMS, HEIRLOOM_FIND_CHANCE, HEIRLOOM_RARITY_WEIGHTS, heirloom } from './data'
import { pick, type Rng } from './rules'
import { statLabel } from './stats'
import type { Heirloom, HeirloomRarity, Run } from './types'

export const RARITY_LABELS: Record<HeirloomRarity, string> = {
  common: 'Common',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
  special: 'Special',
}

/** One line on what an heirloom does, e.g. "+8% Japanese gains". */
export function heirloomEffect(h: Heirloom): string {
  const parts: string[] = []
  if (h.bonus && h.stats) {
    const stats = h.stats.length === 5 ? 'all academic' : h.stats.map(statLabel).join(' and ')
    parts.push(`+${Math.round(h.bonus * 100)}% ${stats} gains`)
  }
  if (h.exam) parts.push(`+${h.exam} on every exam score`)
  if (h.stressCut) parts.push(`−${Math.round(h.stressCut * 100)}% Stress`)
  if (h.allowance) parts.push(`+${Math.round(h.allowance * 100)}% allowance`)
  return parts.join(', ')
}

/** Rare and legendary heirlooms can be stored when they are not passed down. */
export function canStore(id: string): boolean {
  const r = heirloom(id).rarity
  return r === 'rare' || r === 'legendary'
}

export function isSpecial(id: string): boolean {
  return heirloom(id).rarity === 'special'
}

/** Roll a new heirloom, rarer ones less often. Skips ids the child already has. */
export function rollHeirloom(owned: string[], rng: Rng): string | null {
  const pool = HEIRLOOMS.filter((h) => !owned.includes(h.id))
  if (pool.length === 0) return null
  const total = pool.reduce((sum, h) => sum + HEIRLOOM_RARITY_WEIGHTS[h.rarity], 0)
  let r = rng() * total
  for (const h of pool) {
    r -= HEIRLOOM_RARITY_WEIGHTS[h.rarity]
    if (r < 0) return h.id
  }
  return pool[pool.length - 1].id
}

const FIND_STORIES = [
  "While cleaning the family storehouse, {name} finds something old wrapped in cloth",
  "A great-aunt visiting for Obon hands {name} a keepsake",
  "{name} finds a forgotten box at the back of the closet",
]

/** Very rare event during school turns: the child finds a new heirloom and equips it. */
export function findHeirloom(run: Run, rng: Rng): Run {
  if (rng() >= HEIRLOOM_FIND_CHANCE) return run
  const id = rollHeirloom(run.heirlooms, rng)
  if (!id) return run
  const h = heirloom(id)
  const story = pick(FIND_STORIES, rng).replace('{name}', run.child.givenName)
  return {
    ...run,
    heirlooms: [...run.heirlooms, id],
    log: [...run.log, `${story}: ${h.name} (${RARITY_LABELS[h.rarity]}, ${heirloomEffect(h)}).`],
  }
}

/**
 * Heirloom picks for a generation (design doc table): free picks plus picks
 * bought with Family reputation, 5 at most. Generation 1 gets none.
 */
export function heirloomPicks(generation: number): { free: number; bought: number } {
  if (generation <= 1) return { free: 0, bought: 0 }
  const free = Math.min(4, Math.floor(generation / 2))
  const bought = generation >= 3 && (generation % 2 === 1 || generation >= 9) ? 1 : 0
  return { free, bought }
}
