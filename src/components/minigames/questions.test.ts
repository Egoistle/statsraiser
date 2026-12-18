import { describe, expect, it } from 'vitest'
import { labQuestion, sumQuestion } from './questions'

describe('minigame questions', () => {
  it('always include the right answer among 4 different options', () => {
    for (const level of [1, 2, 3]) {
      for (let i = 0; i < 300; i++) {
        for (const q of [sumQuestion(level), labQuestion(level)]) {
          expect(q.options).toContain(q.answer)
          expect(new Set(q.options).size).toBe(4)
        }
      }
    }
  })
})
