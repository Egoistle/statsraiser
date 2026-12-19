// Turn stat and meter changes into short text such as "Math +1.2, Stress -10".
import { CAST } from './romance'
import { statLabel, STAT_IDS } from './stats'
import type { Effects, Run, StatId } from './types'

const METER_LABELS: Record<string, string> = {
  energy: 'Energy',
  stress: 'Stress',
  mood: 'Mood',
  money: 'Money',
  popularity: 'Popularity',
  favor: 'Parent favor',
}

function label(key: string): string {
  return (STAT_IDS as string[]).includes(key) ? statLabel(key as StatId) : METER_LABELS[key] ?? key
}

function fmt(key: string, n: number): string {
  const rounded = Math.abs(n) >= 10 || key === 'money' ? Math.round(n) : Math.round(n * 10) / 10
  const sign = rounded > 0 ? '+' : '−'
  const value = key === 'money' ? `¥${Math.abs(rounded).toLocaleString()}` : `${Math.abs(rounded)}`
  return `${label(key)} ${sign}${value}`
}

/** Base effects of an activity or event choice, before multipliers. */
export function describeEffects(effects: Effects): string[] {
  return Object.entries(effects)
    .filter(([, v]) => v)
    .map(([k, v]) => fmt(k, v!))
}

/** What actually changed between two moments of a run. Stats first, then meters. */
export function describeChanges(before: Run, after: Run): string[] {
  const out: string[] = []
  for (const id of STAT_IDS) {
    const d = after.stats[id] - before.stats[id]
    if (Math.abs(d) >= 0.05) out.push(fmt(id, d))
  }
  for (const key of ['energy', 'stress', 'mood', 'popularity', 'money'] as const) {
    const d = after.meters[key] - before.meters[key]
    if (Math.abs(d) >= 0.5) out.push(fmt(key, d))
  }
  const favor = after.parentFavor - before.parentFavor
  if (Math.abs(favor) >= 0.5) out.push(fmt('favor', favor))
  for (const c of CAST) {
    const d = (after.romance?.[c.id] ?? 0) - (before.romance?.[c.id] ?? 0)
    if (Math.abs(d) >= 0.5) out.push(`Romance with ${c.givenName} ${d > 0 ? '+' : '−'}${Math.round(Math.abs(d))}`)
  }
  return out
}
