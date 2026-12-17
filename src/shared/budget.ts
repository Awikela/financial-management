export interface BudgetInfo {
  limit: number
  spent: number
  /** Сколько ещё можно потратить, не меньше нуля. */
  remaining: number
  /** На сколько превышен лимит, не меньше нуля. */
  over: number
  /** Заполнение лимита в процентах, от 0 до 100. */
  percent: number
}

export function isMonthKey(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function calculateBudget(
  limit: number | null | undefined,
  spent: number
): BudgetInfo | null {
  if (!limit || limit <= 0) {
    return null
  }

  return {
    limit,
    spent,
    remaining: Math.max(0, limit - spent),
    over: Math.max(0, spent - limit),
    percent: Math.min(100, Math.max(0, (spent / limit) * 100))
  }
}
