import { STAT_GROUPS, PASSION_LABELS } from '../game/stats'
import type { Run } from '../game/types'

/** Shows the child's stats, caps and meters. */
export function StatsPanel({ run }: { run: Run }) {
  const { meters } = run
  return (
    <aside className="panel">
      <h2>
        {run.child.givenName} {run.child.familyName}
      </h2>
      <p className="muted">
        Age {run.age} · {run.child.gender}
        {run.passion && <> · loves {PASSION_LABELS[run.passion]}</>}
        {run.sparkPassion && <> · spark: {PASSION_LABELS[run.sparkPassion]}</>}
      </p>

      {STAT_GROUPS.map((group) => (
        <section key={group.name}>
          <h3>{group.name}</h3>
          <table>
            <tbody>
              {group.stats.map(({ id, label }) => (
                <tr key={id}>
                  <td>{label}</td>
                  <td className="num">{run.stats[id]}</td>
                  <td className="bar">
                    <meter min={0} max={999} value={run.stats[id]} />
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
          <tr><td>Energy</td><td className="num">{meters.energy}</td></tr>
          <tr><td>Stress</td><td className="num">{meters.stress}</td></tr>
          <tr><td>Mood</td><td className="num">{meters.mood}</td></tr>
          <tr><td>Money</td><td className="num">¥{meters.money.toLocaleString()}</td></tr>
          <tr><td>Popularity</td><td className="num">{meters.popularity}</td></tr>
        </tbody>
      </table>
    </aside>
  )
}
