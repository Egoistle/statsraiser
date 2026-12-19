import { club, heirloom, incomeClass, trait } from '../game/data'
import { heirloomEffect } from '../game/heirlooms'
import { CAST, canDate, castName, romanceWith, storyProgress } from '../game/romance'
import { allowance } from '../game/school'
import { STAT_GROUPS, PASSION_LABELS, STAT_MAX, statLabel } from '../game/stats'
import type { Run, StatId } from '../game/types'

/** Shows the child's stats, caps and meters. */
export function StatsPanel({ run }: { run: Run }) {
  const { meters } = run
  const school = run.stage !== 'early'
  return (
    <aside className="panel">
      <h2>
        {run.child.givenName} {run.child.familyName}
      </h2>
      <p className="muted">
        Generation {run.generation} · Age {run.age} · {run.child.gender} · {incomeClass(run.incomeClass).name} income
        {run.passion && <> · loves {PASSION_LABELS[run.passion]}</>}
        {run.sparkPassion && <> · spark: {PASSION_LABELS[run.sparkPassion]}</>}
      </p>

      {STAT_GROUPS.map((group) => (
        <section key={group.name}>
          <h3>{group.name}</h3>
          <table>
            <tbody>
              {group.stats.map(({ id, label }) => (
                <tr key={id} title={`Talent cap ${run.caps[id]}`}>
                  <td>{label}</td>
                  <td className="num">
                    {Math.floor(run.stats[id])}
                    <span className="cap">/{run.caps[id]}</span>
                  </td>
                  <td className="bar">
                    <meter min={0} max={STAT_MAX} value={run.stats[id]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}

      <h3>Meters</h3>
      <table>
        <tbody>
          <tr>
            <td>Energy</td>
            <td className="num">{meters.energy} / 20</td>
          </tr>
          <tr className={meters.stress > 70 ? 'warn' : ''}>
            <td>Stress</td>
            <td className="num">{Math.round(meters.stress)}</td>
          </tr>
          <tr>
            <td>Mood</td>
            <td className="num">{meters.mood > 0 ? `+${meters.mood}` : meters.mood}</td>
          </tr>
          <tr>
            <td>Money</td>
            <td className="num">¥{meters.money.toLocaleString()}</td>
          </tr>
          {school && (
            <tr>
              <td>Allowance</td>
              <td className="num">¥{allowance(run).toLocaleString()}/mo</td>
            </tr>
          )}
          <tr>
            <td>Popularity</td>
            <td className="num">{Math.round(meters.popularity)}</td>
          </tr>
          <tr>
            <td>Parent favor</td>
            <td className="num">{Math.round(run.parentFavor)}</td>
          </tr>
        </tbody>
      </table>

      {canDate(run) && (
        <>
          <h3>Romance</h3>
          <table>
            <tbody>
              {CAST.map((c) => (
                <tr key={c.id}>
                  <td>{c.givenName}</td>
                  <td className="num">{Math.floor(romanceWith(run, c.id))}</td>
                  <td className="bar">
                    <meter min={0} max={100} value={romanceWith(run, c.id)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {CAST.map((c) => {
            const seen = storyProgress(run, c)
            const next = c.story[seen]
            return (
              <details key={c.id} className="small blurb">
                <summary>About {c.givenName}</summary>
                <p>
                  <strong>{castName(c)}</strong> ({c.personality.toLowerCase()}
                  {c.club ? `, ${club(c.club).name} club` : ', no club'})
                </p>
                <p>{c.intro}</p>
                <p className="muted">
                  Strengths: {Object.entries(c.strengths).map(([id, v]) => `${statLabel(id as StatId)} ${v}`).join(', ')}
                  {c.trait && <>. Trait: {trait(c.trait).name}</>}
                </p>
                <p className="muted">
                  Story {seen} of {c.story.length}
                  {next ? `. Next at Romance ${next.at}.` : '. Complete.'}
                </p>
              </details>
            )
          })}
        </>
      )}

      {(run.club || run.parentPaid.includes('juku')) && (
        <p className="muted">
          {run.club && <>Club: {club(run.club).name}. </>}
          {run.parentPaid.includes('juku') && <>Goes to juku.</>}
        </p>
      )}
      {run.traits.length > 0 && (
        <>
          <h3>Traits</h3>
          <ul className="traits">
            {run.traits.map((id) => (
              <li key={id} title={trait(id).description}>
                {trait(id).name}: <span className="muted">{trait(id).description}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {run.heirlooms.length > 0 && (
        <>
          <h3>Heirlooms</h3>
          <ul className="traits">
            {run.heirlooms.map((id) => (
              <li key={id}>
                {heirloom(id).name}: <span className="muted">{heirloomEffect(heirloom(id))}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {run.scars.length > 0 && (
        <>
          <h3>Burnout scars</h3>
          <ul className="traits">
            {run.scars.map((s) => {
              const t = trait(s.id)
              return (
                <li key={s.id}>
                  {t.name}
                  {s.eased && ' (easing)'}: <span className="muted">{s.eased ? t.easedDescription : t.description}</span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </aside>
  )
}
