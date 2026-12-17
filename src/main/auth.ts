import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { isValidPin } from '../shared/pin.ts'
import type { SettingsFile, VerifyResult } from '../shared/types'
import { loadSettings, saveSettings } from './storage'

const MAX_ATTEMPTS = 5
const LOCK_DURATION_MS = 30_000

let unlocked = false

interface PinResult {
  ok: boolean
  error?: string
}

export function isPinDisabled(): boolean {
  return loadSettings().pinDisabled === true
}

export function isUnlocked(): boolean {
  return unlocked || isPinDisabled()
}

export function lock(): void {
  if (!isPinDisabled()) {
    unlocked = false
  }
}

function hasStoredPin(): boolean {
  const settings = loadSettings()
  return Boolean(settings.pinHash && settings.pinSalt)
}

export function hasPin(): boolean {
  return hasStoredPin()
}

function storePin(settings: SettingsFile, pin: string): void {
  const salt = randomBytes(16).toString('hex')
  settings.pinSalt = salt
  settings.pinHash = scryptSync(pin, salt, 64).toString('hex')
  settings.pinDisabled = false
  settings.failedAttempts = 0
  settings.lockedUntil = null
}

function clearPin(settings: SettingsFile): void {
  settings.pinHash = null
  settings.pinSalt = null
  settings.pinDisabled = true
  settings.failedAttempts = 0
  settings.lockedUntil = null
}

export function setupPin(pin: string): PinResult {
  if (!isValidPin(pin)) {
    return { ok: false, error: 'PIN должен состоять из 4–6 цифр.' }
  }

  if (hasStoredPin()) {
    return { ok: false, error: 'PIN уже задан.' }
  }

  const settings = loadSettings()
  storePin(settings, pin)
  saveSettings(settings)

  unlocked = true
  return { ok: true }
}

export function verifyPin(pin: string): VerifyResult {
  const settings = loadSettings()

  if (!settings.pinHash || !settings.pinSalt) {
    return { ok: false, remainingAttempts: 0, lockedUntil: null, error: 'PIN не задан.' }
  }

  const now = Date.now()

  if (settings.lockedUntil) {
    const until = Date.parse(settings.lockedUntil)
    if (Number.isFinite(until) && until > now) {
      return {
        ok: false,
        remainingAttempts: 0,
        lockedUntil: settings.lockedUntil,
        error: 'Слишком много неверных попыток. Подождите.'
      }
    }
    settings.lockedUntil = null
    settings.failedAttempts = 0
    saveSettings(settings)
  }

  const hash = scryptSync(pin, settings.pinSalt, 64)
  const expected = Buffer.from(settings.pinHash, 'hex')
  const matches = hash.length === expected.length && timingSafeEqual(hash, expected)

  if (!matches) {
    settings.failedAttempts += 1
    let lockedUntil: string | null = null

    if (settings.failedAttempts >= MAX_ATTEMPTS) {
      lockedUntil = new Date(now + LOCK_DURATION_MS).toISOString()
      settings.lockedUntil = lockedUntil
    }

    saveSettings(settings)
    const remainingAttempts = Math.max(0, MAX_ATTEMPTS - settings.failedAttempts)

    return {
      ok: false,
      remainingAttempts,
      lockedUntil,
      error: lockedUntil
        ? 'Слишком много неверных попыток. Подождите 30 секунд.'
        : `Неверный PIN. Осталось попыток: ${remainingAttempts}.`
    }
  }

  settings.failedAttempts = 0
  settings.lockedUntil = null
  saveSettings(settings)

  unlocked = true
  return { ok: true, remainingAttempts: MAX_ATTEMPTS, lockedUntil: null }
}

export function changePin(currentPin: string, newPin: string): PinResult {
  if (!isValidPin(newPin)) {
    return { ok: false, error: 'Новый PIN должен состоять из 4–6 цифр.' }
  }

  if (!isUnlocked()) {
    return { ok: false, error: 'Приложение заблокировано.' }
  }

  const check = verifyPin(currentPin)
  if (!check.ok) {
    return { ok: false, error: check.error ?? 'Неверный PIN.' }
  }

  const settings = loadSettings()
  storePin(settings, newPin)
  saveSettings(settings)

  unlocked = true
  return { ok: true }
}

export function disablePin(currentPin: string): PinResult {
  if (!isUnlocked()) {
    return { ok: false, error: 'Приложение заблокировано.' }
  }

  const check = verifyPin(currentPin)
  if (!check.ok) {
    return { ok: false, error: check.error ?? 'Неверный PIN.' }
  }

  const settings = loadSettings()
  clearPin(settings)
  saveSettings(settings)

  unlocked = true
  return { ok: true }
}

export function enablePin(newPin: string): PinResult {
  if (!isValidPin(newPin)) {
    return { ok: false, error: 'PIN должен состоять из 4–6 цифр.' }
  }

  if (!isUnlocked()) {
    return { ok: false, error: 'Приложение заблокировано.' }
  }

  const settings = loadSettings()
  storePin(settings, newPin)
  saveSettings(settings)

  unlocked = true
  return { ok: true }
}

/**
 * Сброс забытого PIN. Данные не трогаются; вход по PIN отключается,
 * при следующем запуске приложение откроется сразу.
 */
export function resetPin(): PinResult {
  const settings = loadSettings()
  clearPin(settings)
  saveSettings(settings)

  unlocked = true
  return { ok: true }
}
