import { randomUUID } from 'node:crypto'
import { isMonthKey } from '../shared/budget.ts'
import { isValidIsoDate } from '../shared/validate.ts'
import type {
  CategoryInput,
  DataFile,
  Entry,
  EntryInput,
  EntryType
} from '../shared/types'

const MAX_AMOUNT_KOPECKS = 100_000_000_000
const MAX_COMMENT_LENGTH = 200
const MAX_CATEGORY_NAME_LENGTH = 40

function cloneData(data: DataFile): DataFile {
  return structuredClone(data)
}

function normalizeType(value: unknown): EntryType | null {
  return value === 'expense' || value === 'income' ? value : null
}

function validateEntryInput(data: DataFile, input: EntryInput): string | null {
  const type = normalizeType(input.type)
  if (!type) {
    return 'Неизвестный тип записи.'
  }

  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    return 'Сумма должна быть больше нуля.'
  }

  if (input.amount > MAX_AMOUNT_KOPECKS) {
    return 'Слишком большая сумма.'
  }

  if (!isValidIsoDate(input.date)) {
    return 'Укажите корректную дату.'
  }

  if (typeof input.comment !== 'string' || input.comment.length > MAX_COMMENT_LENGTH) {
    return `Комментарий не должен быть длиннее ${MAX_COMMENT_LENGTH} символов.`
  }

  const category = data.categories.find((item) => item.id === input.categoryId)
  if (!category) {
    return 'Выберите категорию.'
  }

  if (category.type !== type) {
    return 'Категория не подходит к типу записи.'
  }

  return null
}

function normalizeEntryInput(input: EntryInput): EntryInput {
  return {
    type: input.type,
    amount: input.amount,
    date: input.date,
    categoryId: input.categoryId,
    comment: input.comment.trim()
  }
}

export function addEntry(data: DataFile, input: EntryInput): DataFile {
  const normalized = normalizeEntryInput(input)
  const error = validateEntryInput(data, normalized)
  if (error) {
    throw new Error(error)
  }

  const next = cloneData(data)
  const timestamp = new Date().toISOString()
  const entry: Entry = {
    id: randomUUID(),
    type: normalized.type,
    amount: normalized.amount,
    date: normalized.date,
    categoryId: normalized.categoryId,
    comment: normalized.comment,
    createdAt: timestamp,
    updatedAt: timestamp
  }

  next.entries.push(entry)
  return next
}

export function updateEntry(data: DataFile, id: string, input: EntryInput): DataFile {
  const normalized = normalizeEntryInput(input)
  const error = validateEntryInput(data, normalized)
  if (error) {
    throw new Error(error)
  }

  const next = cloneData(data)
  const index = next.entries.findIndex((entry) => entry.id === id)
  if (index === -1) {
    throw new Error('Запись не найдена.')
  }

  const current = next.entries[index]
  next.entries[index] = {
    ...current,
    type: normalized.type,
    amount: normalized.amount,
    date: normalized.date,
    categoryId: normalized.categoryId,
    comment: normalized.comment,
    updatedAt: new Date().toISOString()
  }

  return next
}

export function deleteEntry(data: DataFile, id: string): DataFile {
  const next = cloneData(data)
  const index = next.entries.findIndex((entry) => entry.id === id)
  if (index === -1) {
    throw new Error('Запись не найдена.')
  }
  next.entries.splice(index, 1)
  return next
}

export function addCategory(data: DataFile, input: CategoryInput): DataFile {
  const type = normalizeType(input.type)
  if (!type) {
    throw new Error('Неизвестный тип категории.')
  }

  const name = input.name.trim()
  if (!name) {
    throw new Error('Введите название категории.')
  }

  if (name.length > MAX_CATEGORY_NAME_LENGTH) {
    throw new Error(`Название не должно быть длиннее ${MAX_CATEGORY_NAME_LENGTH} символов.`)
  }

  const duplicate = data.categories.some(
    (category) => category.type === type && category.name.toLowerCase() === name.toLowerCase()
  )
  if (duplicate) {
    throw new Error('Такая категория уже есть.')
  }

  const next = cloneData(data)
  next.categories.push({
    id: `custom-${randomUUID()}`,
    name,
    type,
    isDefault: false
  })
  return next
}

export function deleteCategory(data: DataFile, id: string): DataFile {
  const category = data.categories.find((item) => item.id === id)
  if (!category) {
    throw new Error('Категория не найдена.')
  }

  const isUsed = data.entries.some((entry) => entry.categoryId === id)
  if (isUsed) {
    throw new Error('Нельзя удалить категорию, к которой привязаны записи.')
  }

  const next = cloneData(data)
  next.categories = next.categories.filter((item) => item.id !== id)
  return next
}

export function setBudget(
  data: DataFile,
  month: string,
  amount: number | null
): DataFile {
  if (typeof month !== 'string' || !isMonthKey(month)) {
    throw new Error('Укажите корректный месяц.')
  }

  const next = cloneData(data)

  if (amount === null) {
    delete next.budgets[month]
    return next
  }

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('Лимит должен быть больше нуля.')
  }

  if (amount > MAX_AMOUNT_KOPECKS) {
    throw new Error('Слишком большой лимит.')
  }

  next.budgets[month] = amount
  return next
}
