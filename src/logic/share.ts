import type { Build, ClassId } from '../types'
import { CLASSES, NODE, ORDER, TREES, TREE_OF } from '../data'
import { SLOT_COUNT, emptyBuild, normalize } from './build'

/**
 * Compact share format (JSON, base64url):
 * - c: class
 * - t: one string per tree of the class (in ORDER), one base-36 char per selected node index
 * - a: quickbar, one token per slot: '<tree position><node index base 36>' or '-'
 */
interface Packed {
  v: 1
  c: ClassId
  n?: string
  t: string[]
  a?: string
  s?: string
}

const toB64 = (s: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64 = (s: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0)))

const nodeByIndex = (treeId: string | undefined, index: number) =>
  treeId ? TREES[treeId]?.nodes.find((n) => n.index === index) : undefined

export function encodeBuild(b: Build): string {
  if (!b.cls) return ''
  const order = ORDER[b.cls]
  const t = order.map(() => '')
  for (const id of b.selected) t[order.indexOf(TREE_OF.get(id)!.id)] += NODE.get(id)!.index.toString(36)
  while (t.length && !t.at(-1)) t.pop()
  const packed: Packed = { v: 1, c: b.cls, t }
  if (b.name) packed.n = b.name
  if (b.spec) packed.s = b.spec
  if (b.slots.some(Boolean)) {
    packed.a = b.slots
      .map((id) => (id ? `${order.indexOf(TREE_OF.get(id)!.id)}${NODE.get(id)!.index.toString(36)}` : '-'))
      .join('.')
  }
  return toB64(JSON.stringify(packed))
}

export function decodeBuild(str: string): Build | null {
  try {
    const p = JSON.parse(fromB64(str)) as Packed
    if (p.v !== 1 || !CLASSES.includes(p.c) || !Array.isArray(p.t)) return null
    const order = ORDER[p.c]
    const b = emptyBuild(p.c)
    b.name = p.n ?? ''
    b.spec = p.s ?? null
    p.t.forEach((chars, ti) => {
      for (const ch of chars) {
        const n = nodeByIndex(order[ti], parseInt(ch, 36))
        if (n && !b.selected.includes(n.id)) b.selected.push(n.id)
      }
    })
    p.a?.split('.').slice(0, SLOT_COUNT).forEach((tok, i) => {
      if (tok === '-') return
      const n = nodeByIndex(order[Number(tok[0])], parseInt(tok.slice(1), 36))
      if (n && b.selected.includes(n.id)) b.slots[i] = n.id
    })
    return normalize(b)
  } catch {
    return null
  }
}

/** Accepts a share link of this app or the bare build string. */
export function parseLink(input: string): Build | null {
  const s = input.trim()
  const m = s.match(/[#&?]b=([A-Za-z0-9_-]+)$/)
  return decodeBuild(m ? m[1] : s)
}

export function buildFromLocation(): Build | null {
  const m = location.hash.match(/b=([A-Za-z0-9_-]+)/)
  return m ? decodeBuild(m[1]) : null
}

export const shareUrl = (b: Build) => `${location.origin}${location.pathname}#b=${encodeBuild(b)}`
