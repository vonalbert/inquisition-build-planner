import { useState } from 'react'
import type { Build } from '../types'
import { CLASS_LABEL } from '../data'
import { decodeBuild, encodeBuild } from '../logic/share'
import { totalPoints } from '../logic/build'

export interface Saved {
  id: string
  name: string
  /** Build in share format (see logic/share.ts). */
  encoded: string
  updated: number
}

const KEY = 'dai.saved'
const loadSaved = (): Saved[] => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Saved[]
    return list.filter((s) => s.encoded && decodeBuild(s.encoded))
  } catch {
    return []
  }
}
const store = (list: Saved[]) => localStorage.setItem(KEY, JSON.stringify(list))

interface Props {
  build: Build
  onLoad: (b: Build) => void
  notify: (msg: string) => void
}

export function BuildsMenu({ build, onLoad, notify }: Props) {
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<Saved[]>(loadSaved)

  const save = () => {
    const name = build.name || 'Untitled build'
    const existing = list.find((s) => s.name === name)
    const entry: Saved = { id: existing?.id ?? crypto.randomUUID(), name, encoded: encodeBuild(build), updated: Date.now() }
    const next = [entry, ...list.filter((s) => s.id !== entry.id)]
    store(next)
    setList(next)
    notify(existing ? `“${name}” updated` : `“${name}” saved`)
  }
  const remove = (id: string) => {
    const next = list.filter((s) => s.id !== id)
    store(next)
    setList(next)
  }

  return (
    <div className="menu">
      <button onClick={save} disabled={!build.cls} title="Save in this browser (overwrites a build with the same name)">
        Save
      </button>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        My builds ({list.length})
      </button>
      {open && (
        <div className="popover" onMouseLeave={() => setOpen(false)}>
          {list.length === 0 && <p className="muted">No saved builds yet.</p>}
          {list.map((s) => {
            const b = decodeBuild(s.encoded)
            return (
              <div key={s.id} className="saved">
                <button
                  className="load"
                  onClick={() => {
                    if (b) onLoad(b)
                    setOpen(false)
                  }}
                >
                  <strong>{s.name}</strong>
                  <small>
                    {b?.cls ? CLASS_LABEL[b.cls] : '?'} · {b ? totalPoints(b) : 0} points · {new Date(s.updated).toLocaleDateString('en-GB')}
                  </small>
                </button>
                <button className="icon-btn" aria-label={`Delete ${s.name}`} onClick={() => remove(s.id)}>
                  🗑
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
