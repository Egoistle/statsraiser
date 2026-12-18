// Where a run is in the school calendar, and how it moves forward.
// Elementary school has one turn per term; middle and high school have one
// turn per month, April to March, with August split into two halves.
import type { Run, Stage } from './types'

export const MONTH_NAMES = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const STAGE_NAMES: Record<Stage, string> = {
  early: 'Early childhood',
  elementary: 'Elementary school',
  middle: 'Middle school',
  high: 'High school',
  ronin: 'Ronin year',
  graduated: 'Graduated',
}

/** Calendar months in each elementary term. The summer break counts with the 1st term. */
export const TERM_MONTHS: Record<number, number[]> = { 1: [4, 5, 6, 7, 8], 2: [9, 10, 11, 12], 3: [1, 2, 3] }

export const STAGE_YEARS: Partial<Record<Stage, number>> = { elementary: 6, middle: 3, high: 3 }

export function isMonthly(stage: Stage): boolean {
  return stage === 'middle' || stage === 'high' || stage === 'ronin'
}

export function isSchoolStage(stage: Stage): boolean {
  return stage === 'elementary' || isMonthly(stage)
}

export function isSummer(run: Run): boolean {
  return isMonthly(run.stage) && run.month === 8
}

/** Weeks the player plans this turn. */
export function weeksInTurn(run: Run): number {
  return run.half > 0 ? 2 : 4
}

/** How many times the planned weeks are played: a term is about 3 months of school. */
export function weekRepeats(run: Run): number {
  return run.stage === 'elementary' ? 3 : 1
}

/** Months of allowance paid this turn. */
export function allowanceMonths(run: Run): number {
  if (run.stage === 'elementary') return 4
  return run.half > 0 ? 0.5 : 1
}

/** Calendar months this turn covers (for fixed events). */
export function monthsOfTurn(run: Run): number[] {
  return run.stage === 'elementary' ? TERM_MONTHS[run.month] : [run.month]
}

export function isYearEnd(run: Run): boolean {
  return run.month === 3
}

/** 0 for middle school 1st year up to 5 for high school 3rd year (club targets rise each year). */
export function schoolYearIndex(run: Run): number {
  return run.stage === 'high' ? 2 + run.year : run.year - 1
}

const ORDINAL = ['', '1st', '2nd', '3rd', '4th', '5th', '6th']

export function turnLabel(run: Run): string {
  if (run.stage === 'elementary') return `${STAGE_NAMES.elementary}, ${ORDINAL[run.year]} grade, ${ORDINAL[run.month]} term`
  if (run.stage === 'ronin') return `${STAGE_NAMES.ronin}, ${MONTH_NAMES[run.month]}${run.half ? ` (${ORDINAL[run.half]} half)` : ''}`
  if (isMonthly(run.stage)) {
    const half = run.half ? ` (${ORDINAL[run.half]} half, summer break)` : ''
    return `${STAGE_NAMES[run.stage]}, ${ORDINAL[run.year]} year, ${MONTH_NAMES[run.month]}${half}`
  }
  return STAGE_NAMES[run.stage]
}

export function stageName(stage: Stage): string {
  return STAGE_NAMES[stage]
}

/** Move to the next turn. Handles summer halves, new school years and new stages. */
export function advanceCalendar(run: Run): Run {
  let { stage, year, month, half } = run
  if (stage === 'elementary') {
    if (month < 3) month += 1
    else if (year < 6) {
      year += 1
      month = 1
    } else {
      stage = 'middle'
      year = 1
      month = 4
    }
  } else if (isMonthly(stage)) {
    if (month === 7) {
      month = 8
      half = 1
    } else if (month === 8 && half === 1) {
      half = 2
    } else if (month === 3) {
      if (stage === 'ronin') {
        stage = 'graduated'
      } else if (year < 3) {
        year += 1
        month = 4
      } else if (stage === 'middle') {
        stage = 'high'
        year = 1
        month = 4
      } else {
        stage = 'graduated'
      }
    } else {
      half = 0
      month = month === 12 ? 1 : month + 1
    }
  }
  const age = stage === 'elementary' ? 5 + year : stage === 'middle' ? 11 + year : stage === 'high' ? 14 + year : run.age
  return { ...run, stage, year, month, half, age: Math.max(run.age, age) }
}
