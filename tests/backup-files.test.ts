import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  backupFileName,
  isBackupFileName,
  localDateStamp,
  parseBackupTime,
  selectBackupsToDelete
} from '../src/shared/backup-files.ts'

describe('имена резервных копий', () => {
  it('формирует имя с датой, временем и миллисекундами', () => {
    const date = new Date(2026, 11, 13, 19, 45, 12, 345)
    assert.equal(backupFileName(date), 'data-2026-12-13-194512-345.json')
    assert.equal(localDateStamp(date), '2026-12-13')
    assert.equal(isBackupFileName(backupFileName(date)), true)
  })

  it('разбирает время из имени обратно', () => {
    const date = new Date(2026, 0, 2, 3, 4, 5, 6)
    const restored = parseBackupTime(backupFileName(date))
    assert.ok(restored)
    assert.equal(new Date(restored).getTime(), date.getTime())
  })

  it('не принимает посторонние имена', () => {
    assert.equal(isBackupFileName('data-2026-12-13.json'), false)
    assert.equal(isBackupFileName('backup.json'), false)
    assert.equal(isBackupFileName('data-2026-12-13-194512-345.json.tmp'), false)
    assert.equal(parseBackupTime('backup.json'), null)
  })

  it('оставляет только последние 10 копий', () => {
    const names = Array.from(
      { length: 12 },
      (_, index) => `data-2026-12-${String(index + 1).padStart(2, '0')}-000000-000.json`
    )

    const toDelete = selectBackupsToDelete(names, 10)
    assert.equal(toDelete.length, 2)
    assert.deepEqual(toDelete.sort(), [
      'data-2026-12-01-000000-000.json',
      'data-2026-12-02-000000-000.json'
    ])
    assert.deepEqual(selectBackupsToDelete(names.slice(0, 5), 10), [])
  })
})
