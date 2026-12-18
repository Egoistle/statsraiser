import { describe, expect, it } from 'vitest'
import { makeStats } from './stats'
import { applyGain, choosePassion, newRun, playEarlyYear, topPassions } from './rules'

const child = { gender: 'girl' as const, givenName: 'Aoi', familyName: 'Sato' }
const always = (n: number) => () => n

describe('growth rule', () => {
  it('gives the base gain at 0 and more as the stat grows', () => {
    expect(applyGain(0, 2, 100)).toBe(2)
    expect(applyGain(50, 2, 100)).toBe(53)
  })
  it('never goes past the Talent cap', () => {
    expect(applyGain(79, 5, 80)).toBe(80)
    expect(applyGain(80, 5, 80)).toBe(80)
  })
  it('applies losses in full and stops at 0', () => {
    expect(applyGain(3, -5, 100)).toBe(0)
  })
})

describe('early childhood', () => {
  it('plays six years and offers the top three passions', () => {
    let run = newRun(child, makeStats(100))
    for (let i = 0; i < 6; i++) run = playEarlyYear(run, ['blocks', 'pictureBooks'], always(0.99))
    expect(run.age).toBe(6)
    expect(run.exposure.math).toBe(6)
    expect(run.stats.math).toBeGreaterThan(10)
    expect(topPassions(run).slice(0, 2)).toEqual(['japanese', 'math'])
    const school = choosePassion(run, 'math')
    expect(school.stage).toBe('elementary')
    expect(school.passion).toBe('math')
  })
  it('gives an early spark after three years of the same activity', () => {
    let run = newRun(child, makeStats(100))
    for (let i = 0; i < 3; i++) run = playEarlyYear(run, ['outside', 'museums'], always(0.1))
    expect(run.sparkPassion).toBe('sports')
  })
})
