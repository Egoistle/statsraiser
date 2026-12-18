import type { MinigameId } from '../../game/types'
import { kanjiQuestion, labQuestion, sumQuestion, wordQuestion } from './questions'
import { QuizGame } from './QuizGame'
import { RhythmGame } from './RhythmGame'
import { TimelineGame } from './TimelineGame'
import { TimingGame } from './TimingGame'

/**
 * Pick the right minigame. `level` (1 to 3) makes sums harder in later stages;
 * `anxious` (Test anxiety) shortens the timer and narrows the targets.
 */
export function Minigame({ id, level, anxious, onDone }: { id: MinigameId; level: number; anxious: boolean; onDone: (bonus: number) => void }) {
  const seconds = anxious ? 30 : 45
  switch (id) {
    case 'kanji':
      return <QuizGame seconds={seconds} next={kanjiQuestion} onDone={onDone} />
    case 'sums':
      return <QuizGame seconds={seconds} next={() => sumQuestion(level)} onDone={onDone} />
    case 'words':
      return <QuizGame seconds={seconds} next={wordQuestion} onDone={onDone} />
    case 'lab':
      return <QuizGame seconds={seconds} next={() => labQuestion(level)} onDone={onDone} />
    case 'timeline':
      return <TimelineGame seconds={seconds - 15} onDone={onDone} />
    case 'timing':
      return <TimingGame hard={anxious} onDone={onDone} />
    case 'rhythm':
      return <RhythmGame hard={anxious} onDone={onDone} />
  }
}
