import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs'
import { basename, join } from 'node:path'
import { app, dialog } from 'electron'
import type { BrowserWindow, OpenDialogOptions } from 'electron'
import {
  backupFileName,
  isBackupFileName,
  localDateStamp,
  parseBackupTime,
  selectBackupsToDelete
} from '../shared/backup-files.ts'
import type {
  BackupInfo,
  BackupPreviewResult,
  BackupSummary,
  DataFile,
  ImportPickResult
} from '../shared/types'
import { validateDataFile } from '../shared/validate.ts'
import { loadData, loadSettings, saveData, saveSettings } from './storage'

const KEEP_BACKUPS = 10

function writeFileAtomic(path: string, content: string): void {
  const tempPath = `${path}.tmp`
  writeFileSync(tempPath, content, 'utf8')
  renameSync(tempPath, path)
}

export function getBackupDir(): string {
  const dir = join(app.getPath('documents'), 'Expense Tracker', 'Backups')
  mkdirSync(dir, { recursive: true })
  return dir
}

export function listBackups(): BackupInfo[] {
  const dir = getBackupDir()

  return readdirSync(dir)
    .filter((fileName) => isBackupFileName(fileName))
    .map((fileName) => {
      const stats = statSync(join(dir, fileName))
      return {
        fileName,
        createdAt: parseBackupTime(fileName) ?? stats.mtime.toISOString(),
        size: stats.size
      }
    })
    .sort((a, b) => b.fileName.localeCompare(a.fileName))
}

export function createBackup(data: DataFile): BackupInfo {
  const dir = getBackupDir()
  const fileName = backupFileName()
  const path = join(dir, fileName)

  writeFileAtomic(path, JSON.stringify(data, null, 2))

  const stats = statSync(path)
  return {
    fileName,
    createdAt: parseBackupTime(fileName) ?? stats.mtime.toISOString(),
    size: stats.size
  }
}

export function pruneBackups(keep = KEEP_BACKUPS): void {
  const dir = getBackupDir()
  const items = listBackups()
  const toDelete = selectBackupsToDelete(
    items.map((item) => item.fileName),
    keep
  )

  for (const fileName of toDelete) {
    try {
      unlinkSync(join(dir, fileName))
    } catch {
      // Если файл занят или уже удалён — не мешаем работе приложения.
    }
  }
}

export function ensureDailyBackup(data: DataFile): boolean {
  const settings = loadSettings()
  const today = localDateStamp()

  if (settings.lastBackupDate === today) {
    return false
  }

  if (data.entries.length === 0 && Object.keys(data.budgets).length === 0) {
    return false
  }

  createBackup(data)
  pruneBackups()

  settings.lastBackupDate = today
  saveSettings(settings)
  return true
}

export function createManualBackup(): BackupInfo {
  const item = createBackup(loadData())
  pruneBackups()

  const settings = loadSettings()
  settings.lastBackupDate = localDateStamp()
  saveSettings(settings)

  return item
}

function summarize(
  fileName: string,
  createdAt: string,
  data: DataFile
): BackupSummary {
  let income = 0
  let expense = 0
  let periodFrom: string | null = null
  let periodTo: string | null = null

  for (const entry of data.entries) {
    if (entry.type === 'income') {
      income += entry.amount
    } else {
      expense += entry.amount
    }

    if (!periodFrom || entry.date < periodFrom) {
      periodFrom = entry.date
    }
    if (!periodTo || entry.date > periodTo) {
      periodTo = entry.date
    }
  }

  return {
    fileName,
    createdAt,
    entries: data.entries.length,
    categories: data.categories.length,
    periodFrom,
    periodTo,
    income,
    expense
  }
}

function readBackup(fileName: string): DataFile {
  if (!isBackupFileName(fileName)) {
    throw new Error('Копия не найдена.')
  }

  const path = join(getBackupDir(), fileName)
  if (!existsSync(path)) {
    throw new Error('Копия не найдена.')
  }

  const result = validateDataFile(JSON.parse(readFileSync(path, 'utf8')))
  if (!result.ok) {
    throw new Error(result.error)
  }
  return result.data
}

export function previewBackup(fileName: string): BackupPreviewResult {
  try {
    const data = readBackup(fileName)
    const createdAt = parseBackupTime(fileName) ?? new Date().toISOString()
    return { ok: true, summary: summarize(fileName, createdAt, data) }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Не удалось прочитать копию.'
    }
  }
}

export function restoreBackup(fileName: string): DataFile {
  const restored = readBackup(fileName)

  createBackup(loadData())
  pruneBackups()
  saveData(restored)

  return restored
}

function readImport(path: string): DataFile {
  let parsed: unknown

  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    throw new Error('Не удалось открыть файл. Нужен JSON-файл копии трекера.')
  }

  const result = validateDataFile(parsed)
  if (!result.ok) {
    throw new Error(result.error)
  }
  return result.data
}

export async function pickImport(
  window: BrowserWindow | null
): Promise<ImportPickResult> {
  const options: OpenDialogOptions = {
    title: 'Выберите копию данных',
    properties: ['openFile'],
    filters: [{ name: 'Копия данных', extensions: ['json'] }]
  }

  const result = window
    ? await dialog.showOpenDialog(window, options)
    : await dialog.showOpenDialog(options)

  if (result.canceled || result.filePaths.length === 0) {
    return { ok: true, canceled: true }
  }

  const path = result.filePaths[0]

  try {
    const data = readImport(path)
    const stats = statSync(path)
    return {
      ok: true,
      canceled: false,
      path,
      summary: summarize(basename(path), stats.mtime.toISOString(), data)
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Не удалось прочитать файл.'
    }
  }
}

export function applyImport(path: string): DataFile {
  const data = readImport(path)

  createBackup(loadData())
  pruneBackups()
  saveData(data)

  return data
}
