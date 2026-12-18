// Typed access to the JSON data files in src/data.
// Balance numbers live in those files so they are easy to tune.
import activitiesJson from '../data/activities.json'
import balanceJson from '../data/balance.json'
import calendarJson from '../data/calendarEvents.json'
import careersJson from '../data/careers.json'
import clubsJson from '../data/clubs.json'
import earlyJson from '../data/earlyActivities.json'
import heirloomsJson from '../data/heirlooms.json'
import incomeJson from '../data/incomeClasses.json'
import namesJson from '../data/names.json'
import randomJson from '../data/randomEvents.json'
import traitsJson from '../data/traits.json'
import universitiesJson from '../data/universities.json'
import type {
  Activity,
  CalendarEvent,
  Career,
  Club,
  EarlyActivity,
  Gender,
  Heirloom,
  HeirloomRarity,
  IncomeClass,
  IncomeClassId,
  Major,
  RandomEvent,
  ResultTier,
  Trait,
  University,
  UniversityTier,
  VocationalCareer,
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

export const UNIVERSITY_TIERS = universitiesJson.tiers as Record<ResultTier, UniversityTier>
export const UNIVERSITIES = universitiesJson.universities as University[]
export const MAJORS = universitiesJson.majors as Major[]
export const AWARD_POINTS = universitiesJson.awardPoints
export const CAREERS = careersJson.careers as Career[]
export const VOCATIONAL_CAREERS = careersJson.vocational as VocationalCareer[]
export const VOCATIONAL_INCOME = careersJson.vocationalIncome
export const INCOME_THRESHOLDS = careersJson.incomeClasses as { id: IncomeClassId; min: number }[]
export const HEIRLOOMS = heirloomsJson.heirlooms as Heirloom[]
export const HEIRLOOM_RARITY_WEIGHTS = heirloomsJson.rarityWeights as Record<HeirloomRarity, number>
export const HEIRLOOM_FIND_CHANCE = heirloomsJson.findChance
export const HEIRLOOM_REPUTATION_COST = heirloomsJson.reputationCost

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

export function university(id: string): University {
  const u = UNIVERSITIES.find((x) => x.id === id)
  if (!u) throw new Error(`Unknown university ${id}`)
  return u
}

export function major(id: string): Major {
  const m = MAJORS.find((x) => x.id === id)
  if (!m) throw new Error(`Unknown major ${id}`)
  return m
}

export function heirloom(id: string): Heirloom {
  const h = HEIRLOOMS.find((x) => x.id === id)
  if (!h) throw new Error(`Unknown heirloom ${id}`)
  return h
}
