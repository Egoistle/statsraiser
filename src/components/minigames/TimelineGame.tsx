import { useEffect, useState } from 'react'
import { timelineRound } from './questions'
import { useCountdown } from './useCountdown'

const ROUNDS = 3

/** Timeline (Social studies): click four events from oldest to newest. Each correct round is worth about 3 points. */
export function TimelineGame({ seconds, onDone }: { seconds: number; onDone: (bonus: number) => void }) {
  const left = useCountdown(seconds)
  const [round, setRound] = useState(0)
  const [events, setEvents] = useState(timelineRound)
  const [clicked, setClicked] = useState<number[]>([])
  const [wins, setWins] = useState(0)
  const over = left <= 0 || round >= ROUNDS
  const bonus = Math.round((wins * 10) / ROUNDS)

  useEffect(() => {
    if (over) onDone(bonus)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over])

  const order = [...events].sort((a, b) => a.year - b.year)

  function click(year: number) {
    if (over) return
    const expected = order[clicked.length].year
    if (year !== expected) return nextRound(false)
    const now = [...clicked, year]
    if (now.length === events.length) nextRound(true)
    else setClicked(now)
  }

  function nextRound(won: boolean) {
    if (won) setWins((w) => w + 1)
    setRound((r) => r + 1)
    setEvents(timelineRound())
    setClicked([])
  }

  return (
    <div className="minigame">
      <p className="muted">
        {Math.ceil(left)}s left · round {Math.min(round + 1, ROUNDS)} of {ROUNDS} · bonus +{bonus}
      </p>
      <p className="prompt">Click from oldest to newest. A wrong click ends the round.</p>
      <div className="choices-col">
        {events.map((e) => (
          <button key={e.event} disabled={clicked.includes(e.year)} onClick={() => click(e.year)}>
            {clicked.includes(e.year) ? `${clicked.indexOf(e.year) + 1}. ` : ''}
            {e.event}
          </button>
        ))}
      </div>
    </div>
  )
}
