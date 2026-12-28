import { TREES } from '../data'

const PROPER = ['Fade', 'Veil', "Maker's", 'Maker', 'Chantry', 'Orlesian', 'Templar', 'I']

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Multi-word skill names are safe to restore everywhere.
const NAMES = [...new Set(Object.values(TREES).flatMap((t) => t.nodes.map((n) => n.name)))]
  .filter((n) => n.includes(' ') || n.includes('-'))
  .sort((a, b) => b.length - a.length)

const NAME_RE = new RegExp(`\\b(${NAMES.map(escape).join('|')})\\b`, 'gi')
const PROPER_RE = new RegExp(`\\b(${PROPER.map(escape).join('|')})\\b`, 'gi')
const canonical = new Map([...NAMES, ...PROPER].map((n) => [n.toLowerCase(), n]))

/** The source data is ALL CAPS: turn it into readable sentence case. */
export function sentence(text: string): string {
  const lower = text.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (m) => m.toUpperCase())
  return lower
    .replace(NAME_RE, (m) => canonical.get(m.toLowerCase()) ?? m)
    .replace(PROPER_RE, (m) => canonical.get(m.toLowerCase()) ?? m)
}

export const label = (text: string) => {
  const s = text.toLowerCase()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const value = (text: string) => text.toLowerCase().replace(/\bvs\.\s/g, 'vs. ')

export const initials = (name: string) =>
  name
    .replace(/[^A-Za-z\s-]/g, '')
    .split(/[\s-]+/)
    .filter((w) => w.length > 2 || /^[A-Z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
