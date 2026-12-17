import {
  closeSync,
  copyFileSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import { createDefaultData } from '../shared/defaults'
import type { DataFile, SettingsFile } from '../shared/types'

const DATA_FILE = 'data.json'
const SETTINGS_FILE = 'settings.json'

function nowIso(): string {
  return new Date().toISOString()
}

export function getDataDir(): string {
  const dir = app.getPath('userData')
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  return dir
}

export function getDataPath(): string {
  return join(getDataDir(), DATA_FILE)
}

export function getSettingsPath(): string {
  return join(getDataDir(), SETTINGS_FILE)
}

function atomicWrite(path: string, content: string): void {
  const tempPath = `${path}.tmp`
  const handle = openSync(tempPath, 'w')
  try {
    writeFileSync(handle, content, 'utf8')
    fsyncSync(handle)
  } finally {
    closeSync(handle)
  }
  renameSync(tempPath, path)
}

function readJson<T>(path: string): T | null {
  if (!existsSync(path)) {
    return null
  }
  const raw = readFileSync(path, 'utf8')
  if (!raw.trim()) {
    return null
  }
  return JSON.parse(raw) as T
}

export function loadData(): DataFile {
  const path = getDataPath()
  const existing = readJson<DataFile>(path)

  if (!existing) {
    const data = createDefaultData()
    saveData(data)
    return data
  }

  if (!Array.isArray(existing.entries) || !Array.isArray(existing.categories)) {
    throw new Error('Файл данных повреждён. Восстановите его из резервной копии.')
  }

  return {
    ...existing,
    budgets: existing.budgets ?? {}
  }
}

export function saveData(data: DataFile): void {
  const path = getDataPath()
  data.updatedAt = nowIso()

  if (existsSync(path)) {
    copyFileSync(path, `${path}.prev`)
  }

  atomicWrite(path, JSON.stringify(data, null, 2))
}

const DEFAULT_SETTINGS: SettingsFile = {
  version: 1,
  pinHash: null,
  pinSalt: null,
  pinDisabled: false,
  theme: 'auto',
  failedAttempts: 0,
  lockedUntil: null,
  lastBackupDate: null
}

export function loadSettings(): SettingsFile {
  const path = getSettingsPath()
  const existing = readJson<SettingsFile>(path)

  if (!existing) {
    saveSettings(DEFAULT_SETTINGS)
    return { ...DEFAULT_SETTINGS }
  }

  return { ...DEFAULT_SETTINGS, ...existing }
}

export function saveSettings(settings: SettingsFile): void {
  atomicWrite(getSettingsPath(), JSON.stringify(settings, null, 2))
}
