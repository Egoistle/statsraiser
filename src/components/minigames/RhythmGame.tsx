import { useEffect, useState } from 'react'

const BEATS = 8
const INTERVAL = 750
const LEAD_IN = 3

/** Rhythm (brass band, light music): tap on each beat. Up to 1.25 points per beat. */
export function RhythmGame({ hard, onDone }: { hard: boolean; onDone: (bonus: number) => void }) {
  const [start] = useState(() => Date.now())
  const [now, setNow] = useState(start)
  const [score, setScore] = useState(0)
  const [taps, setTaps] = useState<number[]>([])
  const [feedback, setFeedback] = useState('')
  const elapsed = now - start
  const beat = Math.floor(elapsed / INTERVAL) - LEAD_IN
  const done = beat >= BEATS
  const bonus = Math.min(10, Math.round(score))

  useEffect(() => {
    if (done) {
      onDone(bonus)
      return
    }
    const id = setInterval(() => setNow(Date.now()), 30)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])

  function tap() {
    if (done) return
    const t = Date.now() - start
    const nearest = Math.round(t / INTERVAL)
    const index = nearest - LEAD_IN
    if (index < 0 || index >= BEATS || taps.includes(index)) return setFeedback('Miss')
    const off = Math.abs(t - nearest * INTERVAL)
    const good = hard ? 90 : 120
    const ok = hard ? 170 : 220
    setTaps([...taps, index])
    if (off <= good) {
      setScore((s) => s + 1.25)
      setFeedback('Great!')
    } else if (off <= ok) {
      setScore((s) => s + 0.6)
      setFeedback('OK')
    } else setFeedback('Miss')
  }

  const lit = elapsed % INTERVAL < 150
  return (
    <div className="minigame">
      <p className="muted">
        {beat < 0 ? `Get ready... ${-beat}` : `Beat ${Math.min(beat + 1, BEATS)} of ${BEATS}`} · bonus +{bonus}
      </p>
      <div className={`beat ${lit ? 'lit' : ''}`} />
      <p className="prompt">{feedback || 'Tap when the circle flashes'}</p>
      <button className="big primary" onClick={tap}>
        Tap
      </button>
    </div>
  )
}
