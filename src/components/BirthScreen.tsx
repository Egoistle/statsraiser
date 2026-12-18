import { useState } from 'react'
import { heirloom, trait } from '../game/data'
import { randomChild } from '../game/rules'
import type { ChildProfile, Family, Gender, NextChild } from '../game/types'
import { FamilyTree } from './FamilyTree'

interface Props {
  family: Family
  next: NextChild
  incomeName: string
  onStart: (c: ChildProfile) => void
}

/** Pick the child's gender and given name, or roll them with Random. */
export function BirthScreen({ family, next, incomeName, onStart }: Props) {
  const familyName = family.familyName
  const [gender, setGender] = useState<Gender>('girl')
  const [givenName, setGivenName] = useState('')

  function roll() {
    const c = randomChild(familyName, Math.random)
    setGender(c.gender)
    setGivenName(c.givenName)
  }

  return (
    <main className="card">
      <h1>{next.parents ? (next.adopted ? 'A child joins the family' : 'A child is born') : 'A child is born'}</h1>
      {next.parents ? (
        <p>
          Generation {next.generation} of the {familyName} family. {next.parents} {next.adopted ? 'adopt a child' : 'welcome a baby'}.
          Household income: {incomeName.toLowerCase()}.
        </p>
      ) : (
        <p>
          Welcome to the {familyName} family. Household income: {incomeName.toLowerCase()}.
        </p>
      )}
      {next.traits.length > 0 && <p className="small">Starting traits: {next.traits.map((t) => trait(t).name).join(', ')}.</p>}
      {next.heirlooms.length > 0 && <p className="small">Heirlooms: {next.heirlooms.map((h) => heirloom(h).name).join(', ')}.</p>}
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
      <FamilyTree family={family} />
    </main>
  )
}
