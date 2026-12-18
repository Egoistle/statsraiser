import { describe, expect, it } from 'vitest'
import { makeStats } from './stats'
import { applyGain, choosePassion, maxEnergy, newRun, playEarlyYear, topPassions } from './rules'

const child = { gender: 'girl' as const, givenName: 'Aoi', familyName: 'Sato' }
const always = (n: number) => () => n

describe('growth rule', () => {
  it('gives the full gain at 0 and less near the cap', () => {
    expect(applyGain(0, 20, 500)).toBe(20)
    expect(applyGain(450, 20, 500)).toBe(452)
  })
  it('never goes past the cap', () => {
    expect(applyGain(499, 50, 500)).toBe(500)
    expect(applyGain(500, 50, 500)).toBe(500)
  })
  it('applies losses in full and stops at 0', () => {
    expect(applyGain(3, -5, 500)).toBe(0)
  })
})

describe('meters', () => {
  it('max energy is 6 + stamina / 200', () => {
    expect(maxEnergy(0)).toBe(6)
    expect(maxEnergy(450)).toBe(8)
  })
})

describe('early childhood', () => {
  it('plays six years and offers the top three passions', () => {
    let run = newRun(child, makeStats(500), 300000)
    for (let i = 0; i < 6; i++) run = playEarlyYear(run, ['blocks', 'pictureBooks'], always(0.99))
    expect(run.age).toBe(6)
    expect(run.exposure.math).toBe(6)
    expect(run.stats.math).toBeGreaterThan(0)
    expect(topPassions(run).slice(0, 2)).toEqual(['japanese', 'math'])
    const school = choosePassion(run, 'math')
    expect(school.stage).toBe('elementary')
    expect(school.passion).toBe('math')
  })
  it('gives an early spark after three years of the same activity', () => {
    let run = newRun(child, makeStats(500), 300000)
    for (let i = 0; i < 3; i++) run = playEarlyYear(run, ['outside', 'museums'], always(0.1))
    expect(run.sparkPassion).toBe('sports')
  })
})
