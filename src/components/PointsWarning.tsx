import { HARD_CAP, LEVEL_CAP } from '../logic/build'

/** Shown above the trees when the build spends more points than a level-27 Inquisitor normally has. */
export function PointsWarning({ points }: { points: number }) {
  if (points <= LEVEL_CAP) return null
  const exploit = points > HARD_CAP
  const extra = points - LEVEL_CAP
  return (
    <div className={`points-warning ${exploit ? 'exploit' : ''}`} role="status">
      <p>
        {exploit ? (
          <>
            <strong>{points} points is not realistic.</strong> Even with every known bonus an Inquisitor tops out around{' '}
            {HARD_CAP} points: past that you are in exploit, mod or save-editing territory.
          </>
        ) : (
          <>
            <strong>Over the level cap.</strong> The level cap is {LEVEL_CAP} and this build uses {extra} point
            {extra === 1 ? '' : 's'} more. That is possible, but only with bonus points.
          </>
        )}
      </p>
      <details>
        <summary>Where do extra points come from?</summary>
        <ul>
          <li>
            <strong>Levelling:</strong> one ability point per level, up to the level cap of {LEVEL_CAP} (in practice you
            need the DLCs to get that far).
          </li>
          <li>
            <strong>Human Inquisitor:</strong> humans get one bonus ability point.
          </li>
          <li>
            <strong>Amulets of Power:</strong> each one grants one point and is used up. Two of them can be found for the
            Inquisitor; several others were removed from the game in Patch 5.
          </li>
          <li>
            <strong>Exclusive Training:</strong> an Inquisition perk at the war table, one combat ability point for the
            Inquisitor only (requires 4 perks in its category).
          </li>
        </ul>
        <p className="muted">
          For reference, companions reach 30 to 31 points at level {LEVEL_CAP}. Adding every bonus, an Inquisitor ends up
          at about {HARD_CAP}. These figures come from fan wikis and are not confirmed in-game.
        </p>
      </details>
    </div>
  )
}
