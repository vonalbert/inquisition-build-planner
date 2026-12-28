import type { Build, ClassId } from '../types'
import { NODE, ORDER, PARENTS, TREES, TREE_OF, UPGRADES, isTreeNode, weaponReq, WEAPON_LABEL } from '../data'

export const SLOT_COUNT = 8
/** Soft cap: one point per level at the level cap. Going over it is allowed but flagged. */
export const LEVEL_CAP = 27
/** Rough ceiling with every bonus (human, amulets, perk). Beyond this the build is flagged as unrealistic. */
export const HARD_CAP = 33

export const upgradesOf = (id: string) => UPGRADES.get(id) ?? []

/** The other upgrade of the same ability (each ability has two, mutually exclusive). */
export function siblingOf(id: string): string | null {
  const n = NODE.get(id)
  if (n?.type !== 'upgrade') return null
  return upgradesOf(n.parent).find((u) => u !== id) ?? null
}

/**
 * Repairs builds coming from old links or older saves: one upgrade per ability,
 * specialization inferred from points, no points in other specializations.
 */
export function normalize(b: Build): Build {
  const known = b.selected.filter((id) => TREE_OF.get(id)?.cls === b.cls)
  let selected = known.filter((id, i) => {
    const sib = siblingOf(id)
    return !sib || !known.slice(0, i).includes(sib)
  })
  const specs = b.cls ? ORDER[b.cls].filter((c) => TREES[c].specialization) : []
  let spec = b.spec && specs.includes(b.spec) ? b.spec : null
  spec ??= specs.find((c) => selected.some((id) => TREE_OF.get(id)?.id === c)) ?? null
  selected = selected.filter((id) => {
    const t = TREE_OF.get(id)!
    return !t.specialization || t.id === spec
  })
  const keep = new Set(selected)
  return { ...b, spec, selected, slots: b.slots.map((s) => (s && keep.has(s) ? s : null)) }
}

export const emptyBuild = (cls: ClassId | null = null): Build => ({
  name: '',
  cls,
  selected: [],
  slots: Array(SLOT_COUNT).fill(null),
  spec: null,
})

export const pointsIn = (b: Build, treeId: string) => b.selected.filter((id) => TREE_OF.get(id)?.id === treeId).length
export const totalPoints = (b: Build) => b.selected.length

export const specsOf = (b: Build) => (b.cls ? ORDER[b.cls].filter((c) => TREES[c].specialization) : [])
export const baseTreesOf = (b: Build) => (b.cls ? ORDER[b.cls].filter((c) => !TREES[c].specialization) : [])

/** Switches specialization, dropping points spent in the previous one. */
export function setSpec(b: Build, spec: string | null): Build {
  if (b.spec === spec) return b
  const reset = b.spec ? resetTree(b, b.spec) : b
  return { ...reset, spec }
}

/** Why a node cannot be picked right now; null if it can. */
export function lockReason(b: Build, id: string): string | null {
  const n = NODE.get(id)
  const t = TREE_OF.get(id)
  if (!n || !t) return 'Unknown skill'
  if (t.cls !== b.cls) return 'Belongs to another class'
  if (t.specialization && t.id !== b.spec) return `${t.name} is not your specialization`
  const set = new Set(b.selected)
  if (n.type === 'upgrade') return set.has(n.parent) ? null : `Requires ${NODE.get(n.parent)!.name}`
  const parents = PARENTS.get(id) ?? []
  if (parents.some((p) => p === 'logo' || set.has(p))) return null
  return `Requires ${parents.map((p) => NODE.get(p)!.name).join(' or ')}`
}

/**
 * Plans picking a node together with its missing prerequisites.
 * Only works when the route is unambiguous: every missing step has exactly one parent.
 * Returns the nodes to add, top-down, or the reason it can't be done.
 */
export function planSelect(b: Build, id: string): { path: string[] } | { reason: string } {
  const n = NODE.get(id)
  const t = TREE_OF.get(id)
  if (!n || !t) return { reason: 'Unknown skill' }
  if (b.selected.includes(id)) return { path: [] }
  if (t.cls !== b.cls) return { reason: 'Belongs to another class' }
  if (t.specialization && t.id !== b.spec) return { reason: `${t.name} is not your specialization` }
  const set = new Set(b.selected)
  const path = [id]
  let cur = n.type === 'upgrade' ? n.parent : id
  if (n.type === 'upgrade') {
    if (set.has(cur)) return { path }
    path.push(cur)
  }
  for (;;) {
    const parents = PARENTS.get(cur) ?? []
    if (parents.some((p) => p === 'logo' || set.has(p))) break
    if (parents.length !== 1) {
      return { reason: `Several paths lead here: pick ${parents.map((p) => NODE.get(p)!.name).join(' or ')} first` }
    }
    cur = parents[0]
    path.push(cur)
  }
  return { path: path.reverse() }
}

/** Picks a node and, when the route is unambiguous, every missing prerequisite. */
export function selectWithPath(b: Build, id: string): { build: Build; added: string[] } | { reason: string } {
  const plan = planSelect(b, id)
  if ('reason' in plan) return plan
  const build = plan.path.reduce(select, b)
  return { build, added: plan.path }
}

export function select(b: Build, id: string): Build {
  if (b.selected.includes(id) || lockReason(b, id)) return b
  const n = NODE.get(id)!
  if (n.type === 'upgrade') {
    // Only one upgrade per ability: picking one replaces the other.
    const other = siblingOf(id)
    return { ...b, selected: [...b.selected.filter((x) => x !== other), id] }
  }
  const slots = [...b.slots]
  if (n.type === 'active') {
    const free = slots.indexOf(null)
    if (free >= 0) slots[free] = id
  }
  return { ...b, selected: [...b.selected, id], slots }
}

/** Removes a node and everything that is no longer reachable without it. */
export function deselect(b: Build, id: string): { build: Build; removed: string[] } {
  const set = new Set(b.selected)
  set.delete(id)
  let changed = true
  while (changed) {
    changed = false
    for (const s of [...set]) {
      const n = NODE.get(s)!
      const ok =
        n.type === 'upgrade'
          ? set.has(n.parent)
          : (PARENTS.get(s) ?? []).some((p) => p === 'logo' || set.has(p))
      if (!ok) {
        set.delete(s)
        changed = true
      }
    }
  }
  const removed = b.selected.filter((x) => !set.has(x))
  return {
    build: { ...b, selected: b.selected.filter((x) => set.has(x)), slots: b.slots.map((s) => (s && set.has(s) ? s : null)) },
    removed,
  }
}

export function resetTree(b: Build, treeId: string): Build {
  const keep = b.selected.filter((id) => TREE_OF.get(id)?.id !== treeId)
  const set = new Set(keep)
  return { ...b, selected: keep, slots: b.slots.map((s) => (s && set.has(s) ? s : null)) }
}

/** Fill the quickbar with the selected active abilities in tree order. */
export function autoSlots(b: Build): Build {
  if (!b.cls) return b
  const actives = ORDER[b.cls].flatMap((treeId) =>
    TREES[treeId].nodes.filter((n) => n.type === 'active' && b.selected.includes(n.id)).map((n) => n.id),
  )
  return { ...b, slots: Array.from({ length: SLOT_COUNT }, (_, i) => actives[i] ?? null) }
}

export function assignSlot(b: Build, id: string | null, slot: number): Build {
  const slots = b.slots.map((s) => (s === id ? null : s))
  slots[slot] = id
  return { ...b, slots }
}

export function swapSlots(b: Build, from: number, to: number): Build {
  const slots = [...b.slots]
  ;[slots[from], slots[to]] = [slots[to], slots[from]]
  return { ...b, slots }
}

export function warnings(b: Build): string[] {
  const out: string[] = []
  const reqs = new Set(b.slots.flatMap((id) => (id ? [weaponReq(NODE.get(id)!)] : [])).filter(Boolean))
  if (reqs.size > 1) {
    out.push(
      `The quickbar holds abilities that need different weapons (${[...reqs].map((r) => WEAPON_LABEL[r!]).join(', ')}): you cannot use them all at once.`,
    )
  }
  const unslotted = b.selected.filter((id) => NODE.get(id)?.type === 'active' && !b.slots.includes(id))
  if (unslotted.length && b.slots.includes(null)) {
    out.push(`${unslotted.length} selected active abilit${unslotted.length === 1 ? 'y is' : 'ies are'} not on the quickbar, yet there are empty slots.`)
  }
  return out
}



/** Plain-text summary, handy for forums and chats. */
export function summaryText(b: Build): string {
  if (!b.cls) return ''
  const lines = [`${b.name || 'Untitled build'} (${b.selected.length} points)`]
  for (const treeId of ORDER[b.cls]) {
    const t = TREES[treeId]
    const picked = t.nodes.filter((n) => isTreeNode(n) && b.selected.includes(n.id))
    if (!picked.length) continue
    lines.push('', `${t.name} (${pointsIn(b, treeId)})`)
    for (const n of picked) {
      const ups = upgradesOf(n.id).filter((u) => b.selected.includes(u)).map((u) => NODE.get(u)!.name)
      lines.push(`- ${n.name}${ups.length ? ` [${ups.join(', ')}]` : ''}`)
    }
  }
  const bar = b.slots.map((s, i) => `${i + 1}. ${s ? NODE.get(s)!.name : '-'}`)
  lines.push('', 'Quickbar:', ...bar)
  return lines.join('\n')
}
