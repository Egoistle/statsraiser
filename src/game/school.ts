// School-year rules: planning a turn, resolving it week by week, asking the
// parents to pay, clubs, burnout, and the steps that follow a turn
// (events, club contests, tests, year end).
import {
  advanceCalendar,
  allowanceMonths,
  isMonthly,
  isSummer,
  isYearEnd,
  monthsOfTurn,
  schoolYearIndex,
  turnLabel,
  weekRepeats,
  weeksInTurn,
} from './calendar'
import { ACTIVITIES, BALANCE, CALENDAR_EVENTS, RANDOM_EVENTS, TRAITS, activity, club, heirloom, incomeClass } from './data'
import { describeChanges, describeEffects } from './changes'
import { makeExam, yearAverage } from './exams'
import { findHeirloom } from './heirlooms'
import { CAST, addRomance, canDate, dateGain, queueRomance, romanceWith, valentineChoices, whiteDayKey } from './romance'
import minigameData from '../data/minigames.json'
import {
  applyEffects,
  clamp,
  hasTrait,
  pick,
  pickSome,
  round1,
  scarStrength,
  type Rng,
} from './rules'
import { PASSION_LABELS, PASSION_STATS, STAT_IDS, statLabel, subjectsFor } from './stats'
import type { Activity, CalendarEvent, Effects, Pending, Run, SlotId, Stage, StatId, WeekPlan } from './types'

export const SLOT_IDS: SlotId[] = ['afterSchool', 'evening', 'weekend']

export function slotLabel(run: Run, slot: SlotId): string {
  if (slot === 'afterSchool') return isSummer(run) ? 'Daytime' : 'After school'
  return slot === 'evening' ? 'Evening' : 'Weekend'
}

// ---------- Money and parents ----------

/** Monthly allowance: set by income class and stage, cut 25% for each activity the parents pay for. */
export function allowance(run: Run): number {
  const table = incomeClass(run.incomeClass).allowance
  const base = run.stage === 'elementary' ? table.elementary : run.stage === 'middle' ? table.middle : table.high
  const cut = Math.max(0, 1 - BALANCE.allowanceCutPerPaid * run.parentPaid.length)
  const thrifty = hasTrait(run, 'thrifty') ? 1.25 : 1
  const heirlooms = 1 + run.heirlooms.reduce((sum, id) => sum + (heirloom(id).allowance ?? 0), 0)
  return Math.round(base * cut * thrifty * heirlooms)
}

/** Chance the parents agree to pay: income class, moved up to ±15% by Parent favor. */
export function agreeChance(run: Run): number {
  const swing = ((run.parentFavor - 50) / 50) * BALANCE.favorAgreeSwing
  return clamp(incomeClass(run.incomeClass).agree + swing, 0.05, 0.99)
}

/** Ask the parents to pay for juku. One ask per turn; a no can be asked again next turn. */
export function askParents(run: Run, what: 'juku', rng: Rng): Run {
  if (run.parentPaid.includes(what) || run.asked.includes(what)) return run
  const yes = rng() < agreeChance(run)
  return {
    ...run,
    asked: [...run.asked, what],
    parentPaid: yes ? [...run.parentPaid, what] : run.parentPaid,
    log: [...run.log, yes ? 'Your parents agree to pay for juku. Your allowance drops while it runs.' : 'Your parents say no to juku this month.'],
  }
}

/** Stop a paid activity, which brings the allowance back up. */
export function stopPaid(run: Run, what: string): Run {
  const log = what === 'club' && run.club ? `${run.child.givenName} quits the ${club(run.club).name} club.` : `${run.child.givenName} stops going to juku.`
  return {
    ...run,
    parentPaid: run.parentPaid.filter((p) => p !== what),
    club: what === 'club' ? null : run.club,
    log: [...run.log, log],
  }
}

// ---------- Clubs ----------

export function clubsOpen(run: Run): boolean {
  if (!isMonthly(run.stage) || run.stage === 'ronin') return false
  // 3rd years retire after the summer tournament.
  return !(run.year === 3 && (run.month >= 9 || run.month <= 3))
}

/** Can the child join or switch clubs now? One switch per school year. */
export function canChangeClub(run: Run): boolean {
  return clubsOpen(run) && run.clubSwitched !== `${run.stage}-${run.year}`
}

/** Join (or switch to) a club. Club fees are paid by the parents, so a new member has to ask. */
export function joinClub(run: Run, clubId: string, rng: Rng): Run {
  if (!canChangeClub(run) || run.club === clubId) return run
  const name = club(clubId).name
  const key = `${run.stage}-${run.year}`
  if (run.club) {
    return { ...run, club: clubId, clubSwitched: key, log: [...run.log, `${run.child.givenName} switches to the ${name} club.`] }
  }
  if (run.asked.includes('club')) return run
  const yes = rng() < agreeChance(run)
  return {
    ...run,
    asked: [...run.asked, 'club'],
    club: yes ? clubId : null,
    clubSwitched: yes ? key : run.clubSwitched,
    parentPaid: yes ? [...run.parentPaid, 'club'] : run.parentPaid,
    log: [
      ...run.log,
      yes ? `${run.child.givenName} joins the ${name} club. Your parents pay the fees.` : `Your parents won't pay the ${name} club fees this month.`,
    ],
  }
}

/** Club event check: the club's stat plus a roll against a target that rises each school year. */
export function clubTarget(run: Run): number {
  return BALANCE.club.targetBase + BALANCE.club.targetStep * schoolYearIndex(run)
}

function clubCheck(run: Run, clubId: string, target: number, bonus: number, title: string, rng: Rng): Run {
  const c = club(clubId)
  const C = BALANCE.club
  const roll = run.stats[c.stat] + (rng() * 2 - 1) * C.roll + bonus
  let next = { ...run, log: [...run.log] }
  if (roll >= target + C.margin) {
    next = applyEffects(next, { [c.stat]: C.goodStat, popularity: C.goodPopularity, stress: C.goodStress })
    next.achievements = [...next.achievements, `${title} (${turnLabel(run)})`]
    next.awards = [...next.awards, c.stat]
    next.log.push(`${title}: a great result! ${statLabel(c.stat)} up, and it counts toward a recommendation.`)
  } else if (roll <= target - C.margin) {
    next = applyEffects(next, { mood: -1, stress: C.badStress })
    next.log.push(`${title}: it goes badly. The senpai are disappointed.`)
  } else {
    next.log.push(`${title}: an ordinary result.`)
  }
  return next
}

/** Finish the club contest at the front of the queue, with the minigame bonus (0 to 10). */
export function finishClubEvent(run: Run, bonus: number, rng: Rng): Run {
  const step = run.pending[0]
  if (!step || step.kind !== 'clubEvent') throw new Error('No club event waiting')
  const rest = { ...run, pending: run.pending.slice(1) }
  return clubCheck(rest, step.clubId, step.target, clamp(bonus, 0, BALANCE.exam.minigameMax), step.title, rng)
}

// ---------- Planning ----------

export interface SlotOption {
  /** Activity id, or "id:subject". */
  value: string
  label: string
  activity: Activity
  subject?: StatId
  /** Dates: the romance candidate. */
  castId?: string
}

/** Is this activity open to the child right now (stage, club, parents, burnout)? */
export function activityOpen(run: Run, a: Activity): boolean {
  if (a.stages && !a.stages.includes(run.stage)) return false
  if (a.afterBurnout && run.burnouts === 0) return false
  if (a.id === 'club') return run.club !== null && clubsOpen(run)
  if (a.id === 'date') return canDate(run)
  if (a.paidBy === 'parents') return run.parentPaid.includes(a.id)
  return true
}

/** Everything that can go in one slot. Study activities get one option per subject. */
export function slotOptions(run: Run, slot: SlotId): SlotOption[] {
  const out: SlotOption[] = []
  for (const a of ACTIVITIES) {
    if (!activityOpen(run, a)) continue
    const slots = isSummer(run) && a.slots.length > 0 ? [...a.slots, 'afterSchool'] : a.slots
    if (!slots.includes(slot)) continue
    if (a.subjectGain) {
      for (const s of subjectsFor(run.stage)) out.push({ value: `${a.id}:${s}`, label: `${a.name}: ${statLabel(s)}`, activity: a, subject: s })
    } else if (a.id === 'date') {
      for (const c of CAST) out.push({ value: `date:${c.id}`, label: `Date: ${c.givenName} (Romance ${Math.floor(romanceWith(run, c.id))})`, activity: a, castId: c.id })
    } else {
      const label = a.id === 'club' && run.club ? `${club(run.club).name} club` : a.name
      out.push({ value: a.id, label, activity: a })
    }
  }
  return out
}

export function parseSlot(value: string | null): { id: string; subject?: StatId; castId?: string } {
  if (!value) return { id: 'rest' }
  const [id, extra] = value.split(':')
  if (id === 'date') return { id, castId: extra }
  return { id, subject: extra as StatId | undefined }
}

/** Energy an activity costs after the Stamina discount (up to 40% off at the Talent cap). */
export function energyCost(run: Run, a: Activity): number {
  const discount = BALANCE.staminaDiscount * (run.stats.stamina / Math.max(1, run.caps.stamina))
  return Math.round(a.energy * (1 - discount) * 2) / 2
}

/** Yen this costs the child each time (hang-outs cost more as the child grows up). */
export function childCost(run: Run, a: Activity): number {
  if (a.cost <= 0) return a.cost
  const scale = (BALANCE.childCostByStage as Record<string, number>)[run.stage] ?? 1
  return Math.round(a.cost * scale)
}

/** Natural Energy refill each week. */
export function weeklyRefill(run: Run): number {
  return BALANCE.energyRefill - 2 * scarStrength(run, 'insomnia') + (hasTrait(run, 'earlyRiser') ? 1 : 0)
}

function emptyWeek(): WeekPlan {
  return { afterSchool: 'rest', evening: 'rest', weekend: 'rest' }
}

/** A starting plan: last turn's plan, fitted to this turn's weeks, with anything no longer open set to Rest. */
export function defaultPlan(run: Run): WeekPlan[] {
  const last = [...run.turns].reverse().find((t) => t.stage !== 'early')
  const weeks: WeekPlan[] = []
  for (let i = 0; i < weeksInTurn(run); i++) {
    const src = last?.weeks[i % last.weeks.length] ?? emptyWeek()
    const week = emptyWeek()
    for (const slot of SLOT_IDS) {
      const value = src[slot]
      if (value && slotOptions(run, slot).some((o) => o.value === value)) week[slot] = value
    }
    weeks.push(week)
  }
  return weeks
}

/** Energy at the end of each planned week, ignoring random events. Shown under the planner. */
export function projectEnergy(run: Run, weeks: WeekPlan[]): number[] {
  let energy = run.meters.energy
  const out: number[] = []
  for (const week of weeks) {
    energy = Math.min(BALANCE.energyMax, energy + weeklyRefill(run))
    for (const slot of SLOT_IDS) {
      const a = activity(parseSlot(week[slot]).id)
      const cost = energyCost(run, a)
      if (cost > energy) energy += 6
      else energy -= cost
      energy += a.effects.energy ?? 0
      energy = clamp(energy, 0, BALANCE.energyMax)
    }
    out.push(round1(energy))
  }
  return out
}

// ---------- Resolving a turn ----------

/** Stats an activity raises, to match it against the Passion. */
function activityStats(run: Run, a: Activity, subject?: StatId): StatId[] {
  const stats = Object.keys(a.effects).filter((k) => (STAT_IDS as string[]).includes(k)) as StatId[]
  if (subject) stats.push(subject)
  if (a.id === 'club' && run.club) stats.push(...(Object.keys(club(run.club).effects) as StatId[]))
  return stats
}

function lovesActivity(run: Run, a: Activity, subject?: StatId): boolean {
  if (!run.passion) return false
  if (run.passion === 'friends') return a.id === 'hangOut' || a.id === 'date'
  if (a.id === 'rest' || a.id === 'helpAtHome') return false
  const loved = PASSION_STATS[run.passion]
  return activityStats(run, a, subject).some((s) => loved.includes(s))
}

/** Gain multiplier for this stage and school. */
function stageMultiplier(run: Run): number {
  const stage = (BALANCE.stageGain as Record<Stage, number>)[run.stage] ?? 1
  const tier = run.stage === 'high' && run.highSchoolTier ? BALANCE.highSchoolGain[run.highSchoolTier] : 1
  return stage * tier
}

/** Ease the first unhealed scar (recovery arc). */
function easeScar(run: Run, how: string): Run {
  const scar = run.scars.find((s) => !s.eased)
  if (!scar) return run
  const name = TRAITS.find((t) => t.id === scar.id)?.name ?? scar.id
  return {
    ...run,
    scars: run.scars.map((s) => (s === scar ? { ...s, eased: true } : s)),
    log: [...run.log, `${how} ${run.child.givenName}'s ${name} eases a little.`],
  }
}

/** Stress hit 100: the next turn is lost, Mood drops, the parents step in, and a scar may form. */
export function burnout(run: Run, rng: Rng): Run {
  const name = run.child.givenName
  let next = applyEffects(run, { mood: BALANCE.burnoutMood, favor: BALANCE.burnoutFavor })
  next = {
    ...next,
    burnouts: run.burnouts + 1,
    lostTurn: true,
    log: [...next.log, `${name} burns out. Mom and Dad find ${name} unable to get out of bed and insist on a month of rest.`],
  }
  const chance = BALANCE.scarChance + BALANCE.scarChanceStep * run.burnouts
  const options = TRAITS.filter((t) => t.kind === 'scar' && !run.scars.some((s) => s.id === t.id))
  if (options.length > 0 && rng() < chance) {
    const scar = pick(options, rng)
    next.scars = [...next.scars, { id: scar.id, eased: false }]
    next.log.push(`The burnout leaves a mark: ${scar.name} (${scar.description}). It can ease with time and support.`)
  }
  if (run.burnouts === 0) next.log.push('The school counselor reaches out. Counselor visits are now an After school option.')
  return next
}

interface TurnTally {
  tired: number
  skipped: number
  studySlots: number
  loved: boolean
  recharge: boolean
  burnedOut: boolean
  /** Study slots per subject, for the class notes. */
  studied: Partial<Record<StatId, number>>
}

function newTally(): TurnTally {
  return { tired: 0, skipped: 0, studySlots: 0, loved: false, recharge: false, burnedOut: false, studied: {} }
}

/** Play one slot. */
function playSlot(run: Run, value: string | null, tally: TurnTally, forceRest: boolean, rng: Rng): Run {
  let { id, subject, castId } = parseSlot(value)
  let a = activity(id)
  if (forceRest || !activityOpen(run, a)) a = activity('rest')
  if (a.id === 'date' && !CAST.some((c) => c.id === castId)) a = activity('rest')
  if (childCost(run, a) > run.meters.money) a = activity('rest')

  const isStudy = a.id === 'selfStudy' || a.id === 'juku'
  if (isStudy && rng() < 0.1 * scarStrength(run, 'rebellious')) {
    tally.skipped += 1
    return run
  }

  const cost = energyCost(run, a)
  let next = run
  if (cost > run.meters.energy) {
    tally.tired += 1
    a = activity('rest')
    subject = undefined
    next = applyEffects(next, { stress: BALANCE.tiredStress })
  }

  const summer = isSummer(run)
  let mult = stageMultiplier(run)
  if (a.id === 'selfStudy' && hasTrait(run, 'diligent')) mult *= 1.2
  if (summer && a.summer === 'cram') mult *= BALANCE.summer.cramGain
  if (summer && a.summer === 'friends') mult *= BALANCE.summer.friendGain

  const effects: Effects = { ...a.effects, energy: (a.effects.energy ?? 0) - energyCost(run, a), money: -childCost(run, a) }
  if (a.subjectGain && subject) effects[subject] = (effects[subject] ?? 0) + a.subjectGain
  if (a.id === 'club' && run.club) for (const [k, v] of Object.entries(club(run.club).effects)) effects[k as StatId] = (effects[k as StatId] ?? 0) + (v ?? 0)

  let stress = a.stress
  const loved = lovesActivity(run, a, subject)
  if (loved) {
    tally.loved = true
    if (stress > 0) stress *= 1 - BALANCE.passionStressCut
  }
  if (summer && a.summer === 'cram' && stress > 0) stress *= BALANCE.summer.cramStress
  if (summer && a.summer === 'recharge' && stress < 0) {
    stress *= BALANCE.summer.rechargeRelief
    tally.recharge = true
  }
  if ((a.id === 'hangOut' || a.id === 'date') && hasTrait(run, 'sociable')) stress *= 1.2
  effects.stress = stress

  next = applyEffects(next, effects, mult)
  // Romance: dates, and club time with a candidate in the same club.
  if (a.id === 'date' && castId) next = addRomance(next, castId, dateGain(run) * (summer ? BALANCE.summer.friendGain : 1))
  if (a.id === 'club' && run.club && canDate(run)) {
    for (const c of CAST) if (c.club === run.club) next = addRomance(next, c.id, BALANCE.romance.clubGain)
  }
  if (isStudy) tally.studySlots += 1
  const studiedSubject = subject ?? (a.id === 'reading' ? 'japanese' : undefined)
  if (studiedSubject) tally.studied[studiedSubject] = (tally.studied[studiedSubject] ?? 0) + 1

  // Weekly club events: 15% per club slot, no minigame.
  if (a.id === 'club' && run.club && rng() < BALANCE.club.weeklyChance) {
    const kind = pick(['Practice match', 'Club contest', 'Club performance'], rng)
    next = clubCheck(next, run.club, clubTarget(run), 0, `${kind} (${club(run.club).name})`, rng)
  }
  return next
}

/** One event step from a calendar or random event: with choices it waits for the player, otherwise it applies now. */
function fireEvent(run: Run, title: string, text: string, effects: Effects | undefined, choices: { text: string; effects: Effects }[] | undefined): Run {
  if (choices && choices.length > 0) {
    return { ...run, pending: [...run.pending, { kind: 'event', title, text, choices }] }
  }
  const next = effects ? applyEffects(run, effects) : run
  const changes = describeChanges(run, next)
  const suffix = changes.length ? ` (${changes.join(', ')})` : ''
  return { ...next, log: [...next.log, (text ? `${title}: ${text}` : `${title}.`) + suffix] }
}

/** Queue the steps that follow a turn: fixed calendar events, club contests, a random event, tests, year end. */
function queueAfterTurn(run: Run, rng: Rng): Run {
  let next = run
  const months = monthsOfTurn(run)
  const subjects = subjectsFor(run.stage)
  const exams: Pending[] = []
  for (const e of CALENDAR_EVENTS) {
    if (!months.includes(e.month) || !e.stages.includes(run.stage)) continue
    if (e.years && !e.years.includes(run.year)) continue
    if (run.half === 1 && e.month === 8) continue // August events fall in the 2nd half
    if (e.kind === 'exam') exams.push(makeExam(run, e.name, e.id, subjects))
    else next = fireEvent(next, e.name, '', e.effects, e.id === 'valentine' ? valentineChoices(run, e.choices) : e.choices)
  }

  // Summer tournaments (sports, 1st half of August) and the culture festival (culture clubs) always trigger a club event.
  if (run.club) {
    const c = club(run.club)
    const sportsTime = c.kind === 'sports' && run.month === 8 && run.half === 1
    const cultureTime = c.kind === 'culture' && run.month === 10
    if (sportsTime || cultureTime) {
      const title = sportsTime ? `Summer tournament (${c.name})` : `Culture festival performance (${c.name})`
      next = { ...next, pending: [...next.pending, { kind: 'clubEvent', clubId: c.id, title, target: clubTarget(run), minigame: c.minigame }] }
    }
  }

  if (rng() < BALANCE.randomEventChance) {
    const pool = RANDOM_EVENTS.filter((e) => e.stage === 'school' || e.stage === run.stage)
    const e = pick(pool, rng)
    next = fireEvent(next, 'Something happens', e.text, e.effects, e.choices)
  }

  next = queueRomance(next, rng)
  next = { ...next, pending: [...next.pending, ...exams] }

  if (isYearEnd(run)) {
    const options = pickSome(
      TRAITS.filter((t) => t.kind === 'good' && !run.traits.includes(t.id)).map((t) => t.id),
      3,
      rng,
    )
    next = { ...next, pending: [...next.pending, { kind: 'yearEnd', stage: run.stage, year: run.year, traitOptions: options }] }
  }
  return next
}

/** One-line summary of what changed this turn. */
function turnSummary(before: Run, after: Run, tally: TurnTally): string {
  const changes = STAT_IDS.map((id) => [id, round1(after.stats[id] - before.stats[id])] as const)
    .filter(([, d]) => Math.abs(d) >= 0.1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, d]) => `${statLabel(id)} ${d > 0 ? '+' : ''}${d}`)
  const extras: string[] = []
  if (tally.tired) extras.push(`too tired ${tally.tired} time${tally.tired > 1 ? 's' : ''}, rested instead`)
  if (tally.skipped) extras.push(`skipped ${tally.skipped} study slot${tally.skipped > 1 ? 's' : ''}`)
  return `${turnLabel(before)}: ${changes.join(', ') || 'no stat changes'}.${extras.length ? ` (${extras.join('; ')})` : ''}`
}

/** Play the planned weeks: Energy refill, school, the three slots, recovery arcs and the burnout check. */
function playWeeks(run: Run, plan: WeekPlan[], tally: TurnTally, lost: boolean, rng: Rng): Run {
  let next = run
  for (let r = 0; r < weekRepeats(run); r++) {
    for (const week of plan) {
      next = applyEffects(next, { energy: weeklyRefill(next) })
      if (!isSummer(run)) {
        const school: Effects = {}
        for (const s of [...subjectsFor(run.stage), 'sports' as StatId]) school[s] = BALANCE.schoolWeekly
        next = applyEffects(next, school, stageMultiplier(next))
      }
      let counselor = false
      for (const slot of SLOT_IDS) {
        next = playSlot(next, week[slot], tally, tally.burnedOut, rng)
        if (week[slot] === 'counselor' && !tally.burnedOut) counselor = true
      }
      next.counselorStreak = counselor ? next.counselorStreak + 1 : 0
      if (next.counselorStreak >= BALANCE.recoveryWeeks && next.scars.some((s) => !s.eased)) {
        next = easeScar({ ...next, counselorStreak: 0 }, 'Weeks of talking with the counselor help.')
      }
      if (next.meters.stress >= 100 && !tally.burnedOut && !lost) {
        tally.burnedOut = true
        next = burnout(next, rng)
      }
    }
  }
  return next
}

function tallyWarnings(tally: TurnTally): string[] {
  const out: string[] = []
  if (tally.tired) out.push(`Too tired ${tally.tired} time${tally.tired > 1 ? 's' : ''}: those slots became Rest and added Stress.`)
  if (tally.skipped) out.push(`Skipped ${tally.skipped} study slot${tally.skipped > 1 ? 's' : ''} (Rebellious streak).`)
  if (tally.burnedOut) out.push('Burnout! Stress hit 100.')
  return out
}

/**
 * Expected result of a plan, shown under the planner before playing: the
 * allowance and the planned weeks, with no random events, luck or calendar events.
 */
export function previewTurn(run: Run, weeks: WeekPlan[]): { changes: string[]; warnings: string[] } {
  const lucky: Rng = () => 0.999
  const tally = newTally()
  let next = applyEffects(run, { money: Math.round(allowance(run) * allowanceMonths(run)) })
  next = playWeeks(next, weeks, tally, false, lucky)
  return { changes: describeChanges(run, next), warnings: tallyWarnings(tally) }
}

/** Facts picked up in class: a kanji and a piece of history, plus more for each Japanese or Social studies slot. */
function classNotes(run: Run, tally: TurnTally, rng: Rng): string[] {
  const notes: string[] = []
  const school = isSummer(run) ? 0 : 1
  const kanji = Math.min(3, school + (tally.studied.japanese ?? 0) / (2 * weekRepeats(run)))
  const history = Math.min(3, school + (tally.studied.social ?? 0) / (2 * weekRepeats(run)))
  for (const k of pickSome(minigameData.kanji, Math.floor(kanji), rng)) notes.push(`${k.kanji} (${k.reading}) means "${k.meaning}".`)
  for (const e of pickSome(minigameData.timeline, Math.floor(history), rng)) {
    const year = Math.floor(e.year)
    notes.push(`${e.event}: ${year < 0 ? `around ${-year} BC` : year}.`)
  }
  return notes
}

/**
 * Play a whole turn: pay the allowance, play each week, apply the
 * end-of-turn drift, queue a report and the follow-up steps, and move the calendar on.
 */
export function playTurn(run: Run, weeks: WeekPlan[], rng: Rng): Run {
  if (run.pending.length > 0) throw new Error('Finish the waiting steps first')
  const lost = run.lostTurn
  const plan = lost ? Array.from({ length: weeksInTurn(run) }, emptyWeek) : weeks
  const tally = newTally()
  const before = run

  let next: Run = { ...run, log: [...run.log] }
  next = applyEffects(next, { money: Math.round(allowance(run) * allowanceMonths(run)) })
  next = playWeeks(next, plan, tally, lost, rng)

  next.log.push(lost ? `${turnLabel(run)}: ${run.child.givenName} spends the month resting.` : turnSummary(before, next, tally))
  const logStart = next.log.length
  next = endOfTurnDrift(next, tally, rng)
  const extra = next.log.slice(logStart)

  next.peakStress = Math.max(next.peakStress, tally.burnedOut ? 100 : next.meters.stress)
  next.turns = [...next.turns, { stage: run.stage, year: run.year, month: run.month, half: run.half, weeks: plan }]
  next.asked = []
  next.lostTurn = tally.burnedOut
  const report: Pending = {
    kind: 'report',
    title: turnLabel(run),
    changes: describeChanges(before, next),
    notes: lost ? [] : classNotes(run, tally, rng),
    warnings: [...tallyWarnings(tally), ...extra],
  }
  next = { ...next, pending: [report] }
  next = queueAfterTurn(next, rng)

  // 3rd years retire from their club after the summer tournament.
  if (next.club && run.year === 3 && run.month === 8 && run.half === 2) {
    next = { ...next, club: null, parentPaid: next.parentPaid.filter((p) => p !== 'club') }
    next.log.push(`${run.child.givenName} retires from the club to focus on entrance exams.`)
  }
  return advanceCalendar(next)
}

/** Close the turn report. */
export function finishReport(run: Run): Run {
  if (run.pending[0]?.kind !== 'report') throw new Error('No report waiting')
  return { ...run, pending: run.pending.slice(1) }
}

/** Fixed events coming up in the next few turns, for the calendar box in the planner. */
export function upcomingEvents(run: Run, turns = 4): { label: string; events: CalendarEvent[] }[] {
  const out: { label: string; events: CalendarEvent[] }[] = []
  let cursor = run
  for (let i = 0; i < turns && cursor.stage !== 'graduated'; i++) {
    const months = monthsOfTurn(cursor)
    const events = CALENDAR_EVENTS.filter(
      (e) =>
        months.includes(e.month) &&
        e.stages.includes(cursor.stage) &&
        (!e.years || e.years.includes(cursor.year)) &&
        !(cursor.half === 1 && e.month === 8),
    )
    out.push({ label: i === 0 ? `This turn (${turnLabel(cursor)})` : turnLabel(cursor), events })
    cursor = advanceCalendar(cursor)
  }
  return out
}

/** One line on what an activity does, for the activity guide under the planner. */
export function activitySummary(run: Run, a: Activity): string {
  const parts: string[] = []
  if (a.subjectGain) parts.push(`+${a.subjectGain} to the subject you pick`)
  if (a.id === 'date') parts.push(`+${round1(dateGain(run))} Romance with who you pick`)
  const effects: Effects = { ...a.effects }
  if (a.id === 'club' && run.club) Object.assign(effects, club(run.club).effects)
  parts.push(...describeEffects(effects))
  if (a.stress) parts.push(`Stress ${a.stress > 0 ? '+' : '−'}${Math.abs(a.stress)}`)
  const cost = energyCost(run, a)
  if (cost) parts.push(`costs ${cost} Energy`)
  const yen = childCost(run, a)
  if (yen > 0) parts.push(`costs ¥${yen.toLocaleString()}`)
  if (yen < 0) parts.push(`earns ¥${(-yen).toLocaleString()}`)
  if (a.paidBy === 'parents') parts.push('parents pay')
  return parts.join(', ')
}

/** Popularity, Mood, Passion breakthroughs, summer memories and the calm recovery arc. */
function endOfTurnDrift(run: Run, tally: TurnTally, rng: Rng): Run {
  let next = run
  const name = run.child.givenName

  if (tally.loved && run.passion && rng() < BALANCE.breakthroughChance) {
    const stat = PASSION_STATS[run.passion][0]
    const stats = { ...next.stats, [stat]: round1(clamp(next.stats[stat] + BALANCE.breakthroughGain, 0, next.caps[stat])) }
    next = { ...next, stats, log: [...next.log, `Breakthrough! ${name}'s love of ${PASSION_LABELS[run.passion]} pays off: a big jump in ${statLabel(stat)}.`] }
  }
  if (tally.recharge && rng() < BALANCE.summer.memoryChance) {
    const memory = pick(['a day at the beach', 'fireworks by the river', 'a night at the summer festival', 'catching cicadas with friends'], rng)
    next = applyEffects(next, { mood: 1, willpower: 0.5 })
    next.log.push(`Summer memory: ${memory}.`)
  }
  if (run.stage === 'ronin') next = applyEffects(next, { stress: BALANCE.roninStress })
  next = findHeirloom(next, rng)
  if (tally.studySlots >= BALANCE.hardMonthStudySlots * weekRepeats(run)) next = applyEffects(next, { willpower: 0.5 })

  // Popularity drifts toward a level set by Charm. Low Popularity weighs on the child.
  const target = 20 + 0.6 * next.stats.charm
  const drift = (target - next.meters.popularity) * 0.1
  next = applyEffects(next, { popularity: drift })
  if (next.meters.popularity < 25) next = applyEffects(next, { stress: 3 })

  // Parent favor slowly settles back toward neutral.
  if (next.parentFavor !== 50) next = { ...next, parentFavor: round1(next.parentFavor + Math.sign(50 - next.parentFavor) * Math.min(1, Math.abs(50 - next.parentFavor))) }

  // Mood follows Stress.
  const stress = next.meters.stress
  let mood = 0
  if (stress < 20 && rng() < 0.25) mood = 1
  else if (stress > 70) mood = -1
  else if (next.meters.mood !== 0 && rng() < 0.5) mood = next.meters.mood > 0 ? -1 : 1
  if (mood) next = applyEffects(next, { mood })

  next = { ...next, calmStreak: stress < BALANCE.calmStress ? next.calmStreak + 1 : 0 }
  if (next.calmStreak >= BALANCE.calmTurns && next.scars.some((s) => !s.eased)) {
    next = easeScar({ ...next, calmStreak: 0 }, 'A long, calm stretch helps.')
  }
  return next
}

// ---------- Steps after a turn ----------

/** Pick a choice on the event at the front of the queue. */
export function chooseEvent(run: Run, index: number): Run {
  const step = run.pending[0]
  if (!step || step.kind !== 'event') throw new Error('No event waiting')
  const choice = step.choices[index]
  const before = { ...run, pending: run.pending.slice(1) }
  let next = applyEffects(before, choice.effects)
  const castId = choice.castId ?? step.castId
  if (choice.romance && castId) next = addRomance(next, castId, choice.romance)
  if (choice.whiteDay && castId) next = { ...next, romanceSeen: [...next.romanceSeen, `${whiteDayKey(next)}:${castId}`] }
  const changes = describeChanges(before, next)
  return { ...next, log: [...next.log, `${step.title}: ${choice.text}.${changes.length ? ` (${changes.join(', ')})` : ''}`] }
}

/** Report card text and the parents' reaction for a school year. */
export function yearReport(run: Run, stage: Stage, year: number): { average: number | null; text: string; favor: number } {
  const average = yearAverage(run, stage, year)
  if (average === null) return { average, text: 'No tests this year.', favor: 0 }
  if (average >= 75) return { average, text: 'Your parents beam at the report card.', favor: 8 }
  if (average >= 55) return { average, text: 'Your parents nod. A solid year.', favor: 2 }
  if (average >= 40) return { average, text: 'Your parents sigh and talk about juku.', favor: -3 }
  return { average, text: 'Your parents are worried and a little angry.', favor: -8 }
}

/** Year end: report card, parent reaction, and one new trait (or none). */
export function finishYearEnd(run: Run, traitId: string | null): Run {
  const step = run.pending[0]
  if (!step || step.kind !== 'yearEnd') throw new Error('No year end waiting')
  const report = yearReport(run, step.stage, step.year)
  let next = applyEffects({ ...run, pending: run.pending.slice(1) }, { favor: report.favor })
  const avg = report.average === null ? '' : ` Average score ${report.average}.`
  next.log = [...next.log, `Report card.${avg} ${report.text}`]
  if (traitId) {
    const t = TRAITS.find((x) => x.id === traitId)!
    next = { ...next, traits: [...next.traits, traitId], log: [...next.log, `New trait: ${t.name} (${t.description}).`] }
  }
  return next
}
