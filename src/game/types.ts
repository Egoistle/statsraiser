// The game's data model. Names follow the "Code and doc alignment" section
// of the design doc, so the doc and the code use the same words.

/** The 12 visible stats (see "Stats" in the design doc). */
export type StatId =
  // Academic: the five subjects of Japanese entrance exams
  | 'japanese'
  | 'math'
  | 'english'
  | 'science'
  | 'social'
  // Body and mind
  | 'stamina'
  | 'sports'
  | 'arts'
  | 'creativity'
  // Social
  | 'charm'
  | 'etiquette'
  | 'willpower'

/** Child's stats: every stat id, values 0 to 999. */
export type Stats = Record<StatId, number>

/** How high each stat can go this run. Inherited from the parents. */
export type TalentCaps = Record<StatId, number>

/** Values that are not raised directly by study. */
export interface Meters {
  /** Spent by activities, refills each turn. Max = 6 + Stamina / 200. */
  energy: number
  /** 0 to 100. Above 70 gains drop 30%; at 100 the child burns out. */
  stress: number
  /** -2 to +2. Changes exam rolls and event outcomes. */
  mood: number
  /** The family's yen. */
  money: number
  /** 0 to 100. Standing in class. */
  popularity: number
}

export type MeterId = keyof Meters

/** School stage. A run moves through these in order. */
export type Stage = 'early' | 'elementary' | 'middle' | 'high' | 'ronin'

/** The three activity slots in each school-year turn. */
export type SlotId = 'afterSchool' | 'evening' | 'weekend'

/** One turn: a year (early childhood), a term (elementary) or a month. */
export interface Turn {
  stage: Stage
  /** Year within the stage, starting at 1. In early childhood this is the age. */
  year: number
  /** 1 to 12 for monthly turns, the term (1 to 3) in elementary, 0 in early childhood. */
  month: number
  /** The activity picked for each slot, or null if left empty. */
  slots: Record<SlotId, string | null>
}

/** Something to change when an activity or event resolves. */
export type Effects = Partial<Record<StatId | MeterId, number>>

/** A school-year activity (see "Activities" in the design doc). */
export interface Activity {
  id: string
  name: string
  /** Which slots it can go in. */
  slots: SlotId[]
  /** Energy it spends. */
  energy: number
  /** Yen per month. Negative means it earns money. */
  cost: number
  effects: Effects
  /** Stress change (negative lowers Stress). */
  stress: number
  /** Stages where it is available. Missing means every school stage. */
  stages?: Stage[]
}

/** What the child loves. One per early-childhood activity. */
export type PassionId =
  | 'sports'
  | 'japanese'
  | 'math'
  | 'science'
  | 'arts'
  | 'english'
  | 'social'
  | 'friends'

/** An early-childhood activity (ages 0 to 5). */
export interface EarlyActivity {
  id: string
  name: string
  effects: Effects
  /** The Passion it builds exposure for. */
  passion: PassionId
}

/** A small random event between turns, with no choice yet. */
export interface RandomEvent {
  id: string
  stage: Stage
  text: string
  effects: Effects
}

export interface EventChoice {
  text: string
  effects: Effects
}

/** A fixed event on the school calendar. */
export interface CalendarEvent {
  id: string
  name: string
  /** 1 = January ... 12 = December. */
  month: number
  stages: Stage[]
  kind: 'exam' | 'festival' | 'trip' | 'ceremony' | 'break'
  choices: EventChoice[]
}

export type CharacterRole =
  | 'classmate'
  | 'bestFriend'
  | 'rival'
  | 'senpai'
  | 'kohai'
  | 'romance'
  | 'parent'
  | 'teacher'

/** A named character (see "Social systems" in the design doc). */
export interface Character {
  id: string
  name: string
  role: CharacterRole
  /** 0 to 100. */
  affinity: number
  /** Romance candidates only, 0 to 100. Also the % chance of a yes. */
  romance?: number
  /** Perk unlocked at Affinity 60, if any. */
  perk?: string
  /** Romance candidates only: event ids unlocked at Romance 20, 40, 60, 80, 90. */
  storyline?: string[]
}

export type Gender = 'girl' | 'boy'

/** Who the child is. Chosen on the birth screen. */
export interface ChildProfile {
  gender: Gender
  givenName: string
  /** Carries down the family line. */
  familyName: string
}

/** University result tier at the end of a run. */
export type ResultTier = 'S' | 'A' | 'B' | 'C' | 'D'

/** One generation: one child from birth to their university result. */
export interface Run {
  child: ChildProfile
  stats: Stats
  caps: TalentCaps
  meters: Meters
  /** Age in years. */
  age: number
  stage: Stage
  /** Exposure points per Passion, built in early childhood. */
  exposure: Record<PassionId, number>
  /** The Passion picked at age 6. */
  passion: PassionId | null
  /** A second Passion at half strength, from an early spark. */
  sparkPassion: PassionId | null
  traits: string[]
  turns: Turn[]
  /** Short text log of what happened, newest last. */
  log: string[]
  result: ResultTier | null
}

/** The whole family line: the thing that grows across runs. */
export interface Family {
  familyName: string
  generations: Run[]
  reputation: number
  legacyPoints: number
  heirlooms: string[]
}
