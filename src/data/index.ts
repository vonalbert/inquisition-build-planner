import raw from './trees.json'
import type { ClassId, SkillNode, Tree, TreeNode, WeaponReq } from '../types'

const data = raw as unknown as { order: Record<ClassId, string[]>; trees: Record<string, Tree> }

export const TREES = data.trees
export const ORDER = data.order
export const CLASSES: ClassId[] = ['warrior', 'rogue', 'mage']

export const CLASS_LABEL: Record<ClassId, string> = {
  warrior: 'Warrior',
  rogue: 'Rogue',
  mage: 'Mage',
}

export const NODE = new Map<string, SkillNode>()
export const TREE_OF = new Map<string, Tree>()
/** Incoming edges for each tree node ('logo' means directly unlocked). */
export const PARENTS = new Map<string, string[]>()
/** Outgoing edges (used to draw and to explain unlocks). */
export const CHILDREN = new Map<string, string[]>()
export const UPGRADES = new Map<string, string[]>()

for (const tree of Object.values(TREES)) {
  for (const n of tree.nodes) {
    NODE.set(n.id, n)
    TREE_OF.set(n.id, tree)
    if (n.type === 'upgrade') UPGRADES.set(n.parent, [...(UPGRADES.get(n.parent) ?? []), n.id])
  }
  for (const [from, to] of tree.edges) {
    PARENTS.set(to, [...(PARENTS.get(to) ?? []), from])
    CHILDREN.set(from, [...(CHILDREN.get(from) ?? []), to])
  }
  for (const n of tree.nodes) {
    // Tier-1 nodes are always reachable.
    if (n.type !== 'upgrade' && n.tier === 1 && !PARENTS.get(n.id)?.includes('logo')) {
      PARENTS.set(n.id, [...(PARENTS.get(n.id) ?? []), 'logo'])
    }
  }
}

export const isTreeNode = (n: SkillNode): n is TreeNode => n.type !== 'upgrade'

export const isFocus = (n: SkillNode) =>
  n.stats.some((s) => s.kind === 'note' && s.text.includes('POWERED BY FOCUS'))

export function weaponReq(n: SkillNode): WeaponReq | null {
  const src = n.type === 'upgrade' ? NODE.get(n.parent)! : n
  for (const s of src.stats) {
    if (s.kind !== 'note') continue
    if (/TWO-HANDED/.test(s.text)) return 'two-handed'
    if (/REQUIRES A SHIELD/.test(s.text)) return 'shield'
    if (/REQUIRES DAGGERS/.test(s.text)) return 'daggers'
    if (/REQUIRES A BOW/.test(s.text)) return 'bow'
  }
  return null
}

export const WEAPON_LABEL: Record<WeaponReq, string> = {
  'two-handed': 'Two-handed weapon',
  shield: 'Shield',
  daggers: 'Daggers',
  bow: 'Bow',
}

const IMG = `${import.meta.env.BASE_URL}img/`

/** Icons live in public/img/<class>/<tree>/<skill>.png; upgrades reuse their ability's icon. */
export function skillIconUrl(id: string): string {
  const n = NODE.get(id)!
  const src = n.type === 'upgrade' ? n.parent : n.id
  return `${IMG}${TREE_OF.get(id)!.cls}/${src}.png`
}

export const treeLogoUrl = (treeId: string) => `${IMG}${TREES[treeId].cls}/${treeId}/logo.png`
