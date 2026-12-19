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

/** Child's stats: every stat id. 0 to 100 in the test build (decimals are kept, the UI rounds down). */
export type Stats = Record<StatId, number>

/** How high each stat can go this run. Inherited from the parents. */
export type TalentCaps = Record<StatId, number>

/** Values that are not raised directly by study. */
export interface Meters {
  /** Action points. Max 20, +4 a week on its own, spent by activities. */
  energy: number
  /** 0 to 100. Above 70 gains drop 30%; at 100 the child burns out. */
  stress: number
  /** -2 to +2. Changes exam rolls and event outcomes. */
  mood: number
  /** The child's own yen, from allowance and part-time work. */
  money: number
  /** 0 to 100. Standing in class. */
  popularity: number
}

export type MeterId = keyof Meters

/** School stage. A run moves through these in order. */
export type Stage = 'early' | 'elementary' | 'middle' | 'high' | 'ronin' | 'graduated'

/** The three activity slots in each week. In summer break After school is shown as Daytime. */
export type SlotId = 'afterSchool' | 'evening' | 'weekend'

/** One week of a plan. A value is an activity id, or "id:subject" for study activities. */
export type WeekPlan = Record<SlotId, string | null>

/** One turn: a year (early childhood), a term (elementary) or a month. */
export interface Turn {
  stage: Stage
  /** Year within the stage, starting at 1. In early childhood this is the age. */
  year: number
  /** 1 to 12 for monthly turns, the term (1 to 3) in elementary, 0 in early childhood. */
  month: number
  /** 1 or 2 for the two half-month turns of August, otherwise 0. */
  half: number
  /** The plan: 4 weeks (2 in a half-month, 1 in early childhood). */
  weeks: WeekPlan[]
}

/** Something to change when an activity or event resolves. */
export type Effects = Partial<Record<StatId | MeterId | 'favor', number>>

/** A school-year activity (see "Activities" in the design doc). */
export interface Activity {
  id: string
  name: string
  /** Which slots it can go in. */
  slots: SlotId[]
  /** Energy it spends before the Stamina discount. */
  energy: number
  /** Yen from the child's money each time. Negative means it earns money. */
  cost: number
  /** Who pays. "parents" means the player has to ask them first. */
  paidBy: 'child' | 'parents'
  effects: Effects
  /** If set, the player picks a subject and it gains this much. */
  subjectGain?: number
  /** Stress change (negative lowers Stress). */
  stress: number
  /** Stages where it is available. Missing means every school stage. */
  stages?: Stage[]
  /** Summer group for the August bonuses. */
  summer?: 'cram' | 'recharge' | 'friends'
  /** Only shown after the first burnout. */
  afterBurnout?: boolean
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

export interface EventChoice {
  text: string
  effects: Effects
  /** Romance gained with the event's romance candidate (or this choice's castId). */
  romance?: number
  /** The romance candidate this choice is about, if not the event's. */
  castId?: string
  /** Valentine's chocolate: the candidate answers on White Day. */
  whiteDay?: boolean
}

/** A small random event between turns. With choices the player picks one. */
export interface RandomEvent {
  id: string
  stage: Stage | 'school'
  text: string
  effects: Effects
  choices?: EventChoice[]
}

/** A fixed event on the school calendar. */
export interface CalendarEvent {
  id: string
  name: string
  /** 1 = January ... 12 = December. */
  month: number
  stages: Stage[]
  /** School years it happens in. Missing means every year. */
  years?: number[]
  kind: 'exam' | 'festival' | 'trip' | 'ceremony' | 'break'
  effects?: Effects
  choices: EventChoice[]
}

export type IncomeClassId = 'poor' | 'lowerMiddle' | 'middle' | 'upperMiddle' | 'affluent'

/** Family income class (see "Money and allowance" in the design doc). */
export interface IncomeClass {
  id: IncomeClassId
  name: string
  /** Monthly allowance in yen by stage. */
  allowance: { elementary: number; middle: number; high: number }
  /** Chance the parents agree to pay for juku or a club, 0 to 1. */
  agree: number
}

/** A school club (bukatsu). */
export interface Club {
  id: string
  name: string
  kind: 'sports' | 'culture'
  /** The stat a club event checks. */
  stat: StatId
  /** Gains from each week of club activity. */
  effects: Effects
  /** Tournament or contest minigame, if any. */
  minigame?: 'timing' | 'rhythm'
}

/** A trait picked at year end, or a Burnout scar. */
export interface Trait {
  id: string
  name: string
  description: string
  kind: 'good' | 'scar'
  /** Scars only: the description once eased by a recovery arc. */
  easedDescription?: string
}

export interface Scar {
  id: string
  eased: boolean
}

export type HighSchoolTier = 'elite' | 'upper' | 'mid' | 'lower' | 'vocational'

export type MinigameId = 'kanji' | 'sums' | 'words' | 'lab' | 'timeline' | 'timing' | 'rhythm'

/** A finished test. */
export interface ExamResult {
  name: string
  stage: Stage
  year: number
  scores: Partial<Record<StatId, number>>
  total: number
  /** Place in a class of 35, or 0 for entrance exams. */
  rank: number
}

/** Something waiting for the player after a turn resolves, shown one at a time. */
export type Pending =
  /** castId: the romance candidate a storyline or date event is about. */
  | { kind: 'event'; title: string; text: string; choices: EventChoice[]; castId?: string }
  | { kind: 'clubEvent'; clubId: string; title: string; target: number; minigame?: 'timing' | 'rhythm' }
  | {
      kind: 'exam'
      name: string
      subjects: StatId[]
      difficulty: number
      /** Entrance exams decide the next school instead of a class rank. */
      entrance: 'highSchool' | 'commonTest' | null
      stage: Stage
      year: number
    }
  | { kind: 'yearEnd'; stage: Stage; year: number; traitOptions: string[] }
  /** What happened this turn, with notes from class. Always first after a turn. */
  | { kind: 'report'; title: string; changes: string[]; notes: string[]; warnings: string[] }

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
  /** School year within the stage, from 1. 0 in early childhood. */
  year: number
  /** Calendar month (1 to 12) in middle and high school, term (1 to 3) in elementary. */
  month: number
  /** 1 or 2 in the August half-month turns, otherwise 0. */
  half: number
  /** Family income class. Will move to Family once generations are built. */
  incomeClass: IncomeClassId
  /** 0 to 100, how the parents see the child. 50 is neutral. */
  parentFavor: number
  /** Paid activities the parents agreed to pay for ("juku", "club"). */
  parentPaid: string[]
  /** Paid activities already asked about this turn. */
  asked: string[]
  /** Club id, from middle school. */
  club: string | null
  /** "stage-year" of the last club switch (one switch a year). */
  clubSwitched: string | null
  highSchoolTier: HighSchoolTier | null
  /** Exposure points per Passion, built in early childhood. */
  exposure: Record<PassionId, number>
  /** The Passion picked at age 6. */
  passion: PassionId | null
  /** A second Passion at half strength, from an early spark. */
  sparkPassion: PassionId | null
  /** Good trait ids picked at year end. */
  traits: string[]
  /** Lasting negative traits from burnouts. Not inherited. */
  scars: Scar[]
  burnouts: number
  /** True after a burnout: the next turn is spent resting. */
  lostTurn: boolean
  /** Weeks in a row with a counselor slot, and turns in a row with low Stress (recovery arcs). */
  counselorStreak: number
  calmStreak: number
  exams: ExamResult[]
  /** Club wins and prizes, for recommendations and majors later. */
  achievements: string[]
  /** Steps waiting for the player before the next plan. */
  pending: Pending[]
  turns: Turn[]
  /** Short text log of what happened, newest last. */
  log: string[]
  result: ResultTier | null
  /** 1 for the first child of the family line. */
  generation: number
  /** Who raised this child, e.g. "Aoi and Ren". Empty for the first generation. */
  parents: string
  /** True if this child was adopted by a same-sex couple. */
  adopted: boolean
  /** Equipped heirloom ids: inherited ones plus any found this run. */
  heirlooms: string[]
  /** The stat each club achievement counted for (adds points to matching majors). */
  awards: StatId[]
  /** Highest Stress reached this run (for the run score). */
  peakStress: number
  /** Romance (0 to 100) with each romance candidate, by cast id. From high school. */
  romance: Record<string, number>
  /** Storyline steps already shown, such as "kotone-40", plus "intro" once the cast is met. */
  romanceSeen: string[]
  /** University, career and marriage steps after graduation. */
  ending?: Ending
}

// ---------- After high school (see "Endings and scoring" and "Inheritance" in the design doc) ----------

export interface Major {
  id: string
  name: string
  /** The stat the major check looks at. */
  stat: StatId
  careers: string[]
}

export interface University {
  id: string
  name: string
  tier: ResultTier
}

export interface UniversityTier {
  name: string
  /** Minimum Common Test total to have any chance. */
  minTotal: number
  /** Major stat target. */
  target: number
  /** How fast the chance falls below the target. */
  steepness: number
  /** Base monthly income (yen) for careers from this tier. */
  income: number
  /** Points toward the run score. */
  points: number
}

export interface Career {
  id: string
  name: string
  /** Multiplies the tier's base income. */
  factor: number
  /** Lowest university tier that opens it. */
  minTier?: ResultTier
}

/** Careers open without university. Income scales with one stat. */
export interface VocationalCareer {
  id: string
  name: string
  stat: StatId
}

/** One university and major pair the player applied to. */
export interface Application {
  universityId: string
  majorId: string
  chance: number
  accepted: boolean
}

/** One step of a romance candidate's storyline, unlocked at a Romance value. */
export interface StoryStep {
  at: number
  title: string
  text: string
  choices: EventChoice[]
}

/** A romance candidate: a fixed cast member who is the same in every run. */
export interface CastMember {
  id: string
  givenName: string
  familyName: string
  gender: Gender
  personality: string
  intro: string
  /** The club they are in. Club time with them raises Romance a little. */
  club: string | null
  /** Talent caps that stand out. The rest are average. */
  strengths: Partial<Record<StatId, number>>
  trait: string | null
  story: StoryStep[]
}

/** A small date event for the candidate with the highest Romance. */
export interface RomanceMoment {
  /** Only in this month, if set. */
  month?: number
  title: string
  /** {name} is the child, {partner} the candidate. */
  text: string
}

/** What a marriage candidate cares about most (see "Social systems" in the design doc). */
export type LookingFor = 'goldDigger' | 'vain' | 'intellectual' | 'homebody' | 'romantic'

/** A marriage candidate, and later the co-parent of the next child. */
export interface Partner {
  name: string
  gender: Gender
  caps: TalentCaps
  /** Null for the arranged (omiai) partner. */
  lookingFor: LookingFor | null
  /** A good trait the partner may pass on. */
  trait: string | null
  arranged: boolean
  /** Set for romance candidates: their cast id and the child's Romance with them. */
  castId?: string
  romance?: number
}

export interface Ending {
  step: 'apply' | 'results' | 'career' | 'marriage' | 'family'
  applications: Application[]
  /** The university the child goes to, or null for the vocational route. */
  university: { universityId: string; majorId: string } | null
  tier: ResultTier | null
  career: string | null
  /** Monthly income in yen. Sets the next child's income class. */
  income: number
  candidates: Partner[]
  /** Who the player proposed to, and the answer. */
  proposal: { index: number; accepted: boolean } | null
  partner: Partner | null
  /** The one heirloom that always passes down, rolled when the family step opens. */
  randomHeirloom: string | null
}

export type HeirloomRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'special'

/** A family item with a small permanent buff (see "Heirlooms" in the design doc). */
export interface Heirloom {
  id: string
  name: string
  rarity: HeirloomRarity
  /** Stats whose gains get `bonus` extra (0.05 = +5%). */
  stats?: StatId[]
  bonus?: number
  /** Points added to every exam score. */
  exam?: number
  /** Share of incoming Stress removed. */
  stressCut?: number
  /** Extra allowance share. */
  allowance?: number
}

/** A finished generation, for the family tree. */
export interface GenerationRecord {
  generation: number
  name: string
  gender: Gender
  adopted: boolean
  university: string | null
  major: string | null
  tier: ResultTier
  career: string
  income: number
  bestStat: StatId
  partner: string
  score: number
  burnouts: number
}

/** Everything the next child starts with, set when a generation passes on. */
export interface NextChild {
  generation: number
  caps: TalentCaps
  incomeClass: IncomeClassId
  traits: string[]
  heirlooms: string[]
  parents: string
  adopted: boolean
}

/** The whole family line: the thing that grows across runs. */
export interface Family {
  familyName: string
  /** Finished generations, oldest first. */
  generations: GenerationRecord[]
  /** Earned from each generation's result, spent on heirloom picks. */
  reputation: number
  legacyPoints: number
  /** Rare and legendary heirlooms kept for a later run. */
  heirloomStorage: string[]
  /** Set between runs: what the next child starts with. */
  next: NextChild | null
}
