import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import type { Build, ClassId } from './types'
import { CLASSES, CLASS_LABEL, NODE, ORDER, TREES, TREE_OF, treeLogoUrl } from './data'
import {
  assignSlot, baseTreesOf, setSpec, specsOf, autoSlots, deselect, emptyBuild, pointsIn, resetTree,
  HARD_CAP, LEVEL_CAP, summaryText, swapSlots, totalPoints, warnings, normalize, siblingOf, selectWithPath, upgradesOf,
} from './logic/build'
import { buildFromLocation, encodeBuild, parseLink, shareUrl } from './logic/share'
import { Modal } from './components/Modal'
import { useConfirm } from './components/useConfirm'
import { QuickSwitcher } from './components/QuickSwitcher'
import { sentence } from './logic/text'
import { TreeView } from './components/TreeView'
import { SkillDetail } from './components/SkillDetail'
import { ActionBar } from './components/ActionBar'
import { BuildsMenu } from './components/BuildsMenu'
import { PointsWarning } from './components/PointsWarning'

interface History { past: Build[]; present: Build; future: Build[] }
type Action = { type: 'set'; build: Build; record?: boolean } | { type: 'undo' } | { type: 'redo' }

function reducer(h: History, a: Action): History {
  switch (a.type) {
    case 'set':
      if (a.build === h.present) return h
      return a.record === false
        ? { ...h, present: a.build }
        : { past: [...h.past.slice(-100), h.present], present: a.build, future: [] }
    case 'undo':
      return h.past.length ? { past: h.past.slice(0, -1), present: h.past.at(-1)!, future: [h.present, ...h.future] } : h
    case 'redo':
      return h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) } : h
  }
}

function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => matchMedia(query).matches,
  )
}

const SPEC_TAB = 'spec'

const CURRENT = 'dai.current'
function initial(): History {
  let present = buildFromLocation()
  if (!present) {
    try {
      present = JSON.parse(localStorage.getItem(CURRENT) ?? 'null')
    } catch {
      present = null
    }
  }
  return { past: [], present: normalize(present ?? emptyBuild()), future: [] }
}

export default function App() {
  const [hist, dispatch] = useReducer(reducer, undefined, initial)
  const build = hist.present
  const set = useCallback((b: Build, record = true) => dispatch({ type: 'set', build: b, record }), [])

  const [tab, setTab] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [focused, setFocused] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [showSummary, setShowSummary] = useState(false)
  const [showImport, setShowImport] = useState(false)

  const [copyText, setCopyText] = useState<string | null>(null)
  const [ask, confirmDialog] = useConfirm()
  const toastTimer = useRef<number | undefined>(undefined)
  const notify = useCallback((msg: string) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3500)
  }, [])

  // Tabs: the four base trees plus one 'spec' tab holding the chosen specialization.
  const baseTrees = baseTreesOf(build)
  const tabs = build.cls ? [...baseTrees, SPEC_TAB] : []
  const tabFor = (treeId: string) => (TREES[treeId]?.specialization ? SPEC_TAB : treeId)
  const currentTab =
    tab && tabs.includes(tab)
      ? tab
      : (baseTrees.find((c) => pointsIn(build, c) > 0) ?? (build.spec && pointsIn(build, build.spec) ? SPEC_TAB : baseTrees[0]))
  const [switcherOpen, setSwitcherOpen] = useState(false)
  /** Class card being picked: the picker plays its exit animation before the planner shows up. */
  const [leaving, setLeaving] = useState<ClassId | null>(null)
  /** Skill just reached from the switcher: highlighted for a moment. */
  const [flash, setFlash] = useState<string | null>(null)
  const compact = useMedia('(max-width: 700px)')
  // Touch screens have no hover: first tap opens the details, a second tap picks/removes.
  const hoverIfMouse = compact ? () => {} : setHover

  // Persist + keep URL shareable.
  useEffect(() => {
    localStorage.setItem(CURRENT, JSON.stringify(build))
    const url = build.cls ? `${location.pathname}#b=${encodeBuild(build)}` : location.pathname
    history.replaceState(null, '', url)
  }, [build])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches('input, textarea, select') || document.querySelector('dialog[open]')) return
      const mod = e.ctrlKey || e.metaKey
      if ((mod && e.key.toLowerCase() === 'k') || (!mod && e.key === '/')) {
        e.preventDefault()
        setSwitcherOpen(true)
        return
      }
      if (!mod) return
      if (e.key.toLowerCase() === 'z') {
        e.preventDefault()
        dispatch({ type: e.shiftKey ? 'redo' : 'undo' })
      } else if (e.key.toLowerCase() === 'y') {
        e.preventDefault()
        dispatch({ type: 'redo' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const toggle = async (id: string) => {
    const names = (ids: string[]) => ids.map((r) => NODE.get(r)!.name).join(', ')
    if (build.selected.includes(id)) {
      const { build: next, removed } = deselect(build, id)
      // Losing the skill itself and its own upgrade is expected; anything further down needs confirming.
      const own = new Set([id, ...upgradesOf(id)])
      const others = removed.filter((r) => !own.has(r))
      if (
        others.length &&
        !(await ask({
          title: `Remove ${NODE.get(id)!.name}?`,
          message: 'These skills depend on it and will be removed too:',
          skills: others,
          confirmLabel: 'Remove',
          danger: true,
        }))
      )
        return
      set(next)
    } else {
      const res = selectWithPath(build, id)
      if ('reason' in res) return notify(res.reason)
      const other = siblingOf(id)
      if (other && build.selected.includes(other)) notify(`${NODE.get(other)!.name} replaced by ${NODE.get(id)!.name}`)
      else if (res.added.length > 1) notify(`Also selected: ${names(res.added.filter((a) => a !== id))}`)
      set(res.build)
    }
  }

  const pickClass = (cls: ClassId) => {
    set(emptyBuild(cls))
    setTab(null)
    setFocused(null)
  }
  const pickFromCard = (cls: ClassId) => {
    if (leaving) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return pickClass(cls)
    setLeaving(cls)
    window.setTimeout(() => {
      setLeaving(null)
      pickClass(cls)
    }, 420)
  }

  const flashSet = useMemo(() => new Set(flash ? [flash] : []), [flash])
  useEffect(() => {
    if (!flash) return
    document.querySelector(`[data-node="${CSS.escape(flash)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    const t = window.setTimeout(() => setFlash(null), 2500)
    return () => window.clearTimeout(t)
  }, [flash])

  /** Opens the tree of a skill and shows its details (switcher, quickbar). */
  const goTo = (id: string) => {
    setTab(tabFor(TREE_OF.get(id)!.id))
    setFocused(id)
  }

  const copy = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text)
      notify(msg)
    } catch {
      setCopyText(text)
    }
  }

  const activate = (id: string) => {
    if (compact && focused !== id) return setFocused(id)
    setFocused(id)
    toggle(id)
  }
  const warn = warnings(build)
  const detailNode = NODE.get((compact ? focused : (hover ?? focused)) ?? '') ?? null
  const tree = currentTab === SPEC_TAB ? (build.spec ? TREES[build.spec] : null) : currentTab ? TREES[currentTab] : null

  const chooseSpec = async (treeId: string | null) => {
    if (build.spec && pointsIn(build, build.spec) && treeId !== build.spec) {
      const ok = await ask({
        title: 'Change specialization?',
        message: `The ${pointsIn(build, build.spec)} points spent in ${TREES[build.spec].name} will be removed.`,
        confirmLabel: 'Change',
        danger: true,
      })
      if (!ok) return
    }
    set(setSpec(build, treeId))
  }
  const specSelect = (
    <select className="spec-select" value={build.spec ?? ''} onChange={(e) => chooseSpec(e.target.value || null)} aria-label="Specialization">
      <option value="">No specialization</option>
      {specsOf(build).map((c) => (
        <option key={c} value={c}>{TREES[c].name}</option>
      ))}
    </select>
  )

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <img className="sigil" src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
          <div>
            <h1>Inquisition Build Planner</h1>
            <small>Skill planner for Dragon Age: Inquisition</small>
          </div>
        </div>
        <input
          className="build-name"
          placeholder="Build name"
          value={build.name}
          onChange={(e) => set({ ...build, name: e.target.value }, false)}
          aria-label="Build name"
        />
        <div className="toolbar">
          <button onClick={() => dispatch({ type: 'undo' })} disabled={!hist.past.length} title="Undo (Ctrl+Z)">↶</button>
          <button onClick={() => dispatch({ type: 'redo' })} disabled={!hist.future.length} title="Redo (Ctrl+Shift+Z)">↷</button>
          <BuildsMenu build={build} onLoad={(b) => { set(normalize(b)); setTab(null) }} notify={notify} />
          <button onClick={() => setShowImport(true)}>Import</button>
          <button className="primary" disabled={!build.selected.length} onClick={() => copy(shareUrl(build), 'Link copied to clipboard')}>
            Share
          </button>
        </div>
      </header>

      {/* Before a class is picked the cards below are the only class selector. */}
      {build.cls && (
        <nav className="classes" aria-label="Class">
          {CLASSES.map((c) => (
            <button
              key={c}
              className={`class ${c} ${build.cls === c ? 'on' : ''}`}
              onClick={async () => {
                if (build.cls === c) return
                if (
                  build.selected.length &&
                  !(await ask({
                    title: `Switch to ${CLASS_LABEL[c]}?`,
                    message: `Changing class resets the current build (${build.selected.length} points).`,
                    confirmLabel: 'Switch class',
                    danger: true,
                  }))
                )
                  return
                pickClass(c)
              }}
            >
              {CLASS_LABEL[c]}
            </button>
          ))}
          <div className="points">
            <span
              className={totalPoints(build) > HARD_CAP ? 'over exploit' : totalPoints(build) > LEVEL_CAP ? 'over' : ''}
              title={`Level cap: ${LEVEL_CAP} points`}
            >
              Points spent <b>{totalPoints(build)}</b> / {LEVEL_CAP}
            </span>
          </div>
        </nav>
      )}
      {build.cls && <PointsWarning points={totalPoints(build)} />}

      {!build.cls ? (
        <section className={`picker ${leaving ? 'leaving' : ''}`}>
          <h2>Choose a class to start</h2>
          <div className="cards">
            {CLASSES.map((c) => (
              <button key={c} className={`card ${c} ${leaving === c ? 'chosen' : ''}`} onClick={() => pickFromCard(c)}>
                <strong>{CLASS_LABEL[c]}</strong>
                <span>{ORDER[c].map((treeId) => TREES[treeId].name).join(' · ')}</span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <>
          <div className="tabs-row">
            <div className="tabs" role="tablist">
              {tabs.map((key) => {
                const treeId = key === SPEC_TAB ? build.spec : key
                const pts = treeId ? pointsIn(build, treeId) : 0
                return (
                  <button
                    key={key}
                    role="tab"
                    aria-selected={key === currentTab}
                    className={`tab ${key === currentTab ? 'on' : ''} ${key === SPEC_TAB ? 'is-spec' : ''}`}
                    onClick={() => setTab(key)}
                    title={treeId ? TREES[treeId].name : 'Specialization'}
                  >
                    {treeId ? (
                      <img className="tab-logo" src={treeLogoUrl(treeId)} alt="" />
                    ) : (
                      <span className="spec-mark">★</span>
                    )}
                    <span className="tab-name">{treeId ? TREES[treeId].name : 'Specialization'}</span>
                    {pts > 0 && <span className="count">{pts}</span>}
                  </button>
                )
              })}
            </div>
            <button
              className="search-btn"
              aria-label="Search skills"
              title="Search skills (Ctrl+K)"
              onClick={() => setSwitcherOpen(true)}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path d="M15.5 15.5L21 21" />
              </svg>
            </button>
          </div>

          <main className="layout">
            {currentTab === SPEC_TAB && !build.spec && (
              <section className="tree-panel spec-picker">
                <h2>Choose a specialization</h2>
                <p className="muted">You can change it later from the menu in this tab.</p>
                <div className="spec-cards">
                  {specsOf(build).map((c) => (
                    <button key={c} className="spec-card" onClick={() => chooseSpec(c)}>
                      <img src={treeLogoUrl(c)} alt="" />
                      <span>
                        <strong>{TREES[c].name}</strong>
                        <small>{sentence(TREES[c].description)}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
            {tree && (
              <section className="tree-panel">
                <div className="tree-head">
                  <div>
                    {tree.specialization ? specSelect : <h2>{tree.name}</h2>}
                    <p>{sentence(tree.description)}</p>
                  </div>
                  <button
                    className="ghost"
                    disabled={!pointsIn(build, tree.id)}
                    onClick={async () => {
                      const ok = await ask({
                        title: `Reset ${tree.name}?`,
                        message: `The ${pointsIn(build, tree.id)} points spent in this tree will be removed.`,
                        confirmLabel: 'Reset tree',
                        danger: true,
                      })
                      if (ok) set(resetTree(build, tree.id))
                    }}
                  >
                    Reset tree
                  </button>
                </div>
                <TreeView
                  tree={tree}
                  build={build}
                  focused={focused}
                  matches={flashSet}
                  compact={compact}
                  onActivate={activate}
                  onHover={hoverIfMouse}
                />
              </section>
            )}
            <SkillDetail
              node={detailNode}
              build={build}
              onToggle={toggle}
              onAssign={(id, slot) => set(assignSlot(build, id, slot))}
              onFocus={setFocused}
              sheet={compact}
              onClose={() => setFocused(null)}
            />
          </main>

          <footer className="bottom">
            <ActionBar
              build={build}
              onSwap={(a, b) => set(swapSlots(build, a, b))}
              onClear={(i) => set(assignSlot(build, null, i))}
              onAuto={() => set(autoSlots(build))}
              onHover={hoverIfMouse}
              onFocus={goTo}
            />
            {warn.length > 0 && (
              <ul className="warnings">
                {warn.map((w) => <li key={w}>{w}</li>)}
              </ul>
            )}
            <div className="footer-actions">
              <button className="ghost" onClick={() => setShowSummary((s) => !s)}>
                {showSummary ? 'Hide summary' : 'Show summary'}
              </button>
              <button className="ghost" disabled={!build.selected.length} onClick={() => copy(summaryText(build), 'Summary copied')}>
                Copy as text
              </button>
              <button
                className="ghost danger"
                onClick={async () => {
                  const ok = await ask({
                    title: 'Start over?',
                    message: 'The current build is cleared (class, skills, quickbar and name) and you pick a class again. Saved builds are kept.',
                    confirmLabel: 'Reset all',
                    danger: true,
                  })
                  if (!ok) return
                  set(emptyBuild())
                  setTab(null)
                  setFocused(null)
                }}
              >
                Reset all
              </button>
            </div>
            {showSummary && <pre className="summary">{summaryText(build)}</pre>}
          </footer>
        </>
      )}

      {showImport && (
        <ImportDialog
          onClose={() => setShowImport(false)}
          onImport={(text) => {
            const b = parseLink(text)
            if (!b) return notify('Link not recognized')
            set(b)
            setTab(null)
            setShowImport(false)
            notify(`Imported: ${b.name || 'build'} (${b.selected.length} points)`)
          }}
        />
      )}
      {copyText !== null && (
        <Modal title="Copy this text" onClose={() => setCopyText(null)}>
          <p className="muted">The clipboard is not available here: select the text and copy it.</p>
          <textarea readOnly rows={8} value={copyText} data-autofocus onFocus={(e) => e.currentTarget.select()} />
          <div className="dialog-actions">
            <button type="button" className="primary" onClick={() => setCopyText(null)}>
              Done
            </button>
          </div>
        </Modal>
      )}
      {switcherOpen && build.cls && (
        <QuickSwitcher
          build={build}
          treeIds={[...baseTrees, ...(build.spec ? [build.spec] : [])]}
          onClose={() => setSwitcherOpen(false)}
          onPick={(id) => {
            setSwitcherOpen(false)
            goTo(id)
            setFlash(id)
          }}
        />
      )}
      {confirmDialog}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}

function ImportDialog({ onClose, onImport }: { onClose: () => void; onImport: (text: string) => void }) {
  const [text, setText] = useState('')
  return (
    <Modal title="Import build" onClose={onClose}>
      <form
        className="dialog-form"
        onSubmit={(e) => {
          e.preventDefault()
          onImport(text)
        }}
      >
        <p className="muted">Paste a build link shared from this planner.</p>
        <textarea autoFocus rows={4} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={!text.trim()}>Import</button>
        </div>
      </form>
    </Modal>
  )
}
