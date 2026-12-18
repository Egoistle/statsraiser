import { useState } from 'react'
import { randomChild } from '../game/rules'
import type { ChildProfile, Gender } from '../game/types'

/** Pick the child's gender and given name, or roll them with Random. */
export function BirthScreen({ familyName, incomeName, onStart }: { familyName: string; incomeName: string; onStart: (c: ChildProfile) => void }) {
  const [gender, setGender] = useState<Gender>('girl')
  const [givenName, setGivenName] = useState('')

  function roll() {
    const c = randomChild(familyName, Math.random)
    setGender(c.gender)
    setGivenName(c.givenName)
  }

  return (
    <main className="card">
      <h1>A child is born</h1>
      <p>
        Welcome to the {familyName} family. Household income: {incomeName.toLowerCase()}.
      </p>
      <div className="row">
        <label>
          <input type="radio" checked={gender === 'girl'} onChange={() => setGender('girl')} /> Girl
        </label>
        <label>
          <input type="radio" checked={gender === 'boy'} onChange={() => setGender('boy')} /> Boy
        </label>
      </div>
      <div className="row">
        <input value={givenName} placeholder="Given name" onChange={(e) => setGivenName(e.target.value)} />
        <span>{familyName}</span>
        <button onClick={roll}>Random</button>
      </div>
      <button
        className="primary"
        disabled={givenName.trim() === ''}
        onClick={() => onStart({ gender, givenName: givenName.trim(), familyName })}
      >
        Start
      </button>
    </main>
  )
}
