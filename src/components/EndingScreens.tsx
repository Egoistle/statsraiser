import { useState } from 'react'
import { HEIRLOOM_REPUTATION_COST, MAJORS, UNIVERSITIES, UNIVERSITY_TIERS, heirloom, incomeClass, major, trait, university } from '../game/data'
import { HIGH_SCHOOL_TIER_NAMES } from '../game/exams'
import { RARITY_LABELS, canStore, heirloomEffect, heirloomPicks } from '../game/heirlooms'
import { autoHeirlooms, pickableHeirlooms, picksCost, passOn, reputationEarned, runScore, toFamilyStep } from '../game/inheritance'
import { LOOKING_FOR, adopts, proposalChance, propose, strengths } from '../game/marriage'
import { castMember } from '../game/romance'
import { statLabel } from '../game/stats'
import type { Family, Partner, Run } from '../game/types'
import {
  MAX_APPLICATIONS,
  acceptanceChance,
  applyToUniversities,
  awardPoints,
  careerName,
  careerOptions,
  chooseCareer,
  chooseUniversity,
  chooseVocational,
  commonTestTotal,
  hadRoninYear,
  incomeClassFor,
  startApplications,
  startRonin,
} from '../game/university'
import { FamilyTree } from './FamilyTree'

interface Props {
  run: Run
  family: Family
  onChange: (r: Run) => void
  onPassOn: (f: Family) => void
}

function pct(n: number): string {
  return `${Math.round(n * 100)}%`
}

function yen(n: number): string {
  return `¥${n.toLocaleString()}`
}

/** Everything after high school graduation, one step at a time. */
export function EndingScreen({ run, family, onChange, onPassOn }: Props) {
  switch (run.ending?.step) {
    case undefined:
      return <GraduatedScreen run={run} onNext={() => onChange(startApplications(run))} />
    case 'apply':
      return <ApplyScreen run={run} onChange={onChange} />
    case 'results':
      return <ResultsScreen run={run} onChange={onChange} />
    case 'career':
      return <CareerScreen run={run} onChange={onChange} />
    case 'marriage':
      return <MarriageScreen run={run} onChange={onChange} />
    case 'family':
      return <FamilyScreen run={run} family={family} onPassOn={onPassOn} />
  }
}

function GraduatedScreen({ run, onNext }: { run: Run; onNext: () => void }) {
  const ronin = hadRoninYear(run)
  return (
    <main className="card">
      <h1>
        {run.child.givenName} {ronin ? 'finishes the ronin year' : 'graduates from high school'}
      </h1>
      <ul>
        {run.highSchoolTier && <li>Went to {HIGH_SCHOOL_TIER_NAMES[run.highSchoolTier]}.</li>}
        <li>Common Test total: {commonTestTotal(run)} / 500.</li>
        <li>Club achievements: {run.achievements.length}</li>
        <li>Burnouts: {run.burnouts}</li>
      </ul>
      <p>Time to apply to universities. You can apply to {MAX_APPLICATIONS} university and major pairs.</p>
      <button className="primary" onClick={onNext}>
        Apply to universities
      </button>
    </main>
  )
}

type Pick = { universityId: string; majorId: string }

function ApplyScreen({ run, onChange }: { run: Run; onChange: (r: Run) => void }) {
  const [picks, setPicks] = useState<Pick[]>([])
  const [majorId, setMajorId] = useState(MAJORS[0].id)
  const total = commonTestTotal(run)
  const m = major(majorId)

  function toggle(p: Pick) {
    const has = picks.some((x) => x.universityId === p.universityId && x.majorId === p.majorId)
    if (has) setPicks(picks.filter((x) => !(x.universityId === p.universityId && x.majorId === p.majorId)))
    else if (picks.length < MAX_APPLICATIONS) setPicks([...picks, p])
  }

  return (
    <main className="card">
      <h1>University applications</h1>
      <p>
        Common Test total: <strong>{total} / 500</strong>. Each university has a minimum total. Above it, the chance depends on
        the major's stat against the university's target. Club achievements that used the major's stat add points.
      </p>
      <div className="row">
        <label>
          Major:{' '}
          <select value={majorId} onChange={(e) => setMajorId(e.target.value)}>
            {MAJORS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} ({statLabel(x.stat)})
              </option>
            ))}
          </select>
        </label>
        <span className="muted small">
          {statLabel(m.stat)} {Math.floor(run.stats[m.stat])}
          {awardPoints(run, m.stat) > 0 && ` + ${awardPoints(run, m.stat)} from achievements`}
        </span>
      </div>
      <table className="list">
        <thead>
          <tr>
            <th>University</th>
            <th>Tier</th>
            <th>Min total</th>
            <th>Target</th>
            <th>Chance</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {UNIVERSITIES.map((u) => {
            const tier = UNIVERSITY_TIERS[u.tier]
            const chance = acceptanceChance(run, u.id, majorId)
            const picked = picks.some((p) => p.universityId === u.id && p.majorId === majorId)
            return (
              <tr key={u.id} className={total < tier.minTotal ? 'muted' : ''}>
                <td>{u.name}</td>
                <td>{u.tier}</td>
                <td className="num">{tier.minTotal}</td>
                <td className="num">{tier.target}</td>
                <td className="num">{pct(chance)}</td>
                <td>
                  <button onClick={() => toggle({ universityId: u.id, majorId })} disabled={!picked && picks.length >= MAX_APPLICATIONS}>
                    {picked ? 'Remove' : 'Apply'}
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <h3>
        Your applications ({picks.length} / {MAX_APPLICATIONS})
      </h3>
      {picks.length === 0 ? (
        <p className="muted">None yet. Pick a major, then press Apply next to a university.</p>
      ) : (
        <ul>
          {picks.map((p) => (
            <li key={p.universityId + p.majorId}>
              {university(p.universityId).name}, {major(p.majorId).name}: {pct(acceptanceChance(run, p.universityId, p.majorId))}{' '}
              <button className="small" onClick={() => toggle(p)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">If no university accepts, {run.child.givenName} can take {hadRoninYear(run) ? 'the vocational route' : 'a ronin year or the vocational route'}.</p>
      <button className="primary" disabled={picks.length === 0} onClick={() => onChange(applyToUniversities(run, picks, Math.random))}>
        Send applications
      </button>
    </main>
  )
}

function ResultsScreen({ run, onChange }: { run: Run; onChange: (r: Run) => void }) {
  const apps = run.ending!.applications
  const anyAccepted = apps.some((a) => a.accepted)
  return (
    <main className="card">
      <h1>Results day</h1>
      <ul className="choices">
        {apps.map((a, i) => (
          <li key={i} className="row">
            <span>
              {university(a.universityId).name}, {major(a.majorId).name} ({pct(a.chance)}):{' '}
              <strong className={a.accepted ? '' : 'warn'}>{a.accepted ? 'Accepted!' : 'Not accepted'}</strong>
            </span>
            {a.accepted && (
              <button className="primary" onClick={() => onChange(chooseUniversity(run, i))}>
                Enroll here
              </button>
            )}
          </li>
        ))}
      </ul>
      {!anyAccepted && <p>No university said yes this time.</p>}
      <div className="choices-col">
        {!anyAccepted && !hadRoninYear(run) && (
          <button onClick={() => onChange(startRonin(run))}>Take a ronin year: study at a yobiko and retake the Common Test (high Stress)</button>
        )}
        <button onClick={() => onChange(chooseVocational(run))}>
          {anyAccepted ? 'Skip university' : 'Go'} to vocational school or work (tier D; good pay if Sports, Arts or Creativity is high)
        </button>
      </div>
    </main>
  )
}

function CareerScreen({ run, onChange }: { run: Run; onChange: (r: Run) => void }) {
  const e = run.ending!
  const options = careerOptions(run)
  return (
    <main className="card">
      <h1>Choose a career</h1>
      <p>
        {e.university
          ? `${run.child.givenName} studies ${major(e.university.majorId).name} at ${university(e.university.universityId).name} (tier ${e.tier}).`
          : `${run.child.givenName} goes to vocational school.`}{' '}
        The career sets the family's income for the next child.
      </p>
      <table className="list">
        <thead>
          <tr>
            <th>Career</th>
            <th>Monthly income</th>
            <th>Next child's household</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {options.map((o) => (
            <tr key={o.id} className={o.open ? '' : 'muted'}>
              <td>
                {o.name} {o.note && <span className="muted small">({o.note})</span>}
              </td>
              <td className="num">{yen(o.income)}</td>
              <td>{incomeClass(incomeClassFor(o.income)).name}</td>
              <td>
                <button disabled={!o.open} onClick={() => onChange(chooseCareer(run, o.id, Math.random))}>
                  Choose
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  )
}

function PartnerCard({ p, chance }: { p: Partner; chance?: number }) {
  return (
    <div className="partner">
      <strong>{p.name}</strong> <span className="muted">({p.gender === 'girl' ? 'woman' : 'man'})</span>
      {p.castId && (
        <div className="small">
          {castMember(p.castId).personality}, from high school · Romance {p.romance ?? 0}
        </div>
      )}
      {p.lookingFor && (
        <div className="small">
          Looking for: {LOOKING_FOR[p.lookingFor].name} (cares about {LOOKING_FOR[p.lookingFor].weighs})
        </div>
      )}
      <div className="small">
        Strengths: {strengths(p).map((s) => `${statLabel(s)} ${p.caps[s]}`).join(', ')}
      </div>
      {p.trait && <div className="small">Trait: {trait(p.trait).name}</div>}
      {chance !== undefined && <div className="small">Chance of yes: {pct(chance)}</div>}
    </div>
  )
}

function MarriageScreen({ run, onChange }: { run: Run; onChange: (r: Run) => void }) {
  const e = run.ending!
  const name = run.child.givenName
  if (e.proposal && e.partner) {
    const asked = e.candidates[e.proposal.index]
    return (
      <main className="card">
        <h1>{e.proposal.accepted ? 'They said yes!' : 'They said no'}</h1>
        {e.proposal.accepted ? (
          <p>
            {name} and {e.partner.name} get married.
          </p>
        ) : (
          <p>
            {asked.name} turns {name} down. {name}'s parents arrange an omiai, and {name} marries {e.partner.name}.
          </p>
        )}
        <PartnerCard p={e.partner} />
        <p>
          {adopts(run, e.partner)
            ? `${name} and ${e.partner.name.split(' ')[0]} will adopt a child, who inherits everything as a birth child would.`
            : `${name} and ${e.partner.name.split(' ')[0]} will have a child.`}
        </p>
        <button className="primary" onClick={() => onChange(toFamilyStep(run, Math.random))}>
          Continue
        </button>
      </main>
    )
  }
  return (
    <main className="card">
      <h1>Marriage</h1>
      <p>
        {name} can propose to one person. If they say no, {name}'s parents arrange a marriage (omiai), so the family line always
        continues. Someone from high school says yes with a chance equal to their Romance. Other partners with high Talent caps pass
        more on to the next child, but they are pickier. Same-sex couples adopt.
      </p>
      <div className="partners">
        {e.candidates.map((p, i) => (
          <div key={i}>
            <PartnerCard p={p} chance={proposalChance(run, p)} />
            <button onClick={() => onChange(propose(run, i, Math.random))}>Propose</button>
          </div>
        ))}
      </div>
    </main>
  )
}

function FamilyScreen({ run, family, onPassOn }: { run: Run; family: Family; onPassOn: (f: Family) => void }) {
  const e = run.ending!
  const generation = run.generation + 1
  const { free, bought } = heirloomPicks(generation)
  const auto = autoHeirlooms(run)
  const pickable = pickableHeirlooms(run, family)
  const [picks, setPicks] = useState<string[]>([])
  const earned = reputationEarned(run)
  const reputation = family.reputation + earned
  const cost = picksCost(generation, picks.length)
  const maxPicks = free + bought

  function toggle(id: string) {
    if (picks.includes(id)) setPicks(picks.filter((x) => x !== id))
    else if (picks.length < maxPicks && picksCost(generation, picks.length + 1) <= reputation) setPicks([...picks, id])
  }

  const partner = e.partner!
  return (
    <main className="card">
      <h1>The next generation</h1>
      <p>
        {run.child.givenName} ({careerName(e.career)}, {yen(e.income)} a month) and {partner.name} start a family. Run score:{' '}
        <strong>{runScore(run)}</strong>, which earns <strong>{earned}</strong> family reputation (now {reputation}).
      </p>
      <h3>What carries down</h3>
      <ul>
        <li>Talent caps: the average of {run.child.givenName}'s and {partner.name.split(' ')[0]}'s caps, then −10% to +15% per stat.</li>
        <li>Traits: one from each parent at 50% each, plus one random.</li>
        <li>Household income: {incomeClass(incomeClassFor(e.income)).name}.</li>
        <li>Family reputation and heirlooms (below).</li>
      </ul>

      <h3>Heirlooms</h3>
      {auto.length > 0 ? (
        <>
          <p className="small">These pass down on their own:</p>
          <ul className="small">
            {auto.map((id) => (
              <li key={id}>
                {heirloom(id).name} ({RARITY_LABELS[heirloom(id).rarity]}): {heirloomEffect(heirloom(id))}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="muted small">No heirlooms yet. They are very rare finds during school years.</p>
      )}
      {maxPicks > 0 && pickable.length > 0 && (
        <>
          <p className="small">
            Generation {generation} picks: {free} free{bought > 0 && ` + ${bought} bought for ${HEIRLOOM_REPUTATION_COST} reputation`}. Picked {picks.length} /{' '}
            {maxPicks}
            {cost > 0 && `, costs ${cost} reputation`}.
          </p>
          <ul className="choices">
            {pickable.map((id) => {
              const h = heirloom(id)
              const stored = !run.heirlooms.includes(id)
              return (
                <li key={id}>
                  <label>
                    <input type="checkbox" checked={picks.includes(id)} onChange={() => toggle(id)} /> {h.name} ({RARITY_LABELS[h.rarity]}
                    {stored && ', from storage'}): {heirloomEffect(h)}
                    {!picks.includes(id) && <span className="muted small"> {canStore(id) ? 'goes to storage if not picked' : 'lost if not picked'}</span>}
                  </label>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {maxPicks === 0 && pickable.length > 0 && <p className="muted small">No picks this generation, so other heirlooms are stored (rare, legendary) or lost.</p>}

      <button className="primary" onClick={() => onPassOn(passOn(family, run, picks, Math.random))}>
        Raise the next child
      </button>

      <FamilyTree family={family} />
    </main>
  )
}
