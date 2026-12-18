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

/** Lab sort (Science): put an item in the right group. */
export function labQuestion(): Question {
  const item = data.lab[Math.floor(Math.random() * data.lab.length)]
  return { prompt: `Sort it: ${item.item}`, options: ['Animal', 'Plant', 'Mineral', 'Fungus'], answer: item.group }
}

/** Quick sums (Math): harder numbers in later stages. */
export function sumQuestion(level: number): Question {
  const r = (max: number) => 1 + Math.floor(Math.random() * max)
  let a = r(10 * level)
  let b = r(10 * level)
  const op = level === 1 ? (Math.random() < 0.5 ? '+' : '−') : ['+', '−', '×'][Math.floor(Math.random() * 3)]
  if (op === '×') {
    a = r(level === 2 ? 9 : 15)
    b = r(level === 2 ? 9 : 12)
  }
  if (op === '−' && b > a) [a, b] = [b, a]
  const value = op === '+' ? a + b : op === '−' ? a - b : a * b
  const near = new Set<number>([value])
  while (near.size < 4) near.add(Math.max(0, value + Math.floor(Math.random() * 11) - 5))
  return { prompt: `${a} ${op} ${b} = ?`, options: shuffle([...near].map(String)), answer: String(value) }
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
