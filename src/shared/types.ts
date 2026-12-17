export type EntryType = 'expense' | 'income'

/** Оформление приложения: как в Windows, всегда светлое или всегда тёмное. */
export type ThemeMode = 'auto' | 'light' | 'dark'

export type ResolvedTheme = 'light' | 'dark'

export interface ThemeState {
  mode: ThemeMode
  system: ResolvedTheme
}

export interface Entry {
  id: string
  type: EntryType
  /** Сумма в копейках. */
  amount: number
  /** Календарная дата в формате YYYY-MM-DD. */
  date: string
  categoryId: string
  comment: string
  createdAt: string
  updatedAt: string
}

export interface Category {
  id: string
  name: string
  type: EntryType
  isDefault: boolean
}

export interface DataFile {
  version: 1
  entries: Entry[]
  categories: Category[]
  /** Лимиты по месяцам, сумма в копейках. Ключ — YYYY-MM. */
  budgets: Record<string, number>
  createdAt: string
  updatedAt: string
}

export interface SettingsFile {
  version: 1
  pinHash: string | null
  pinSalt: string | null
  /** true — вход по PIN отключён в настройках, приложение открывается сразу. */
  pinDisabled: boolean
  /** Выбранное оформление; auto — как в Windows. */
  theme: ThemeMode
  failedAttempts: number
  lockedUntil: string | null
  lastBackupDate: string | null
}

export interface EntryInput {
  type: EntryType
  /** Сумма в копейках. */
  amount: number
  date: string
  categoryId: string
  comment: string
}

export interface CategoryInput {
  name: string
  type: EntryType
}

export interface AuthStatus {
  hasPin: boolean
  unlocked: boolean
  pinDisabled: boolean
}

export interface VerifyResult {
  ok: boolean
  remainingAttempts: number
  lockedUntil: string | null
  error?: string
}

export type DataResult =
  | { ok: true; data: DataFile }
  | { ok: false; error: string }

export type ExportResult =
  | { ok: true; canceled: boolean; path?: string }
  | { ok: false; error: string }

export interface BackupInfo {
  fileName: string
  createdAt: string
  size: number
}

export interface BackupSummary {
  fileName: string
  createdAt: string
  entries: number
  categories: number
  periodFrom: string | null
  periodTo: string | null
  income: number
  expense: number
}

export type BackupListResult =
  | { ok: true; dir: string; items: BackupInfo[] }
  | { ok: false; error: string }

export type BackupCreateResult =
  | { ok: true; dir: string; item: BackupInfo }
  | { ok: false; error: string }

export type BackupPreviewResult =
  | { ok: true; summary: BackupSummary }
  | { ok: false; error: string }

export type ImportPickResult =
  | { ok: true; canceled: boolean; path?: string; summary?: BackupSummary }
  | { ok: false; error: string }

export interface PathsInfo {
  dataPath: string
  settingsPath: string
  backupDir: string
}

export interface Api {
  auth: {
    status: () => Promise<AuthStatus>
    setup: (pin: string) => Promise<{ ok: boolean; error?: string }>
    verify: (pin: string) => Promise<VerifyResult>
    lock: () => Promise<{ ok: boolean }>
    changePin: (currentPin: string, newPin: string) => Promise<{ ok: boolean; error?: string }>
    disablePin: (currentPin: string) => Promise<{ ok: boolean; error?: string }>
    enablePin: (newPin: string) => Promise<{ ok: boolean; error?: string }>
    resetPin: () => Promise<{ ok: boolean; error?: string }>
  }
  data: {
    get: () => Promise<DataFile>
  }
  entries: {
    add: (input: EntryInput) => Promise<DataResult>
    update: (id: string, input: EntryInput) => Promise<DataResult>
    delete: (id: string) => Promise<DataResult>
  }
  categories: {
    add: (input: CategoryInput) => Promise<DataResult>
    delete: (id: string) => Promise<DataResult>
  }
  budgets: {
    set: (month: string, amount: number | null) => Promise<DataResult>
  }
  files: {
    exportCsv: (month: string | null) => Promise<ExportResult>
  }
  backups: {
    list: () => Promise<BackupListResult>
    create: () => Promise<BackupCreateResult>
    preview: (fileName: string) => Promise<BackupPreviewResult>
    restore: (fileName: string) => Promise<DataResult>
    pickImport: () => Promise<ImportPickResult>
    applyImport: (path: string) => Promise<DataResult>
  }
  system: {
    paths: () => Promise<PathsInfo>
  }
  theme: {
    get: () => Promise<ThemeState>
    setMode: (mode: ThemeMode) => Promise<{ ok: boolean; error?: string; state?: ThemeState }>
    onSystemChange: (callback: (system: ResolvedTheme) => void) => () => void
  }
}
