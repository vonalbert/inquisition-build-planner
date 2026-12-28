import { useEffect, useMemo, useRef, useState } from 'react'
import type { Build, SkillNode } from '../types'
import { NODE, TREE_OF, TREES, skillIconUrl } from '../data'
import { Modal } from './Modal'

interface Props {
  build: Build
  /** Trees to search, in display order. */
  treeIds: string[]
  onPick: (id: string) => void
  onClose: () => void
}

interface Hit {
  node: SkillNode
  score: number
  /** Indices of the matched characters in the name, for highlighting. */
  marks: Set<number>
}

const TYPE = { active: 'Active', passive: 'Passive', upgrade: 'Upgrade' } as const

/**
 * Scores one search term against a name: lower is better, null = no match.
 * Prefix < word start < substring < fuzzy (characters in order, gaps allowed).
 */
function matchName(name: string, term: string): { score: number; marks: number[] } | null {
  const n = name.toLowerCase()
  const at = n.indexOf(term)
  const range = (i: number) => Array.from({ length: term.length }, (_, k) => i + k)
  if (at === 0) return { score: 0, marks: range(0) }
  const word = n.search(new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))
  if (word > 0) return { score: 1, marks: range(word) }
  if (at > 0) return { score: 2, marks: range(at) }
  const marks: number[] = []
  let j = 0
  for (let i = 0; i < n.length && j < term.length; i++) {
    if (n[i] === term[j]) {
      marks.push(i)
      j++
    }
  }
  return j === term.length ? { score: 3 + (marks.at(-1)! - marks[0]) / 100, marks } : null
}

function search(nodes: SkillNode[], query: string): Hit[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length) return nodes.map((node) => ({ node, score: 0, marks: new Set() }))
  const hits: Hit[] = []
  for (const node of nodes) {
    let score = 0
    const marks = new Set<number>()
    let ok = true
    for (const t of terms) {
      const m = matchName(node.name, t)
      if (m) {
        score += m.score
        m.marks.forEach((i) => marks.add(i))
      } else if (t.length > 2 && node.description.toLowerCase().includes(t)) score += 6
      else {
        ok = false
        break
      }
    }
    if (ok) hits.push({ node, score, marks })
  }
  return hits.sort((a, b) => a.score - b.score)
}

function Name({ text, marks }: { text: string; marks: Set<number> }) {
  if (!marks.size) return <>{text}</>
  return (
    <>
      {[...text].map((ch, i) => (marks.has(i) ? <mark key={i}>{ch}</mark> : ch))}
    </>
  )
}

/** Keyboard-first skill finder: type, move with the arrows, Enter jumps to the skill. */
export function QuickSwitcher({ build, treeIds, onPick, onClose }: Props) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const list = useRef<HTMLUListElement>(null)
  const nodes = useMemo(() => treeIds.flatMap((t) => TREES[t].nodes), [treeIds])
  const hits = useMemo(() => search(nodes, query).slice(0, 80), [nodes, query])
  const current = Math.min(active, hits.length - 1)

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [current])

  const pick = (i: number) => hits[i] && onPick(hits[i].node.id)

  return (
    <Modal title="Search skills" onClose={onClose} bare>
      <div className="switcher">
        <div className="switcher-input">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="M15.5 15.5L21 21" />
          </svg>
          <input
            data-autofocus
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="switcher-results"
            aria-activedescendant={hits[current] ? `sw-${hits[current].node.id}` : undefined}
            placeholder="Search skills…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                const step = e.key === 'ArrowDown' ? 1 : -1
                setActive((current + step + hits.length) % Math.max(hits.length, 1))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                pick(current)
              }
            }}
          />
        </div>
        <ul className="switcher-results" id="switcher-results" role="listbox" ref={list}>
          {hits.map((h, i) => {
            const n = h.node
            const parent = n.type === 'upgrade' ? NODE.get(n.parent)!.name : null
            return (
              <li
                key={n.id}
                id={`sw-${n.id}`}
                role="option"
                aria-selected={i === current}
                className={`${n.type} ${build.selected.includes(n.id) ? 'picked' : ''}`}
                onMouseMove={() => i !== current && setActive(i)}
                onClick={() => pick(i)}
              >
                <img src={skillIconUrl(n.id)} alt="" />
                <span className="sw-text">
                  <span className="sw-name">
                    <Name text={n.name} marks={h.marks} />
                  </span>
                  <span className="sw-meta">
                    {TREE_OF.get(n.id)!.name} · {TYPE[n.type]}
                    {parent && ` of ${parent}`}
                  </span>
                </span>
                {build.selected.includes(n.id) && <span className="sw-picked">Selected</span>}
              </li>
            )
          })}
          {!hits.length && <li className="sw-empty">No skills match “{query}”.</li>}
        </ul>
        <div className="switcher-help" aria-hidden="true">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd>↵</kbd> open</span>
          <span><kbd>esc</kbd> close</span>
        </div>
      </div>
    </Modal>
  )
}
