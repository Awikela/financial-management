import type { Category, DataFile } from './types'

export function defaultCategories(): Category[] {
  const expense = [
    ['expense-food', 'Еда'],
    ['expense-transport', 'Транспорт'],
    ['expense-home', 'Жильё'],
    ['expense-health', 'Здоровье'],
    ['expense-fun', 'Развлечения'],
    ['expense-shopping', 'Покупки'],
    ['expense-phone', 'Связь'],
    ['expense-other', 'Прочее']
  ] as const

  const income = [
    ['income-salary', 'Зарплата'],
    ['income-side', 'Подработка'],
    ['income-gifts', 'Подарки'],
    ['income-other', 'Прочее']
  ] as const

  return [
    ...expense.map(([id, name]) => ({ id, name, type: 'expense' as const, isDefault: true })),
    ...income.map(([id, name]) => ({ id, name, type: 'income' as const, isDefault: true }))
  ]
}

export function createDefaultData(): DataFile {
  const timestamp = new Date().toISOString()
  return {
    version: 1,
    entries: [],
    categories: defaultCategories(),
    budgets: {},
    createdAt: timestamp,
    updatedAt: timestamp
  }
}
