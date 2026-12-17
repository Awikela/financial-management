import type { Entry } from './types'

export type SearchScope = 'month' | 'all'

function normalize(value: string): string {
  return value.trim().toLowerCase()
}

function amountVariants(kopecks: number): string[] {
  const rubles = kopecks / 100
  const fixed = rubles.toFixed(2)
  const trimmed = fixed.replace(/\.?0+$/, '')
  const integer = String(Math.trunc(rubles))

  return [
    fixed,
    fixed.replace('.', ','),
    trimmed,
    trimmed.replace('.', ','),
    integer
  ]
}

export function entryMatches(
  entry: Entry,
  categoryName: string,
  query: string
): boolean {
  const needle = normalize(query)
  if (!needle) {
    return true
  }

  const haystack = [entry.comment, categoryName, ...amountVariants(entry.amount)]
  return haystack.some((value) => value.toLowerCase().includes(needle))
}

export function searchEntries(
  entries: Entry[],
  categoryName: (categoryId: string) => string,
  query: string,
  scope: SearchScope,
  month: string
): Entry[] {
  const needle = normalize(query)

  return entries
    .filter((entry) => scope === 'all' || entry.date.startsWith(month))
    .filter((entry) => entryMatches(entry, categoryName(entry.categoryId), needle))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}
