import { join } from 'node:path'
import { app, BrowserWindow, ipcMain, Menu, nativeTheme } from 'electron'
import { isMonthKey } from '../shared/budget.ts'
import { isThemeMode, normalizeThemeMode, resolveTheme } from '../shared/theme.ts'
import type {
  CategoryInput,
  DataFile,
  DataResult,
  EntryInput,
  ThemeState
} from '../shared/types'
import {
  changePin,
  disablePin,
  enablePin,
  hasPin,
  isPinDisabled,
  isUnlocked,
  lock,
  resetPin,
  setupPin,
  verifyPin
} from './auth'
import {
  applyImport,
  createManualBackup,
  ensureDailyBackup,
  getBackupDir,
  listBackups,
  pickImport,
  previewBackup,
  restoreBackup
} from './backups'
import {
  addCategory,
  addEntry,
  deleteCategory,
  deleteEntry,
  setBudget,
  updateEntry
} from './data-ops'
import { exportCsv } from './export'
import {
  getDataPath,
  getSettingsPath,
  loadData,
  loadSettings,
  saveData,
  saveSettings
} from './storage'

app.setName('ExpenseTracker')

let mainWindow: BrowserWindow | null = null

function getThemeState(): ThemeState {
  return {
    mode: normalizeThemeMode(loadSettings().theme),
    system: nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
  }
}

function createWindow(): void {
  const theme = getThemeState()
  const dark = resolveTheme(theme.mode, theme.system) === 'dark'

  mainWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 900,
    minHeight: 620,
    show: false,
    title: 'Трекер расходов',
    backgroundColor: dark ? '#0f131b' : '#f3f5f9',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const currentUrl = mainWindow?.webContents.getURL()
    if (currentUrl && url !== currentUrl) {
      event.preventDefault()
    }
  })

  const rendererUrl = process.env['ELECTRON_RENDERER_URL']
  if (rendererUrl) {
    mainWindow.loadURL(rendererUrl)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function mutateData(action: (data: DataFile) => DataFile): DataResult {
  try {
    if (!isUnlocked()) {
      return { ok: false, error: 'Приложение заблокировано.' }
    }
    const data = action(loadData())
    saveData(data)
    return { ok: true, data }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Не удалось сохранить данные.'
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

function runDailyBackup(): void {
  try {
    ensureDailyBackup(loadData())
  } catch {
    // Если копию создать не удалось, приложение продолжает работать.
  }
}

function lockedResult(): { ok: false; error: string } {
  return { ok: false, error: 'Приложение заблокировано.' }
}

function registerIpcHandlers(): void {
  ipcMain.handle('auth:status', () => ({
    hasPin: hasPin(),
    unlocked: isUnlocked(),
    pinDisabled: isPinDisabled()
  }))

  ipcMain.handle('auth:setup', (_event, pin: unknown) => {
    const result = setupPin(typeof pin === 'string' ? pin : '')
    if (result.ok) {
      runDailyBackup()
    }
    return result
  })

  ipcMain.handle('auth:verify', (_event, pin: unknown) => {
    const result = verifyPin(typeof pin === 'string' ? pin : '')
    if (result.ok) {
      runDailyBackup()
    }
    return result
  })

  ipcMain.handle('auth:lock', () => {
    lock()
    return { ok: true }
  })

  ipcMain.handle('auth:change-pin', (_event, currentPin: unknown, newPin: unknown) => {
    if (typeof currentPin !== 'string' || typeof newPin !== 'string') {
      return { ok: false, error: 'Некорректный PIN.' }
    }
    return changePin(currentPin, newPin)
  })

  ipcMain.handle('auth:disable-pin', (_event, currentPin: unknown) => {
    if (typeof currentPin !== 'string') {
      return { ok: false, error: 'Некорректный PIN.' }
    }
    return disablePin(currentPin)
  })

  ipcMain.handle('auth:enable-pin', (_event, newPin: unknown) => {
    if (typeof newPin !== 'string') {
      return { ok: false, error: 'Некорректный PIN.' }
    }
    return enablePin(newPin)
  })

  ipcMain.handle('auth:reset-pin', () => resetPin())

  ipcMain.handle('system:paths', () => {
    try {
      return {
        dataPath: getDataPath(),
        settingsPath: getSettingsPath(),
        backupDir: getBackupDir()
      }
    } catch (error) {
      throw new Error(errorMessage(error, 'Не удалось определить пути к данным.'))
    }
  })

  ipcMain.handle('theme:get', () => getThemeState())

  ipcMain.handle('theme:set-mode', (_event, mode: unknown) => {
    if (!isThemeMode(mode)) {
      return { ok: false, error: 'Неизвестная тема оформления.' }
    }
    try {
      const settings = loadSettings()
      settings.theme = mode
      saveSettings(settings)
      return { ok: true, state: getThemeState() }
    } catch (error) {
      return { ok: false, error: errorMessage(error, 'Не удалось сохранить тему.') }
    }
  })

  ipcMain.handle('data:get', () => {
    if (!isUnlocked()) {
      throw new Error('Приложение заблокировано.')
    }
    return loadData()
  })

  ipcMain.handle('entries:add', (_event, input: unknown) => {
    if (!isRecord(input)) {
      return { ok: false, error: 'Некорректные данные записи.' }
    }
    return mutateData((data) => addEntry(data, input as unknown as EntryInput))
  })

  ipcMain.handle('entries:update', (_event, id: unknown, input: unknown) => {
    if (typeof id !== 'string' || !isRecord(input)) {
      return { ok: false, error: 'Некорректные данные записи.' }
    }
    return mutateData((data) => updateEntry(data, id, input as unknown as EntryInput))
  })

  ipcMain.handle('entries:delete', (_event, id: unknown) => {
    if (typeof id !== 'string') {
      return { ok: false, error: 'Запись не найдена.' }
    }
    return mutateData((data) => deleteEntry(data, id))
  })

  ipcMain.handle('categories:add', (_event, input: unknown) => {
    if (!isRecord(input)) {
      return { ok: false, error: 'Некорректные данные категории.' }
    }
    return mutateData((data) => addCategory(data, input as unknown as CategoryInput))
  })

  ipcMain.handle('categories:delete', (_event, id: unknown) => {
    if (typeof id !== 'string') {
      return { ok: false, error: 'Категория не найдена.' }
    }
    return mutateData((data) => deleteCategory(data, id))
  })

  ipcMain.handle('budgets:set', (_event, month: unknown, amount: unknown) => {
    if (typeof month !== 'string' || (amount !== null && typeof amount !== 'number')) {
      return { ok: false, error: 'Некорректный лимит бюджета.' }
    }
    return mutateData((data) => setBudget(data, month, amount))
  })

  ipcMain.handle('files:export-csv', (_event, month: unknown) => {
    if (month !== null && (typeof month !== 'string' || !isMonthKey(month))) {
      return { ok: false, error: 'Некорректный месяц для экспорта.' }
    }
    if (!isUnlocked()) {
      return { ok: false, error: 'Приложение заблокировано.' }
    }
    return exportCsv(mainWindow, loadData(), month)
  })

  ipcMain.handle('backups:list', () => {
    if (!isUnlocked()) {
      return lockedResult()
    }
    try {
      return { ok: true, dir: getBackupDir(), items: listBackups() }
    } catch (error) {
      return {
        ok: false,
        error: errorMessage(error, 'Не удалось прочитать список копий.')
      }
    }
  })

  ipcMain.handle('backups:create', () => {
    if (!isUnlocked()) {
      return lockedResult()
    }
    try {
      return { ok: true, dir: getBackupDir(), item: createManualBackup() }
    } catch (error) {
      return {
        ok: false,
        error: errorMessage(error, 'Не удалось создать копию.')
      }
    }
  })

  ipcMain.handle('backups:preview', (_event, fileName: unknown) => {
    if (!isUnlocked()) {
      return lockedResult()
    }
    if (typeof fileName !== 'string') {
      return { ok: false, error: 'Копия не найдена.' }
    }
    return previewBackup(fileName)
  })

  ipcMain.handle('backups:restore', (_event, fileName: unknown) => {
    if (!isUnlocked()) {
      return lockedResult()
    }
    if (typeof fileName !== 'string') {
      return { ok: false, error: 'Копия не найдена.' }
    }
    try {
      return { ok: true, data: restoreBackup(fileName) }
    } catch (error) {
      return { ok: false, error: errorMessage(error, 'Не удалось восстановить копию.') }
    }
  })

  ipcMain.handle('backups:pick-import', () => {
    if (!isUnlocked()) {
      return lockedResult()
    }
    return pickImport(mainWindow)
  })

  ipcMain.handle('backups:apply-import', (_event, path: unknown) => {
    if (!isUnlocked()) {
      return lockedResult()
    }
    if (typeof path !== 'string') {
      return { ok: false, error: 'Файл не выбран.' }
    }
    try {
      return { ok: true, data: applyImport(path) }
    } catch (error) {
      return { ok: false, error: errorMessage(error, 'Не удалось импортировать данные.') }
    }
  })
}

const singleInstance = app.requestSingleInstanceLock()

if (!singleInstance) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore()
      }
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    registerIpcHandlers()
    createWindow()

    nativeTheme.on('updated', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(
          'theme:system-changed',
          nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
        )
      }
    })

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow()
      }
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })
}
