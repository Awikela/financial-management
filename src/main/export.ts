import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, dialog } from 'electron'
import type { BrowserWindow } from 'electron'
import { buildCsv } from '../shared/csv.ts'
import type { DataFile, ExportResult } from '../shared/types'

const BOM = '\uFEFF'

export async function exportCsv(
  window: BrowserWindow | null,
  data: DataFile,
  month: string | null
): Promise<ExportResult> {
  const suffix = month ?? 'all'
  const defaultPath = join(app.getPath('documents'), `ExpenseTracker-${suffix}.csv`)

  const options = {
    title: 'Сохранить записи в CSV',
    defaultPath,
    filters: [{ name: 'CSV для Excel', extensions: ['csv'] }]
  }

  const result = window
    ? await dialog.showSaveDialog(window, options)
    : await dialog.showSaveDialog(options)

  if (result.canceled || !result.filePath) {
    return { ok: true, canceled: true }
  }

  try {
    const csv = BOM + buildCsv(data.entries, data.categories, month)
    writeFileSync(result.filePath, csv, 'utf8')
    return { ok: true, canceled: false, path: result.filePath }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Не удалось сохранить файл.'
    }
  }
}
