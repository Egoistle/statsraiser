import { useEffect, useState } from 'react'
import type { Question } from './questions'
import { useCountdown } from './useCountdown'

export const QUIZ_LENGTH = 10

/**
 * Ten questions against the clock. +1 bonus point per right answer, so
 * guessing fast doesn't pay. Unanswered questions when time runs out count as wrong.
 */
export function QuizGame({ seconds, next, onDone }: { seconds: number; next: () => Question; onDone: (bonus: number) => void }) {
  const left = useCountdown(seconds)
  const [question, setQuestion] = useState(next)
  const [answered, setAnswered] = useState(0)
  const [right, setRight] = useState(0)
  const [last, setLast] = useState<string | null>(null)
  const over = left <= 0 || answered >= QUIZ_LENGTH

  useEffect(() => {
    if (over) onDone(right)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over])

  function answer(option: string) {
    if (over) return
    const ok = option === question.answer
    if (ok) setRight((n) => n + 1)
    setLast(ok ? 'Right!' : `Wrong. The answer was ${question.answer}.`)
    setAnswered((n) => n + 1)
    setQuestion(next())
  }

  return (
    <div className="minigame">
      <p className="muted">
        {Math.ceil(left)}s left · question {Math.min(answered + 1, QUIZ_LENGTH)} of {QUIZ_LENGTH} · right {right}
      </p>
      <p className="prompt">{question.prompt}</p>
      <div className="row">
        {question.options.map((o) => (
          <button key={o} className="big" onClick={() => answer(o)}>
            {o}
          </button>
        ))}
      </div>
      <p className="muted small">{last ?? ' '}</p>
    </div>
  )
}
