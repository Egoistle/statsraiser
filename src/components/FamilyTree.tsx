import { statLabel } from '../game/stats'
import type { Family } from '../game/types'

/** Every finished generation: the long-term record of play. */
export function FamilyTree({ family }: { family: Family }) {
  if (family.generations.length === 0) return null
  return (
    <section className="tree">
      <h3>The {family.familyName} family tree</h3>
      <table className="list">
        <thead>
          <tr>
            <th>Gen</th>
            <th>Name</th>
            <th>University</th>
            <th>Career</th>
            <th>Best stat</th>
            <th>Partner</th>
            <th>Score</th>
          </tr>
        </thead>
        <tbody>
          {family.generations.map((g) => (
            <tr key={g.generation}>
              <td>{g.generation}</td>
              <td>
                {g.name}
                {g.adopted && <span className="muted small"> (adopted)</span>}
              </td>
              <td>{g.university ? `${g.university}, ${g.major} (${g.tier})` : `Vocational (${g.tier})`}</td>
              <td>
                {g.career} <span className="muted small">¥{g.income.toLocaleString()}</span>
              </td>
              <td>{statLabel(g.bestStat)}</td>
              <td>{g.partner}</td>
              <td className="num">{g.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">
        Family reputation: {family.reputation}
        {family.heirloomStorage.length > 0 && ` · ${family.heirloomStorage.length} heirloom(s) in storage`}
      </p>
    </section>
  )
}
