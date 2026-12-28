import { useState } from 'react'
import type { Build } from '../types'
import { NODE, TREE_OF, skillIconUrl } from '../data'
import { initials } from '../logic/text'

interface Props {
  build: Build
  onSwap: (from: number, to: number) => void
  onClear: (slot: number) => void
  onAuto: () => void
  onHover: (id: string | null) => void
  onFocus: (id: string) => void
}

export function ActionBar({ build, onSwap, onClear, onAuto, onHover, onFocus }: Props) {
  const [drag, setDrag] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  return (
    <div className="actionbar">
      <div className="slots">
        {build.slots.map((id, i) => {
          const n = id ? NODE.get(id) : null
          return (
            <div
              key={i}
              className={`slot ${n ? 'filled' : ''} ${over === i ? 'over' : ''}`}
              draggable={!!n}
              onDragStart={(e) => {
                setDrag(i)
                e.dataTransfer.effectAllowed = 'move'
              }}
              onDragEnd={() => {
                setDrag(null)
                setOver(null)
              }}
              onDragOver={(e) => {
                if (drag === null) return
                e.preventDefault()
                setOver(i)
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                e.preventDefault()
                if (drag !== null && drag !== i) onSwap(drag, i)
                setDrag(null)
                setOver(null)
              }}
              onMouseEnter={() => n && onHover(n.id)}
              onMouseLeave={() => onHover(null)}
              onClick={() => n && onFocus(n.id)}
              title={n ? `${n.name} (${TREE_OF.get(n.id)!.name}). Drag to reorder.` : `Slot ${i + 1} empty`}
            >
              <span className="frame">
                <svg viewBox="0 0 72 72" aria-hidden="true">
                  <polygon points="36,3 69,36 36,69 3,36" />
                </svg>
                {n ? (
                  <>
                    <span className="ini">{initials(n.name)}</span>
                    <img src={skillIconUrl(n.id)} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />
                  </>
                ) : (
                  <span className="num">{i + 1}</span>
                )}
              </span>
              {n ? (
                <>
                  <span className="name">{n.name}</span>
                  <button
                    className="clear"
                    aria-label={`Remove ${n.name} from the slot`}
                    onClick={(e) => {
                      e.stopPropagation()
                      onClear(i)
                    }}
                  >
                    ×
                  </button>
                </>
              ) : null}
            </div>
          )
        })}
      </div>
      <button className="ghost" onClick={onAuto} title="Fill the quickbar with the selected active abilities, in tree order">
        Auto-arrange
      </button>
    </div>
  )
}
