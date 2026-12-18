import type { PassionId, StatId, Stats } from './types'

export const STAT_GROUPS: { name: string; stats: { id: StatId; label: string }[] }[] = [
  {
    name: 'Academic',
    stats: [
      { id: 'japanese', label: 'Japanese' },
      { id: 'math', label: 'Math' },
      { id: 'english', label: 'English' },
      { id: 'science', label: 'Science' },
      { id: 'social', label: 'Social studies' },
    ],
  },
  {
    name: 'Body and mind',
    stats: [
      { id: 'stamina', label: 'Stamina' },
      { id: 'sports', label: 'Sports' },
      { id: 'arts', label: 'Arts' },
      { id: 'creativity', label: 'Creativity' },
    ],
  },
  {
    name: 'Social',
    stats: [
      { id: 'charm', label: 'Charm' },
      { id: 'etiquette', label: 'Etiquette' },
      { id: 'willpower', label: 'Willpower' },
    ],
  },
]

export const STAT_IDS: StatId[] = STAT_GROUPS.flatMap((g) => g.stats.map((s) => s.id))

/** Top of the stat scale. 100 in the test build, about 50,000 in the full game. */
export const STAT_MAX = 100

export const PASSION_LABELS: Record<PassionId, string> = {
  sports: 'Sports',
  japanese: 'Japanese',
  math: 'Math',
  science: 'Science',
  arts: 'Arts',
  english: 'English',
  social: 'Social studies',
  friends: 'Friends',
}

export const PASSION_IDS = Object.keys(PASSION_LABELS) as PassionId[]

/** The stats each Passion boosts by +25%. */
export const PASSION_STATS: Record<PassionId, StatId[]> = {
  sports: ['sports', 'stamina'],
  japanese: ['japanese'],
  math: ['math'],
  science: ['science'],
  arts: ['arts', 'creativity'],
  english: ['english'],
  social: ['social'],
  friends: ['charm'],
}

/** A Stats object with every stat set to the same value. */
export function makeStats(value: number): Stats {
  return Object.fromEntries(STAT_IDS.map((id) => [id, value])) as Stats
}

/** The five exam subjects, by stage. English starts in middle school. */
export const SUBJECTS: StatId[] = ['japanese', 'math', 'english', 'science', 'social']
export function subjectsFor(stage: string): StatId[] {
  return stage === 'elementary' ? SUBJECTS.filter((s) => s !== 'english') : SUBJECTS
}

export function statLabel(id: StatId): string {
  for (const g of STAT_GROUPS) for (const s of g.stats) if (s.id === id) return s.label
  return id
}
