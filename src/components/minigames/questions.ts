// Question makers for the multiple-choice minigames.
import data from '../../data/minigames.json'
import type { MinigameId } from '../../game/types'

export const MINIGAME_NAMES: Record<MinigameId, string> = {
  kanji: 'Kanji',
  sums: 'Quick sums',
  words: 'Word match',
  lab: 'Lab sort',
  timeline: 'Timeline',
  timing: 'Timing bar',
  rhythm: 'Rhythm',
}

export interface Question {
  prompt: string
  options: string[]
  answer: string
}

function shuffle<T>(list: T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function choices(answer: string, pool: string[], count = 4): string[] {
  const wrong = shuffle(pool.filter((p) => p !== answer)).slice(0, count - 1)
  return shuffle([answer, ...wrong])
}

/** Kanji writing (Japanese): pick the kanji for a meaning. */
export function kanjiQuestion(): Question {
  const item = data.kanji[Math.floor(Math.random() * data.kanji.length)]
  return { prompt: `Which kanji means "${item.meaning}" (${item.reading})?`, options: choices(item.kanji, data.kanji.map((k) => k.kanji)), answer: item.kanji }
}

/** Word match (English): match an English word to its Japanese meaning. */
export function wordQuestion(): Question {
  const item = data.words[Math.floor(Math.random() * data.words.length)]
  return { prompt: `"${item.en}" in Japanese is...`, options: choices(item.ja, data.words.map((w) => w.ja)), answer: item.ja }
}

/** Lab sort (Science): sort items in elementary; from middle school, science facts are mixed in and get harder. */
export function labQuestion(level: number): Question {
  const facts = data.scienceFacts.filter((f) => f.level <= level)
  if (level > 1 && Math.random() < (level === 2 ? 0.6 : 0.85)) {
    const f = facts[Math.floor(Math.random() * facts.length)]
    return { prompt: f.q, options: shuffle([f.a, ...f.wrong]), answer: f.a }
  }
  const item = data.lab[Math.floor(Math.random() * data.lab.length)]
  return { prompt: `Sort it: ${item.item}`, options: ['Animal', 'Plant', 'Mineral', 'Fungus'], answer: item.group }
}

function numberOptions(value: number, spread: number): string[] {
  const near = new Set<number>([value])
  while (near.size < 4) {
    const off = Math.floor(Math.random() * (2 * spread + 1)) - spread
    if (off !== 0) near.add(value + off)
  }
  return shuffle([...near].map(String))
}

/** Quick sums (Math): two-digit sums in elementary, order of operations and negatives in middle school, algebra and squares in high school. */
export function sumQuestion(level: number): Question {
  const r = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1))
  const kind = Math.random()
  let prompt: string
  let value: number
  if (level === 1) {
    if (kind < 0.4) {
      const [a, b] = [r(12, 89), r(12, 89)]
      ;[prompt, value] = [`${a} + ${b} = ?`, a + b]
    } else if (kind < 0.7) {
      const [a, b] = [r(30, 99), r(11, 29)]
      ;[prompt, value] = [`${a} − ${b} = ?`, a - b]
    } else {
      const [a, b] = [r(3, 9), r(3, 9)]
      ;[prompt, value] = [`${a} × ${b} = ?`, a * b]
    }
  } else if (level === 2) {
    if (kind < 0.3) {
      const [a, b, c] = [r(2, 20), r(3, 9), r(3, 9)]
      ;[prompt, value] = [`${a} + ${b} × ${c} = ?`, a + b * c]
    } else if (kind < 0.55) {
      const [a, b] = [r(5, 30), r(20, 60)]
      ;[prompt, value] = [`${a} − ${b} = ?`, a - b]
    } else if (kind < 0.8) {
      const [b, q] = [r(3, 12), r(4, 15)]
      ;[prompt, value] = [`${b * q} ÷ ${b} = ?`, q]
    } else {
      const [a, b] = [r(12, 25), r(11, 19)]
      ;[prompt, value] = [`${a} × ${b} = ?`, a * b]
    }
  } else {
    if (kind < 0.35) {
      const [a, x, b] = [r(2, 9), r(-6, 12), r(1, 30)]
      ;[prompt, value] = [`${a}x + ${b} = ${a * x + b}. x = ?`, x]
    } else if (kind < 0.55) {
      const n = r(11, 25)
      ;[prompt, value] = [`${n}² = ?`, n * n]
    } else if (kind < 0.75) {
      const [p, n] = [[10, 15, 20, 25, 30, 40, 75][r(0, 6)], r(2, 24) * 20]
      ;[prompt, value] = [`${p}% of ${n} = ?`, (p * n) / 100]
    } else {
      const [a, b, c] = [r(-9, -2), r(3, 9), r(-12, 12)]
      ;[prompt, value] = [`(${a}) × ${b} − (${c}) = ?`, a * b - c]
    }
  }
  return { prompt, options: numberOptions(value, value > 50 || value < -50 ? 12 : 5), answer: String(value) }
}

/** Four history events to put in order (Social studies). */
export function timelineRound(): { event: string; year: number }[] {
  const picked: { event: string; year: number }[] = []
  for (const e of shuffle(data.timeline)) {
    if (picked.length === 4) break
    if (!picked.some((p) => Math.floor(p.year) === Math.floor(e.year))) picked.push(e)
  }
  return picked
}
