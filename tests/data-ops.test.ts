import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createDefaultData } from '../src/shared/defaults.ts'
import {
  addCategory,
  addEntry,
  deleteCategory,
  deleteEntry,
  updateEntry
} from '../src/main/data-ops.ts'
import type { DataFile, EntryInput } from '../src/shared/types.ts'

const food = 'expense-food'

function baseInput(overrides: Partial<EntryInput> = {}): EntryInput {
  return {
    type: 'expense',
    amount: 25_050,
    date: '2026-12-13',
    categoryId: food,
    comment: '  Обед  ',
    ...overrides
  }
}

describe('addEntry', () => {
  it('добавляет запись и нормализует комментарий', () => {
    const data = createDefaultData()
    const next = addEntry(data, baseInput())

    assert.equal(next.entries.length, 1)
    const entry = next.entries[0]
    assert.equal(entry.amount, 25_050)
    assert.equal(entry.comment, 'Обед')
    assert.equal(entry.categoryId, food)
    assert.ok(entry.id)
    assert.equal(entry.createdAt, entry.updatedAt)
    assert.equal(data.entries.length, 0, 'исходные данные не меняются')
  })

  it('отклоняет некорректную сумму', () => {
    const data = createDefaultData()
    assert.throws(() => addEntry(data, baseInput({ amount: 0 })), /больше нуля/)
    assert.throws(() => addEntry(data, baseInput({ amount: -100 })), /больше нуля/)
    assert.throws(() => addEntry(data, baseInput({ amount: 10.5 })), /больше нуля/)
  })

  it('отклоняет некорректную дату', () => {
    const data = createDefaultData()
    assert.throws(() => addEntry(data, baseInput({ date: '2026-02-30' })), /дату/)
    assert.throws(() => addEntry(data, baseInput({ date: '13.12.2026' })), /дату/)
  })

  it('отклоняет чужую категорию', () => {
    const data = createDefaultData()
    assert.throws(
      () => addEntry(data, baseInput({ categoryId: 'income-salary' })),
      /не подходит/
    )
    assert.throws(
      () => addEntry(data, baseInput({ categoryId: 'missing' })),
      /категорию/
    )
  })
})

describe('updateEntry', () => {
  it('меняет поля и сохраняет createdAt', () => {
    const original = addEntry(createDefaultData(), baseInput())
    const id = original.entries[0].id

    const updated = updateEntry(
      original,
      id,
      baseInput({ amount: 31_200, comment: 'Ужин', type: 'expense' })
    )

    const entry = updated.entries[0]
    assert.equal(entry.amount, 31_200)
    assert.equal(entry.comment, 'Ужин')
    assert.equal(entry.createdAt, original.entries[0].createdAt)
    assert.equal(original.entries[0].amount, 25_050)
  })

  it('падает, если записи нет', () => {
    const data = createDefaultData()
    assert.throws(() => updateEntry(data, 'missing', baseInput()), /не найдена/)
  })
})

describe('deleteEntry', () => {
  it('удаляет запись', () => {
    const original = addEntry(createDefaultData(), baseInput())
    const id = original.entries[0].id
    const next = deleteEntry(original, id)

    assert.equal(next.entries.length, 0)
    assert.equal(original.entries.length, 1)
  })

  it('падает, если записи нет', () => {
    assert.throws(() => deleteEntry(createDefaultData(), 'missing'), /не найдена/)
  })
})

describe('категории', () => {
  it('добавляет пользовательскую категорию', () => {
    const next = addCategory(createDefaultData(), { name: ' Спорт ', type: 'expense' })
    const category = next.categories.find((item) => item.name === 'Спорт')

    assert.ok(category)
    assert.equal(category.type, 'expense')
    assert.equal(category.isDefault, false)
  })

  it('не даёт добавить дубль или пустое имя', () => {
    const data = createDefaultData()
    assert.throws(() => addCategory(data, { name: 'Еда', type: 'expense' }), /уже есть/)
    assert.throws(() => addCategory(data, { name: 'еда', type: 'expense' }), /уже есть/)
    assert.throws(() => addCategory(data, { name: '   ', type: 'expense' }), /название/)
  })

  it('даёт удалить неиспользуемую категорию', () => {
    const data = addCategory(createDefaultData(), { name: 'Спорт', type: 'expense' })
    const category = data.categories.find((item) => item.name === 'Спорт')
    assert.ok(category)

    const next = deleteCategory(data, category.id)
    assert.equal(next.categories.some((item) => item.id === category.id), false)
    assert.equal(data.categories.some((item) => item.id === category.id), true)
  })

  it('не даёт удалить категорию с записями', () => {
    const data: DataFile = addEntry(createDefaultData(), baseInput())
    assert.throws(() => deleteCategory(data, food), /привязаны/)
  })
})
