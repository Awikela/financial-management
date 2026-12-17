import { isMonthKey } from './budget.ts'
import type { Category, DataFile, Entry } from './types'

export type ValidationResult =
  | { ok: true; data: DataFile }
  | { ok: false; error: string }

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function fail(error: string): ValidationResult {
  return { ok: false, error }
}

export function validateDataFile(value: unknown): ValidationResult {
  if (!isRecord(value)) {
    return fail('Файл не похож на копию трекера.')
  }

  if (value.version !== 1) {
    return fail('Неподдерживаемая версия файла данных.')
  }

  if (!Array.isArray(value.entries) || !Array.isArray(value.categories)) {
    return fail('В файле нет записей или категорий.')
  }

  const categories: Category[] = []
  const categoryIds = new Set<string>()

  for (const raw of value.categories) {
    if (
      !isRecord(raw) ||
      typeof raw.id !== 'string' ||
      !raw.id ||
      typeof raw.name !== 'string' ||
      (raw.type !== 'expense' && raw.type !== 'income') ||
      categoryIds.has(raw.id)
    ) {
      return fail('В файле повреждён список категорий.')
    }

    categoryIds.add(raw.id)
    categories.push({
      id: raw.id,
      name: raw.name,
      type: raw.type,
      isDefault: raw.isDefault === true
    })
  }

  const entries: Entry[] = []
  const entryIds = new Set<string>()
  const now = new Date().toISOString()

  for (const raw of value.entries) {
    if (
      !isRecord(raw) ||
      typeof raw.id !== 'string' ||
      !raw.id ||
      entryIds.has(raw.id) ||
      (raw.type !== 'expense' && raw.type !== 'income') ||
      typeof raw.amount !== 'number' ||
      !Number.isSafeInteger(raw.amount) ||
      raw.amount <= 0 ||
      typeof raw.date !== 'string' ||
      !isValidIsoDate(raw.date) ||
      typeof raw.categoryId !== 'string' ||
      typeof raw.comment !== 'string'
    ) {
      return fail('В файле повреждены записи.')
    }

    entryIds.add(raw.id)
    entries.push({
      id: raw.id,
      type: raw.type,
      amount: raw.amount,
      date: raw.date,
      categoryId: raw.categoryId,
      comment: raw.comment,
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now
    })
  }

  const budgets: Record<string, number> = {}

  if (isRecord(value.budgets)) {
    for (const [month, amount] of Object.entries(value.budgets)) {
      if (
        isMonthKey(month) &&
        typeof amount === 'number' &&
        Number.isSafeInteger(amount) &&
        amount > 0
      ) {
        budgets[month] = amount
      }
    }
  }

  return {
    ok: true,
    data: {
      version: 1,
      entries,
      categories,
      budgets,
      createdAt: typeof value.createdAt === 'string' ? value.createdAt : now,
      updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : now
    }
  }
}
