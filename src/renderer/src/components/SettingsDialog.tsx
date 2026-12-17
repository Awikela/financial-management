import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { isValidPin, normalizePinInput } from '../../../shared/pin'
import type { PathsInfo, ThemeMode } from '../../../shared/types'
import { Modal } from './Modal'

export function SettingsDialog({
  pinEnabled,
  theme,
  onThemeChange,
  onClose,
  onPinEnabledChange
}: {
  pinEnabled: boolean
  theme: ThemeMode
  onThemeChange: (mode: ThemeMode) => Promise<{ ok: boolean; error?: string }>
  onClose: () => void
  onPinEnabledChange: (enabled: boolean) => void
}): ReactNode {
  const [paths, setPaths] = useState<PathsInfo | null>(null)
  const [pathsError, setPathsError] = useState('')

  useEffect(() => {
    let active = true

    void (async () => {
      try {
        const result = await window.api.system.paths()
        if (active) {
          setPaths(result)
        }
      } catch (err) {
        if (active) {
          setPathsError(err instanceof Error ? err.message : 'Не удалось узнать пути к файлам.')
        }
      }
    })()

    return () => {
      active = false
    }
  }, [])

  return (
    <Modal title="Настройки" onClose={onClose} wide>
      <div className="settings-body">
        <section className="settings-section">
          <h3>PIN для входа</h3>
          {pinEnabled ? (
            <ChangePin
              onDisabled={() => onPinEnabledChange(false)}
              onChanged={() => onPinEnabledChange(true)}
            />
          ) : (
            <EnablePin onEnabled={() => onPinEnabledChange(true)} />
          )}
        </section>

        <section className="settings-section">
          <h3>Оформление</h3>
          <ThemeSwitch theme={theme} onThemeChange={onThemeChange} />
        </section>

        <section className="settings-section">
          <h3>Где лежат данные</h3>
          {paths ? (
            <dl className="path-list">
              <div>
                <dt>Записи, категории, лимиты</dt>
                <dd>
                  <code>{paths.dataPath}</code>
                </dd>
              </div>
              <div>
                <dt>Настройки и PIN</dt>
                <dd>
                  <code>{paths.settingsPath}</code>
                </dd>
              </div>
              <div>
                <dt>Резервные копии</dt>
                <dd>
                  <code>{paths.backupDir}</code>
                </dd>
              </div>
            </dl>
          ) : pathsError ? (
            <p className="form-error" role="alert">
              {pathsError}
            </p>
          ) : (
            <p className="hint">Загружаем пути к файлам…</p>
          )}

          <p className="settings-note">
            Данные хранятся только на этом компьютере. Ничего не отправляется в интернет.
          </p>
        </section>
      </div>
    </Modal>
  )
}

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: 'auto', label: 'Как в Windows' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' }
]

function ThemeSwitch({
  theme,
  onThemeChange
}: {
  theme: ThemeMode
  onThemeChange: (mode: ThemeMode) => Promise<{ ok: boolean; error?: string }>
}): ReactNode {
  const [busy, setBusy] = useState<ThemeMode | null>(null)
  const [error, setError] = useState('')

  async function select(mode: ThemeMode): Promise<void> {
    if (mode === theme || busy !== null) {
      return
    }

    setBusy(mode)
    setError('')
    try {
      const result = await onThemeChange(mode)
      if (!result.ok) {
        setError(result.error ?? 'Не удалось сохранить тему.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить тему.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <p className="settings-note">
        «Как в Windows» подстраивается под оформление системы. Светлую или тёмную тему можно
        выбрать вручную — она сохранится для следующих запусков.
      </p>

      <div className="segmented three" role="group" aria-label="Тема оформления">
        {THEME_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={theme === option.value ? 'active' : ''}
            onClick={() => void select(option.value)}
            disabled={busy !== null}
            aria-pressed={theme === option.value}
          >
            {busy === option.value ? '…' : option.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

function ChangePin({  onChanged,
  onDisabled
}: {
  onChanged: () => void
  onDisabled: () => void
}): ReactNode {
  const [currentPin, setCurrentPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [disabling, setDisabling] = useState(false)
  const [disablePin, setDisablePin] = useState('')
  const [disableError, setDisableError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')
    setNotice('')

    if (!isValidPin(newPin)) {
      setError('Новый PIN должен состоять из 4–6 цифр.')
      return
    }
    if (newPin !== confirmPin) {
      setError('Новый PIN и подтверждение не совпадают.')
      return
    }

    setBusy(true)
    try {
      const result = await window.api.auth.changePin(currentPin, newPin)
      if (!result.ok) {
        setError(result.error ?? 'Не удалось сменить PIN.')
        return
      }
      setCurrentPin('')
      setNewPin('')
      setConfirmPin('')
      setNotice('PIN изменён.')
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сменить PIN.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDisable(): Promise<void> {
    setDisableError('')

    if (!/^\d{4,6}$/.test(disablePin)) {
      setDisableError('Введите текущий PIN.')
      return
    }

    setBusy(true)
    try {
      const result = await window.api.auth.disablePin(disablePin)
      if (!result.ok) {
        setDisableError(result.error ?? 'Не удалось отключить PIN.')
        return
      }
      setDisablePin('')
      setDisabling(false)
      onDisabled()
    } catch (err) {
      setDisableError(err instanceof Error ? err.message : 'Не удалось отключить PIN.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <p className="settings-note">
        PIN спрашивается при каждом запуске. Это замок от случайных глаз, а не шифрование файла.
      </p>

      <form className="settings-form" onSubmit={handleSubmit}>
        <label className="field">
          <span>Текущий PIN</span>
          <input
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            maxLength={6}
            value={currentPin}
            onChange={(event) => setCurrentPin(normalizePinInput(event.target.value))}
          />
        </label>

        <div className="field-row">
          <label className="field">
            <span>Новый PIN</span>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={6}
              value={newPin}
              onChange={(event) => setNewPin(normalizePinInput(event.target.value))}
            />
          </label>
          <label className="field">
            <span>Повторите новый PIN</span>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={6}
              value={confirmPin}
              onChange={(event) => setConfirmPin(normalizePinInput(event.target.value))}
            />
          </label>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {notice && (
          <p className="export-success" role="status">
            {notice}
          </p>
        )}

        <div className="settings-actions">
          <button className="primary-button small" type="submit" disabled={busy}>
            {busy ? 'Сохраняем…' : 'Сменить PIN'}
          </button>

          {!disabling && (
            <button
              type="button"
              className="text-button-inline danger-text"
              onClick={() => {
                setDisabling(true)
                setDisableError('')
                setNotice('')
              }}
              disabled={busy}
            >
              Отключить PIN
            </button>
          )}
        </div>
      </form>

      {disabling && (
        <div className="settings-danger">
          <p>
            Без PIN приложение будет открываться сразу, и любой, у кого есть доступ к этому
            компьютеру, увидит записи. Данные при этом не удаляются.
          </p>

          <label className="field">
            <span>Подтвердите текущий PIN</span>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              maxLength={6}
              value={disablePin}
              onChange={(event) => setDisablePin(normalizePinInput(event.target.value))}
            />
          </label>

          {disableError && (
            <p className="form-error" role="alert">
              {disableError}
            </p>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="ghost-button"
              onClick={() => {
                setDisabling(false)
                setDisablePin('')
                setDisableError('')
              }}
              disabled={busy}
            >
              Отмена
            </button>
            <button
              type="button"
              className="danger-button"
              onClick={() => void handleDisable()}
              disabled={busy}
            >
              {busy ? 'Отключаем…' : 'Отключить PIN'}
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function EnablePin({ onEnabled }: { onEnabled: () => void }): ReactNode {
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')
    setNotice('')

    if (!isValidPin(pin)) {
      setError('PIN должен состоять из 4–6 цифр.')
      return
    }
    if (pin !== confirmPin) {
      setError('PIN и подтверждение не совпадают.')
      return
    }

    setBusy(true)
    try {
      const result = await window.api.auth.enablePin(pin)
      if (!result.ok) {
        setError(result.error ?? 'Не удалось включить PIN.')
        return
      }
      setPin('')
      setConfirmPin('')
      setNotice('PIN включён.')
      onEnabled()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось включить PIN.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <p className="settings-note">
        Сейчас вход по PIN отключён — приложение открывается сразу. Можно снова включить защиту.
      </p>

      <form className="settings-form" onSubmit={handleSubmit}>
        <div className="field-row">
          <label className="field">
            <span>Новый PIN</span>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={6}
              value={pin}
              onChange={(event) => setPin(normalizePinInput(event.target.value))}
            />
          </label>
          <label className="field">
            <span>Повторите PIN</span>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={6}
              value={confirmPin}
              onChange={(event) => setConfirmPin(normalizePinInput(event.target.value))}
            />
          </label>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {notice && (
          <p className="export-success" role="status">
            {notice}
          </p>
        )}

        <div className="settings-actions">
          <button className="primary-button small" type="submit" disabled={busy}>
            {busy ? 'Сохраняем…' : 'Включить PIN'}
          </button>
        </div>
      </form>
    </>
  )
}
