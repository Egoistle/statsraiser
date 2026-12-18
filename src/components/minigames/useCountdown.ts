import { useEffect, useState } from 'react'

/** Seconds left on a timer that starts when the minigame appears. */
export function useCountdown(seconds: number): number {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    const start = Date.now()
    const id = setInterval(() => {
      const remaining = Math.max(0, seconds - (Date.now() - start) / 1000)
      setLeft(remaining)
      if (remaining <= 0) clearInterval(id)
    }, 100)
    return () => clearInterval(id)
  }, [seconds])
  return left
}
