import { useEffect, useState } from 'react'
import type { Question } from './questions'
import { useCountdown } from './useCountdown'

/**
 * Answer as many questions as you can before time runs out.
 * Bonus = right answers minus wrong answers, 0 to 10.
 */
export function QuizGame({ seconds, next, onDone }: { seconds: number; next: () => Question; onDone: (bonus: number) => void }) {
  const left = useCountdown(seconds)
  const [question, setQuestion] = useState(next)
  const [right, setRight] = useState(0)
  const [wrong, setWrong] = useState(0)
  const [flash, setFlash] = useState<'right' | 'wrong' | null>(null)
  const bonus = Math.max(0, Math.min(10, right - wrong))

  useEffect(() => {
    if (left <= 0) onDone(bonus)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left <= 0])

  function answer(option: string) {
    if (left <= 0) return
    if (option === question.answer) setRight((n) => n + 1)
    else setWrong((n) => n + 1)
    setFlash(option === question.answer ? 'right' : 'wrong')
    setQuestion(next())
  }

  return (
    <div className="minigame">
      <p className="muted">
        {Math.ceil(left)}s left · right {right} · wrong {wrong} · bonus +{bonus}
      </p>
      <p className={`prompt ${flash ?? ''}`}>{question.prompt}</p>
      <div className="row">
        {question.options.map((o) => (
          <button key={o} className="big" onClick={() => answer(o)}>
            {o}
          </button>
        ))}
      </div>
    </div>
  )
}
