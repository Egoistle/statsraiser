// Typed access to the JSON data files in src/data.
// Balance numbers live in those files so they are easy to tune.
import activitiesJson from '../data/activities.json'
import calendarJson from '../data/calendarEvents.json'
import earlyJson from '../data/earlyActivities.json'
import namesJson from '../data/names.json'
import randomJson from '../data/randomEvents.json'
import type { Activity, CalendarEvent, EarlyActivity, Gender, RandomEvent } from './types'

export const ACTIVITIES = activitiesJson as Activity[]
export const EARLY_ACTIVITIES = earlyJson as EarlyActivity[]
export const CALENDAR_EVENTS = calendarJson as CalendarEvent[]
export const RANDOM_EVENTS = randomJson as RandomEvent[]
export const NAMES = namesJson as Record<Gender | 'family', string[]>
