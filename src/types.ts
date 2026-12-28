export type ClassId = 'warrior' | 'rogue' | 'mage'

export type Stat =
  | { kind: 'stat'; label: string; value: string }
  | { kind: 'note'; text: string }
  | { kind: 'spacer' }

interface NodeBase {
  id: string
  slug: string
  /** Position inside the tree (logo = 0). Used by share links. */
  index: number
  name: string
  description: string
  stats: Stat[]
  post?: string
}

export interface TreeNode extends NodeBase {
  type: 'active' | 'passive'
  tier: number
  col: number
}

export type Align = 'left' | 'right' | 'top' | 'bottom' | 'middle'

export interface UpgradeNode extends NodeBase {
  type: 'upgrade'
  parent: string
  alignX: Align
  alignY: Align
  seq: 'left' | 'right'
}

export type SkillNode = TreeNode | UpgradeNode

export interface Tree {
  /** Slug, e.g. 'weapon-and-shield'. Node ids are '<tree id>/<skill slug>'. */
  id: string
  cls: ClassId
  name: string
  description: string
  specialization: boolean
  tiers: number
  cols: number
  logo: { tier: number; col: number }
  nodes: SkillNode[]
  edges: [string, string][]
}

export type WeaponReq = 'two-handed' | 'shield' | 'daggers' | 'bow'

export interface Build {
  name: string
  cls: ClassId | null
  selected: string[]
  slots: (string | null)[]
  /** Chosen specialization tree id (e.g. 'reaver'), null = not chosen yet. */
  spec: string | null
}
