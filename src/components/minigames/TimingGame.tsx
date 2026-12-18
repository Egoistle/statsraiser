import { useEffect, useRef, useState } from 'react'

const TRIES = 5

/** Timing bar (sports tournaments): stop the moving marker inside the target zone. 2 points per hit. */
export function TimingGame({ hard, onDone }: { hard: boolean; onDone: (bonus: number) => void }) {
  const [pos, setPos] = useState(0)
  const [tries, setTries] = useState(0)
  const [hits, setHits] = useState(0)
  const [zone, setZone] = useState(() => newZone(hard))
  const start = useRef(0)
  const done = tries >= TRIES

  useEffect(() => {
    if (done) {
      onDone(hits * 2)
      return
    }
    if (!start.current) start.current = Date.now()
    let frame = 0
    const tick = () => {
      const t = (Date.now() - start.current) / 1000
      const speed = 0.9 + tries * 0.15
      setPos(Math.abs(((t * speed) % 2) - 1) * 100)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, tries])

  function stop() {
    if (done) return
    if (pos >= zone[0] && pos <= zone[1]) setHits((h) => h + 1)
    setTries((t) => t + 1)
    setZone(newZone(hard))
  }

  return (
    <div className="minigame">
      <p className="muted">
        Try {Math.min(tries + 1, TRIES)} of {TRIES} · hits {hits} · bonus +{hits * 2}
      </p>
      <div className="timing-bar" onClick={stop}>
        <div className="zone" style={{ left: `${zone[0]}%`, width: `${zone[1] - zone[0]}%` }} />
        <div className="marker" style={{ left: `${pos}%` }} />
      </div>
      <button className="big primary" onClick={stop}>
        Stop!
      </button>
    </div>
  )
}

function newZone(hard: boolean): [number, number] {
  const width = hard ? 10 : 16
  const left = 5 + Math.random() * (90 - width)
  return [left, left + width]
}
