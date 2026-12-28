import { useState, type CSSProperties } from 'react'
import type { Build, SkillNode, Tree, UpgradeNode } from '../types'
import { NODE, isFocus, skillIconUrl, treeLogoUrl } from '../data'
import { lockReason } from '../logic/build'
import { initials } from '../logic/text'

const W = 1000
const TIER_H = 115
/**
 * Visible half-size of each node: radius for circles, half-diagonal for diamonds.
 * Icons are pre-rotated on a square transparent canvas (see public/img/README.md):
 * the diamond nearly fills it, the circle takes 120/144 of it.
 */
const R = { logo: 44, active: 36, passive: 30, upgrade: 21 }
const CANVAS = { active: 72 / 71, upgrade: 72 / 71, passive: 72 / 60 }
const UP_OFFSET = 44

interface Props {
  tree: Tree
  build: Build
  focused: string | null
  matches: Set<string>
  /** Narrow screens: tighter columns, bigger nodes, viewBox cropped to content. */
  compact?: boolean
  onActivate: (id: string) => void
  onHover: (id: string | null) => void
}

/** Entrance animation step: top tiers appear first, upgrades right after their ability. */
const stepOf = (n: SkillNode) => {
  const tier = n.type === 'upgrade' ? (NODE.get(n.parent) as { tier: number }).tier + 0.6 : n.tier
  return { '--d': tier } as CSSProperties
}

/** Draw order: tree nodes, then upgrades, selected upgrades last (on top). */
const rank = (n: SkillNode, sel: Set<string>) => (n.type !== 'upgrade' ? 0 : sel.has(n.id) ? 2 : 1)

function upgradeOffset(u: UpgradeNode, scale: number): [number, number] {
  const r = UP_OFFSET * scale
  let x = 0
  let y = 0
  if (u.alignY === 'top') y -= r
  else if (u.alignY === 'bottom') y += r
  else if (u.alignY === 'middle') x += u.alignX === 'left' ? -0.75 * r : u.alignX === 'right' ? 0.75 * r : 0
  if (u.alignX === 'left') x -= r
  else if (u.alignX === 'right') x += r
  else if (u.alignX === 'middle') y += u.alignY === 'top' ? -0.75 * r : u.alignY === 'bottom' ? 0.75 * r : 0
  // Siblings overlap: the selected one is drawn on top (see sort below).
  x += u.seq === 'left' ? -0.32 * r : 0.32 * r
  return [x, y]
}

export function TreeView({ tree, build, focused, matches, compact = false, onActivate, onHover }: Props) {
  const S = compact ? 1.5 : 1
  const tierH = compact ? 150 : TIER_H
  const colW = compact ? 150 : W / (tree.cols + 1)
  const pos = new Map<string, [number, number]>()
  const at = (tier: number, col: number): [number, number] => [(col + 1) * colW, tier * tierH + tierH * 0.55]
  pos.set('logo', at(tree.logo.tier, tree.logo.col))
  for (const n of tree.nodes) if (n.type !== 'upgrade') pos.set(n.id, at(n.tier, n.col))
  for (const n of tree.nodes) {
    if (n.type !== 'upgrade') continue
    const [px, py] = pos.get(n.parent)!
    const [dx, dy] = upgradeOffset(n, S)
    pos.set(n.id, [px + dx, py + dy])
  }

  const sel = new Set(build.selected)
  const anyInTree = tree.nodes.some((n) => sel.has(n.id))
  const isOn = (id: string) => (id === 'logo' ? true : sel.has(id))

  let viewBox = `0 0 ${W} ${(tree.tiers + 0.6) * TIER_H}`
  if (compact) {
    const xs = [...pos.values()].map((p) => p[0])
    const ys = [...pos.values()].map((p) => p[1])
    const pad = R.logo * S + 6
    const [x0, x1] = [Math.min(...xs) - pad, Math.max(...xs) + pad]
    const [y0, y1] = [Math.min(...ys) - pad, Math.max(...ys) + pad]
    viewBox = `${x0} ${y0} ${x1 - x0} ${y1 - y0}`
  }

  return (
    <svg className="tree" viewBox={viewBox} role="group" aria-label={`${tree.name} tree`}>
      <defs>
        <radialGradient id="glow" r="0.5">
          <stop offset="0%" stopColor="var(--sel)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="var(--sel)" stopOpacity="0" />
        </radialGradient>
      </defs>
      {tree.edges.map(([from, to]) => {
        const [x1, y1] = pos.get(from)!
        const [x2, y2] = pos.get(to)!
        const cls = isOn(from) && sel.has(to) ? 'edge on' : isOn(from) ? 'edge open' : 'edge'
        return <line key={from + to} className={cls} x1={x1} y1={y1} x2={x2} y2={y2} style={stepOf(NODE.get(to)!)} />
      })}
      {tree.nodes
        .filter((n): n is UpgradeNode => n.type === 'upgrade')
        .map((u) => {
          const [x1, y1] = pos.get(u.parent)!
          const [x2, y2] = pos.get(u.id)!
          return <line key={u.id + 'l'} className={sel.has(u.id) ? 'tether on' : 'tether'} x1={x1} y1={y1} x2={x2} y2={y2} />
        })}

      <g className={`node logo ${anyInTree ? 'selected' : ''}`} transform={`translate(${pos.get('logo')!.join(',')})`}>
        <circle r={R.logo * S} className="shape" />
        <text className="initials" dy="0.35em">
          {initials(tree.name)}
        </text>
        <Icon src={treeLogoUrl(tree.id)} half={R.logo * S} logo />
      </g>

      {[...tree.nodes]
        .sort((a, b) => rank(a, sel) - rank(b, sel) || (a.type === 'upgrade' && a.seq === 'right' ? 1 : 0) - (b.type === 'upgrade' && b.seq === 'right' ? 1 : 0))
        .map((n) => (
          <Node
            key={n.id}
            node={n}
            r={R[n.type] * S}
            pos={pos.get(n.id)!}
            selected={sel.has(n.id)}
            locked={!sel.has(n.id) && lockReason(build, n.id) !== null}
            focused={focused === n.id}
            match={matches.has(n.id)}
            onActivate={onActivate}
            onHover={onHover}
          />
        ))}
    </svg>
  )
}

interface NodeProps {
  node: SkillNode
  r: number
  pos: [number, number]
  selected: boolean
  locked: boolean
  focused: boolean
  match: boolean
  onActivate: (id: string) => void
  onHover: (id: string | null) => void
}

function Node({ node, r, pos, selected, locked, focused, match, onActivate, onHover }: NodeProps) {
  const state = selected ? 'selected' : locked ? 'locked' : 'available'
  const parentName = node.type === 'upgrade' ? ` (upgrade of ${NODE.get(node.parent)!.name})` : ''
  return (
    <g
      className={`node ${node.type} ${state} ${focused ? 'focused' : ''} ${match ? 'match' : ''} ${isFocus(node) ? 'focus-ability' : ''}`}
      transform={`translate(${pos[0]},${pos[1]})`}
      data-node={node.id}
      style={stepOf(node)}
      tabIndex={0}
      role="button"
      aria-pressed={selected}
      aria-label={`${node.name}${parentName}`}
      onClick={() => onActivate(node.id)}
      onMouseEnter={() => onHover(node.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(node.id)}
      onBlur={() => onHover(null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onActivate(node.id)
        }
      }}
    >
      {selected && node.type !== 'upgrade' && <circle r={r * 1.4} fill="url(#glow)" className="halo" />}
      {match && <circle r={r * 1.2 + 6} className="match-ring" />}
      {/* Selected upgrades are raised above their sibling. */}
      <g className="body" transform={node.type === 'upgrade' && selected ? 'scale(1.15)' : undefined}>
        {/* The shape is the hit area and the fallback when the icon is missing. */}
        <Shape type={node.type} r={r - 1} className="shape" />
        <Icon src={skillIconUrl(node.id)} half={r * CANVAS[node.type]} />
        <Shape type={node.type} r={r + 3} className="ring" />
      </g>
      <text className="initials" dy="0.35em" fontSize={node.type === 'upgrade' ? 11 : 16}>
        {initials(node.name)}
      </text>
    </g>
  )
}

/** Circle for passives, diamond (r = half-diagonal) for actives and upgrades. */
function Shape({ type, r, className }: { type: SkillNode['type']; r: number; className: string }) {
  return type === 'passive' ? (
    <circle className={className} r={r} />
  ) : (
    <polygon className={className} points={`0,${-r} ${r},0 0,${r} ${-r},0`} strokeLinejoin="round" />
  )
}

/** Artwork from public/img; if a file is missing the initials stay visible. */
function Icon({ src, half, logo = false }: { src: string; half: number; logo?: boolean }) {
  const [ok, setOk] = useState<boolean | null>(null)
  if (ok === false) return null
  return (
    <image
      href={src}
      x={logo ? -half * 0.85 : -half}
      y={logo ? -half * 1.15 : -half}
      width={logo ? half * 1.7 : half * 2}
      height={logo ? half * 2.3 : half * 2}
      preserveAspectRatio="xMidYMid meet"
      className={`icon ${ok ? 'loaded' : ''}`}
      style={{ opacity: ok ? 1 : 0 }}
      onLoad={() => setOk(true)}
      onError={() => setOk(false)}
      pointerEvents="none"
    />
  )
}
