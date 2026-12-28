import type { Build, SkillNode } from '../types'
import { NODE, TREE_OF, WEAPON_LABEL, isFocus, skillIconUrl, weaponReq } from '../data'
import { SLOT_COUNT, planSelect, upgradesOf } from '../logic/build'
import { label, sentence, value } from '../logic/text'

interface Props {
  node: SkillNode | null
  build: Build
  onToggle: (id: string) => void
  onAssign: (id: string, slot: number) => void
  onFocus: (id: string) => void
  /** Mobile: render as a dismissible bottom sheet. */
  sheet?: boolean
  onClose?: () => void
}

const TYPE: Record<SkillNode['type'], string> = { active: 'Active', passive: 'Passive', upgrade: 'Upgrade' }

function Num({ text }: { text: string }) {
  const parts = text.split(/([-+]?\d[\d,]*\.?\d*%?)/)
  return <>{parts.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))}</>
}

export function SkillDetail({ node, build, onToggle, onAssign, onFocus, sheet = false, onClose }: Props) {
  if (!node && sheet) return null
  if (!node) {
    return (
      <aside className="detail empty">
        <p>Hover a skill to see its details. Click to pick or remove it.</p>
        <ul className="legend">
          <li><span className="dot active" /> Active</li>
          <li><span className="dot passive" /> Passive</li>
          <li><span className="dot upgrade" /> Upgrade</li>
          <li><span className="dot selected" /> Selected</li>
        </ul>
      </aside>
    )
  }
  const tree = TREE_OF.get(node.id)!
  const selected = build.selected.includes(node.id)
  const plan = selected ? null : planSelect(build, node.id)
  const reason = plan && 'reason' in plan ? plan.reason : null
  const extra = plan && 'path' in plan ? plan.path.filter((p) => p !== node.id) : []
  const req = weaponReq(node)
  const ups = node.type === 'active' ? upgradesOf(node.id) : []
  const slot = build.slots.indexOf(node.id)

  return (
    <aside className={`detail ${sheet ? 'sheet' : ''}`}>
      {sheet && (
        <button className="sheet-close" aria-label="Close details" onClick={onClose}>
          ×
        </button>
      )}
      <header className="detail-head">
        <img
          key={node.id}
          className={`detail-icon ${node.type}`}
          src={skillIconUrl(node.id)}
          alt=""
          onError={(e) => (e.currentTarget.style.display = 'none')}
        />
        <div>
        <div className="kicker">
          {tree.name} · {TYPE[node.type]}
          {isFocus(node) && <span className="badge focus">Focus</span>}
          {req && <span className="badge">{WEAPON_LABEL[req]}</span>}
        </div>
        <h2>{node.name}</h2>
        {node.type === 'upgrade' && (
          <button className="link" onClick={() => onFocus(node.parent)}>
            ← {NODE.get(node.parent)!.name}
          </button>
        )}
        </div>
      </header>
      <p className="desc">{sentence(node.description)}</p>
      {node.stats.length > 0 && (
        <dl className="stats">
          {node.stats.map((s, i) =>
            s.kind === 'spacer' ? (
              <div key={i} className="spacer" />
            ) : s.kind === 'note' ? (
              <div key={i} className="note">{sentence(s.text)}</div>
            ) : (
              <div key={i} className="row">
                <dt>{label(s.label)}</dt>
                <dd><Num text={value(s.value)} /></dd>
              </div>
            ),
          )}
        </dl>
      )}
      {node.post && <p className="post">{sentence(node.post)}</p>}

      <div className="actions">
        <button className={selected ? 'danger' : 'primary'} disabled={!!reason} onClick={() => onToggle(node.id)}>
          {selected ? 'Remove' : 'Select'}
        </button>
        {reason && <span className="reason">{reason}</span>}
        {extra.length > 0 && (
          <span className="also">Also picks {extra.map((p) => NODE.get(p)!.name).join(', ')}</span>
        )}
      </div>

      {ups.length > 0 && (
        <section className="ups">
          <h3>Upgrades <small>(pick one)</small></h3>
          {ups.map((u) => {
            const un = NODE.get(u)!
            const on = build.selected.includes(u)
            const up = on ? null : planSelect(build, u)
            const r = up && 'reason' in up ? up.reason : null
            return (
              <label key={u} className={`up ${on ? 'on' : ''} ${r ? 'locked' : ''}`} title={r ?? ''}>
                <input type="checkbox" className="sr-only" checked={on} disabled={!!r} onChange={() => onToggle(u)} />
                <span className="up-icon" aria-hidden="true">
                  <img src={skillIconUrl(node.id)} alt="" />
                </span>
                <span>
                  <strong>{un.name}</strong>
                  <small>{sentence(un.description)}</small>
                </span>
              </label>
            )
          })}
        </section>
      )}

      {node.type === 'active' && selected && (
        <section className="assign">
          <h3>Quickbar slot</h3>
          <div className="mini-slots">
            {Array.from({ length: SLOT_COUNT }, (_, i) => (
              <button key={i} className={slot === i ? 'on' : build.slots[i] ? 'taken' : ''} onClick={() => onAssign(node.id, i)}
                title={build.slots[i] ? `Replaces ${NODE.get(build.slots[i]!)!.name}` : 'Empty'}>
                {i + 1}
              </button>
            ))}
          </div>
        </section>
      )}
    </aside>
  )
}
