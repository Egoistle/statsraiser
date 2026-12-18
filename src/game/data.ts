// Typed access to the JSON data files in src/data.
// Balance numbers live in those files so they are easy to tune.
import activitiesJson from '../data/activities.json'
import balanceJson from '../data/balance.json'
import calendarJson from '../data/calendarEvents.json'
import clubsJson from '../data/clubs.json'
import earlyJson from '../data/earlyActivities.json'
import incomeJson from '../data/incomeClasses.json'
import namesJson from '../data/names.json'
import randomJson from '../data/randomEvents.json'
import traitsJson from '../data/traits.json'
import type {
  Activity,
  CalendarEvent,
  Club,
  EarlyActivity,
  Gender,
  IncomeClass,
  IncomeClassId,
  RandomEvent,
  Trait,
} from './types'

export const ACTIVITIES = activitiesJson as Activity[]
export const EARLY_ACTIVITIES = earlyJson as EarlyActivity[]
export const CALENDAR_EVENTS = calendarJson as CalendarEvent[]
export const RANDOM_EVENTS = randomJson as RandomEvent[]
export const NAMES = namesJson as Record<Gender | 'family', string[]>
export const CLUBS = clubsJson as Club[]
export const INCOME_CLASSES = incomeJson as IncomeClass[]
export const TRAITS = traitsJson as Trait[]
export const BALANCE = balanceJson

export function activity(id: string): Activity {
  const a = ACTIVITIES.find((x) => x.id === id)
  if (!a) throw new Error(`Unknown activity ${id}`)
  return a
}

export function club(id: string): Club {
  const c = CLUBS.find((x) => x.id === id)
  if (!c) throw new Error(`Unknown club ${id}`)
  return c
}

export function incomeClass(id: IncomeClassId): IncomeClass {
  return INCOME_CLASSES.find((x) => x.id === id)!
}

export function trait(id: string): Trait {
  const t = TRAITS.find((x) => x.id === id)
  if (!t) throw new Error(`Unknown trait ${id}`)
  return t
}
