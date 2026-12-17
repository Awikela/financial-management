import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createDefaultData } from '../src/shared/defaults.ts'
import { addEntry, setBudget } from '../src/main/data-ops.ts'
import { validateDataFile } from '../src/shared/validate.ts'

function sample() {
  let data = createDefaultData()
  data = addEntry(data, {
    type: 'expense',
    amount: 25_050,
    date: '2026-12-13',
    categoryId: 'expense-food',
    comment: 'Обед'
  })
  data = setBudget(data, '2026-12', 5_000_000)
  return data
}

describe('validateDataFile', () => {
  it('принимает корректный файл данных', () => {
    const data = sample()
    const result = validateDataFile(JSON.parse(JSON.stringify(data)))

    assert.equal(result.ok, true)
    if (!result.ok) {
      return
    }
    assert.equal(result.data.entries.length, 1)
    assert.equal(result.data.categories.length, data.categories.length)
    assert.equal(result.data.budgets['2026-12'], 5_000_000)
  })

  it('отклоняет чужой или повреждённый файл', () => {
    assert.equal(validateDataFile(null).ok, false)
    assert.equal(validateDataFile({ hello: 'world' }).ok, false)
    assert.equal(validateDataFile({ version: 2, entries: [], categories: [] }).ok, false)
    assert.equal(validateDataFile({ version: 1, entries: {} }).ok, false)
  })

  it('отклоняет плохие записи и категории', () => {
    const base = sample()
    const withBadEntry = structuredClone(base) as unknown as Record<string, unknown>
    ;(withBadEntry.entries as Array<Record<string, unknown>>)[0].date = '2026-02-30'
    assert.equal(validateDataFile(withBadEntry).ok, false)

    const withBadAmount = structuredClone(base) as unknown as Record<string, unknown>
    ;(withBadAmount.entries as Array<Record<string, unknown>>)[0].amount = 10.5
    assert.equal(validateDataFile(withBadAmount).ok, false)

    const withBadCategory = structuredClone(base) as unknown as Record<string, unknown>
    ;(withBadCategory.categories as Array<Record<string, unknown>>)[0].type = 'unknown'
    assert.equal(validateDataFile(withBadCategory).ok, false)
  })

  it('отбрасывает некорректные лимиты и заполняет недостающие даты', () => {
    const data = structuredClone(sample()) as unknown as Record<string, unknown>
    data.budgets = { '2026-12': 1000, '2026-13': 500, bad: 100, '2026-11': -5 }
    delete data.createdAt

    const result = validateDataFile(data)
    assert.equal(result.ok, true)
    if (!result.ok) {
      return
    }
    assert.deepEqual(result.data.budgets, { '2026-12': 1000 })
    assert.equal(typeof result.data.createdAt, 'string')
  })
})
