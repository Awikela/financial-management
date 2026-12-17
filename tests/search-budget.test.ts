import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { calculateBudget } from '../src/shared/budget.ts'
import { createDefaultData } from '../src/shared/defaults.ts'
import { searchEntries } from '../src/shared/search.ts'
import { addEntry, setBudget } from '../src/main/data-ops.ts'
import type { DataFile } from '../src/shared/types.ts'

function sampleData(): DataFile {
  let data = createDefaultData()
  data = addEntry(data, {
    type: 'expense',
    amount: 25_050,
    date: '2026-12-13',
    categoryId: 'expense-food',
    comment: 'Обед в кафе'
  })
  data = addEntry(data, {
    type: 'expense',
    amount: 100_000,
    date: '2026-11-05',
    categoryId: 'expense-food',
    comment: 'Продукты на неделю'
  })
  data = addEntry(data, {
    type: 'income',
    amount: 500_000,
    date: '2026-12-10',
    categoryId: 'income-salary',
    comment: 'Зарплата'
  })
  return data
}

function categoryName(categoryId: string): string {
  return (
    {
      'expense-food': 'Еда',
      'income-salary': 'Зарплата'
    }[categoryId] ?? 'Без категории'
  )
}

describe('setBudget', () => {
  it('задаёт, меняет и убирает лимит месяца', () => {
    const data = createDefaultData()

    const withLimit = setBudget(data, '2026-12', 5_000_000)
    assert.equal(withLimit.budgets['2026-12'], 5_000_000)

    const changed = setBudget(withLimit, '2026-12', 6_000_000)
    assert.equal(changed.budgets['2026-12'], 6_000_000)

    const removed = setBudget(changed, '2026-12', null)
    assert.equal(removed.budgets['2026-12'], undefined)
    assert.equal(withLimit.budgets['2026-12'], 5_000_000, 'исходные данные не меняются')
  })

  it('отклоняет плохой месяц и сумму', () => {
    const data = createDefaultData()
    assert.throws(() => setBudget(data, '2026-13', 1000), /месяц/)
    assert.throws(() => setBudget(data, 'декабрь', 1000), /месяц/)
    assert.throws(() => setBudget(data, '2026-12', 0), /больше нуля/)
    assert.throws(() => setBudget(data, '2026-12', -500), /больше нуля/)
  })
})

describe('calculateBudget', () => {
  it('возвращает null без лимита', () => {
    assert.equal(calculateBudget(null, 100), null)
    assert.equal(calculateBudget(0, 100), null)
  })

  it('считает остаток, превышение и проценты', () => {
    const ok = calculateBudget(10_000, 4_000)
    assert.ok(ok)
    assert.equal(ok.remaining, 6_000)
    assert.equal(ok.over, 0)
    assert.equal(ok.percent, 40)

    const over = calculateBudget(10_000, 12_500)
    assert.ok(over)
    assert.equal(over.remaining, 0)
    assert.equal(over.over, 2_500)
    assert.equal(over.percent, 100)
  })
})

describe('searchEntries', () => {
  it('ищет по комментарию без учёта регистра', () => {
    const data = sampleData()
    const found = searchEntries(data.entries, categoryName, 'ОБЕД', 'all', '2026-12')
    assert.equal(found.length, 1)
    assert.equal(found[0].amount, 25_050)
  })

  it('ищет по категории', () => {
    const data = sampleData()
    const found = searchEntries(data.entries, categoryName, 'еда', 'all', '2026-12')
    assert.equal(found.length, 2)
  })

  it('ищет по сумме в разных форматах', () => {
    const data = sampleData()

    for (const query of ['250,50', '250.50', '250,5', '250.5', '250']) {
      const found = searchEntries(data.entries, categoryName, query, 'all', '2026-12')
      assert.equal(found.length, 1, `запрос «${query}»`)
      assert.equal(found[0].amount, 25_050)
    }
  })

  it('ограничивает поиск выбранным месяцем', () => {
    const data = sampleData()
    const month = searchEntries(data.entries, categoryName, 'еда', 'month', '2026-11')
    const everywhere = searchEntries(data.entries, categoryName, 'еда', 'all', '2026-12')

    assert.equal(month.length, 1)
    assert.equal(month[0].date, '2026-11-05')
    assert.equal(everywhere.length, 2)
  })

  it('сортирует результаты от новых к старым', () => {
    const data = sampleData()
    const found = searchEntries(data.entries, categoryName, '', 'all', '2026-12')
    assert.deepEqual(
      found.map((entry) => entry.date),
      ['2026-12-13', '2026-12-10', '2026-11-05']
    )
  })
})
