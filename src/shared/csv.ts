import type { Category, Entry } from './types'

const HEADER = ['Дата', 'Тип', 'Категория', 'Сумма', 'Комментарий']

function escapeField(value: string): string {
  return `"${value.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`
}

function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  return `${day}.${month}.${year}`
}

function formatAmount(kopecks: number): string {
  return (kopecks / 100).toFixed(2).replace('.', ',')
}

export function buildCsv(
  entries: Entry[],
  categories: Category[],
  month: string | null
): string {
  const names = new Map(categories.map((category) => [category.id, category.name]))

  const rows = entries
    .filter((entry) => !month || entry.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((entry) =>
      [
        formatDate(entry.date),
        entry.type === 'income' ? 'Доход' : 'Расход',
        names.get(entry.categoryId) ?? 'Без категории',
        formatAmount(entry.amount),
        entry.comment
      ]
        .map(escapeField)
        .join(';')
    )

  return [HEADER.map(escapeField).join(';'), ...rows].join('\r\n')
}
