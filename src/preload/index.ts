import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import type { Api } from '../shared/types'

const api: Api = {
  auth: {
    status: () => ipcRenderer.invoke('auth:status'),
    setup: (pin) => ipcRenderer.invoke('auth:setup', pin),
    verify: (pin) => ipcRenderer.invoke('auth:verify', pin),
    lock: () => ipcRenderer.invoke('auth:lock'),
    changePin: (currentPin, newPin) => ipcRenderer.invoke('auth:change-pin', currentPin, newPin),
    disablePin: (currentPin) => ipcRenderer.invoke('auth:disable-pin', currentPin),
    enablePin: (newPin) => ipcRenderer.invoke('auth:enable-pin', newPin),
    resetPin: () => ipcRenderer.invoke('auth:reset-pin')
  },
  data: {
    get: () => ipcRenderer.invoke('data:get')
  },
  entries: {
    add: (input) => ipcRenderer.invoke('entries:add', input),
    update: (id, input) => ipcRenderer.invoke('entries:update', id, input),
    delete: (id) => ipcRenderer.invoke('entries:delete', id)
  },
  categories: {
    add: (input) => ipcRenderer.invoke('categories:add', input),
    delete: (id) => ipcRenderer.invoke('categories:delete', id)
  },
  budgets: {
    set: (month, amount) => ipcRenderer.invoke('budgets:set', month, amount)
  },
  files: {
    exportCsv: (month) => ipcRenderer.invoke('files:export-csv', month)
  },
  backups: {
    list: () => ipcRenderer.invoke('backups:list'),
    create: () => ipcRenderer.invoke('backups:create'),
    preview: (fileName) => ipcRenderer.invoke('backups:preview', fileName),
    restore: (fileName) => ipcRenderer.invoke('backups:restore', fileName),
    pickImport: () => ipcRenderer.invoke('backups:pick-import'),
    applyImport: (path) => ipcRenderer.invoke('backups:apply-import', path)
  },
  system: {
    paths: () => ipcRenderer.invoke('system:paths')
  },
  theme: {
    get: () => ipcRenderer.invoke('theme:get'),
    setMode: (mode) => ipcRenderer.invoke('theme:set-mode', mode),
    onSystemChange: (callback) => {
      const listener = (_event: IpcRendererEvent, system: 'light' | 'dark'): void => {
        callback(system)
      }
      ipcRenderer.on('theme:system-changed', listener)
      return () => ipcRenderer.removeListener('theme:system-changed', listener)
    }
  }
}

contextBridge.exposeInMainWorld('api', api)
