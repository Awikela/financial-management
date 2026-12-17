import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildCsv } from '../src/shared/csv.ts'
import { createDefaultData } from '../src/shared/defaults.ts'
import { addEntry } from '../src/main/data-ops.ts'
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
    comment: 'Продукты'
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

describe('buildCsv', () => {
  it('делает шапку и строки с русскими названиями', () => {
    const data = sampleData()
    const lines = buildCsv(data.entries, data.categories, null).split('\r\n')

    assert.equal(lines[0], '"Дата";"Тип";"Категория";"Сумма";"Комментарий"')
    assert.equal(lines.length, 4)
    assert.equal(lines[1], '"05.11.2026";"Расход";"Еда";"1000,00";"Продукты"')
    assert.equal(lines[2], '"10.12.2026";"Доход";"Зарплата";"5000,00";"Зарплата"')
    assert.equal(lines[3], '"13.12.2026";"Расход";"Еда";"250,50";"Обед в кафе"')
  })

  it('фильтрует по месяцу', () => {
    const data = sampleData()
    const lines = buildCsv(data.entries, data.categories, '2026-11').split('\r\n')

    assert.equal(lines.length, 2)
    assert.match(lines[1], /^"05\.11\.2026"/)
  })

  it('экранирует кавычки, точки с запятой и переносы строк', () => {
    const data = addEntry(createDefaultData(), {
      type: 'expense',
      amount: 1_500,
      date: '2026-12-01',
      categoryId: 'expense-food',
      comment: 'Обед; "кафе"\nрядом'
    })

    const line = buildCsv(data.entries, data.categories, null).split('\r\n')[1]
    assert.equal(line, '"01.12.2026";"Расход";"Еда";"15,00";"Обед; ""кафе"" рядом"')
  })

  it('сортирует записи по дате от старых к новым', () => {
    const data = sampleData()
    const dates = buildCsv(data.entries, data.categories, null)
      .split('\r\n')
      .slice(1)
      .map((line) => line.slice(1, 11))

    assert.deepEqual(dates, ['05.11.2026', '10.12.2026', '13.12.2026'])
  })
})
