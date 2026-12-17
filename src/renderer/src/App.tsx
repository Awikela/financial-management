import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { calculateBudget } from '../../shared/budget'
import { searchEntries } from '../../shared/search'
import type { SearchScope } from '../../shared/search'
import { resolveTheme } from '../../shared/theme'
import type {
  DataFile,
  Entry,
  ResolvedTheme,
  ThemeMode
} from '../../shared/types'
import { BackupsDialog } from './components/BackupsDialog'
import { BudgetCard } from './components/BudgetCard'
import { BudgetDialog } from './components/BudgetDialog'
import { CategoryManager } from './components/CategoryManager'
import { ConfirmDialog } from './components/ConfirmDialog'
import { EntryForm } from './components/EntryForm'
import { ExpenseChart } from './components/ExpenseChart'
import { ExportDialog } from './components/ExportDialog'
import { SettingsDialog } from './components/SettingsDialog'
import { formatEntryDate, todayIso } from './lib/date'
import { formatKopecks } from './lib/money'
import { formatMonth, monthKey, shiftMonth } from './lib/month'

type Screen = 'loading' | 'setup' | 'locked' | 'unlocked' | 'error'

export default function App(): ReactNode {
  const [screen, setScreen] = useState<Screen>('loading')
  const [data, setData] = useState<DataFile | null>(null)
  const [fatalError, setFatalError] = useState('')
  const [pinEnabled, setPinEnabled] = useState(true)
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('expense-theme')
      return saved === 'light' || saved === 'dark' || saved === 'auto' ? saved : 'auto'
    } catch {
      return 'auto'
    }
  })
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  )

  useEffect(() => {
    const resolved = resolveTheme(themeMode, systemTheme)
    document.documentElement.dataset.theme = resolved
    try {
      localStorage.setItem('expense-theme', themeMode)
    } catch {
      // Если localStorage недоступен, тема всё равно применится в текущем сеансе.
    }
  }, [themeMode, systemTheme])

  useEffect(() => {
    let active = true

    void (async () => {
      try {
        const state = await window.api.theme.get()
        if (!active) {
          return
        }
        setThemeMode(state.mode)
        setSystemTheme(state.system)
      } catch {
        // Тема из настроек недоступна — остаёмся на теме из localStorage.
      }
    })()

    const unsubscribe = window.api.theme.onSystemChange((system) => {
      setSystemTheme(system)
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const handleThemeChange = useCallback(
    async (mode: ThemeMode): Promise<{ ok: boolean; error?: string }> => {
      setThemeMode(mode)
      try {
        const result = await window.api.theme.setMode(mode)
        if (!result.ok) {
          return { ok: false, error: result.error ?? 'Не удалось сохранить тему.' }
        }
        if (result.state) {
          setSystemTheme(result.state.system)
        }
        return { ok: true }
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Не удалось сохранить тему.'
        }
      }
    },
    []
  )

  const loadData = useCallback(async () => {
    const loaded = await window.api.data.get()
    setData(loaded)
    setScreen('unlocked')
  }, [])

  useEffect(() => {
    let active = true

    void (async () => {
      try {
        const status = await window.api.auth.status()
        if (!active) {
          return
        }

        setPinEnabled(status.hasPin)

        if (status.unlocked || status.pinDisabled) {
          await loadData()
          return
        }

        if (!status.hasPin) {
          setScreen('setup')
          return
        }

        setScreen('locked')
      } catch (error) {
        if (!active) {
          return
        }
        setFatalError(error instanceof Error ? error.message : 'Не удалось запустить приложение.')
        setScreen('error')
      }
    })()

    return () => {
      active = false
    }
  }, [loadData])

  const handleLock = useCallback(async () => {
    if (!pinEnabled) {
      return
    }
    await window.api.auth.lock()
    setData(null)
    setScreen('locked')
  }, [pinEnabled])

  if (screen === 'loading') {
    return (
      <div className="center-screen">
        <div className="spinner" />
        <p>Загрузка…</p>
      </div>
    )
  }

  if (screen === 'error') {
    return (
      <main className="auth-screen">
        <section className="auth-card">
          <div className="brand-mark">₽</div>
          <h1>Не удалось запустить</h1>
          <p className="auth-subtitle">{fatalError}</p>
          <p className="hint">Попробуйте закрыть и открыть приложение снова.</p>
        </section>
      </main>
    )
  }

  if (screen === 'setup') {
    return (
      <PinSetup
        onDone={async () => {
          setPinEnabled(true)
          await loadData()
        }}
      />
    )
  }

  if (screen === 'locked') {
    return (
      <PinLock
        onDone={loadData}
        onReset={async () => {
          setPinEnabled(false)
          await loadData()
        }}
      />
    )
  }

  if (!data) {
    return (
      <div className="center-screen">
        <div className="spinner" />
        <p>Загрузка данных…</p>
      </div>
    )
  }

  return (
    <Dashboard
      data={data}
      pinEnabled={pinEnabled}
      themeMode={themeMode}
      onThemeChange={handleThemeChange}
      onDataChange={(next) => setData(next)}
      onPinEnabledChange={setPinEnabled}
      onLock={handleLock}
    />
  )
}

function AuthLayout({
  title,
  subtitle,
  children
}: {
  title: string
  subtitle: string
  children: ReactNode
}): ReactNode {
  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="brand-mark">₽</div>
        <h1>{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>
        {children}
        <p className="auth-footer">Данные хранятся только на этом компьютере</p>
      </section>
    </main>
  )
}

function PinSetup({ onDone }: { onDone: () => Promise<void> }): ReactNode {
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')

    if (!/^\d{4,6}$/.test(pin)) {
      setError('PIN должен состоять из 4–6 цифр.')
      return
    }

    if (pin !== confirmPin) {
      setError('PIN и подтверждение не совпадают.')
      return
    }

    setBusy(true)
    try {
      const result = await window.api.auth.setup(pin)
      if (!result.ok) {
        setError(result.error ?? 'Не удалось сохранить PIN.')
        return
      }
      await onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить PIN.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Первый запуск"
      subtitle="Придумайте PIN из 4–6 цифр. Он будет спрашиваться при каждом запуске приложения."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="field">
          <span>PIN</span>
          <input
            autoFocus
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={6}
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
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
            onChange={(event) => setConfirmPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </label>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button className="primary-button" type="submit" disabled={busy}>
          {busy ? 'Сохраняем…' : 'Сохранить PIN'}
        </button>

        <p className="hint">PIN — это замок от случайных глаз. Он не шифрует файл данных.</p>
      </form>
    </AuthLayout>
  )
}

function PinLock({
  onDone,
  onReset
}: {
  onDone: () => Promise<void>
  onReset: () => Promise<void>
}): ReactNode {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [lockedUntil, setLockedUntil] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [resetting, setResetting] = useState(false)
  const [resetBusy, setResetBusy] = useState(false)
  const [resetError, setResetError] = useState('')

  useEffect(() => {
    if (!lockedUntil) {
      return
    }
    const timer = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [lockedUntil])

  const secondsLeft = lockedUntil
    ? Math.max(0, Math.ceil((Date.parse(lockedUntil) - now) / 1000))
    : 0

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (secondsLeft > 0) {
      return
    }

    setError('')
    setBusy(true)
    try {
      const result = await window.api.auth.verify(pin)
      if (result.ok) {
        await onDone()
        return
      }
      setError(result.error ?? 'Неверный PIN.')
      setLockedUntil(result.lockedUntil)
      setPin('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось проверить PIN.')
    } finally {
      setBusy(false)
    }
  }

  async function handleReset(): Promise<void> {
    setResetBusy(true)
    setResetError('')
    try {
      const result = await window.api.auth.resetPin()
      if (!result.ok) {
        setResetError(result.error ?? 'Не удалось сбросить PIN.')
        return
      }
      await onReset()
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Не удалось сбросить PIN.')
    } finally {
      setResetBusy(false)
    }
  }

  return (
    <AuthLayout title="Вход" subtitle="Введите PIN, чтобы открыть трекер расходов.">
      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="field">
          <span>PIN</span>
          <input
            autoFocus
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            maxLength={6}
            value={pin}
            disabled={secondsLeft > 0}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </label>

        {secondsLeft > 0 ? (
          <p className="form-error" role="alert">
            Слишком много попыток. Повторите через {secondsLeft} с.
          </p>
        ) : (
          error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )
        )}

        <button className="primary-button" type="submit" disabled={busy || secondsLeft > 0}>
          {busy ? 'Проверяем…' : 'Открыть'}
        </button>

        <p className="hint">Если PIN забыт, данные останутся в файле. PIN можно будет сбросить.</p>

        {!resetting ? (
          <button
            type="button"
            className="text-button-inline danger-text"
            onClick={() => {
              setResetting(true)
              setResetError('')
            }}
          >
            Забыли PIN?
          </button>
        ) : (
          <div className="reset-box">
            <p>
              Сброс отключит PIN и сразу откроет приложение. Записи останутся на месте, но
              старый PIN перестанет действовать.
            </p>
            <p>
              Сброс не требует старого PIN — это замок от случайных глаз, а не шифрование.
            </p>

            {resetError && (
              <p className="form-error" role="alert">
                {resetError}
              </p>
            )}

            <div className="form-actions">
              <button
                type="button"
                className="ghost-button"
                onClick={() => {
                  setResetting(false)
                  setResetError('')
                }}
                disabled={resetBusy}
              >
                Отмена
              </button>
              <button
                type="button"
                className="danger-button"
                onClick={() => void handleReset()}
                disabled={resetBusy}
              >
                {resetBusy ? 'Сбрасываем…' : 'Сбросить PIN и войти'}
              </button>
            </div>
          </div>
        )}
      </form>
    </AuthLayout>
  )
}

function Dashboard({
  data,
  pinEnabled,
  themeMode,
  onThemeChange,
  onDataChange,
  onPinEnabledChange,
  onLock
}: {
  data: DataFile
  pinEnabled: boolean
  themeMode: ThemeMode
  onThemeChange: (mode: ThemeMode) => Promise<{ ok: boolean; error?: string }>
  onDataChange: (data: DataFile) => void
  onPinEnabledChange: (enabled: boolean) => void
  onLock: () => Promise<void>
}): ReactNode {
  const currentMonth = monthKey(new Date())
  const [month, setMonth] = useState(currentMonth)
  const [formOpen, setFormOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [deletingEntry, setDeletingEntry] = useState<Entry | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [budgetOpen, setBudgetOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [backupsOpen, setBackupsOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState<SearchScope>('month')

  const categoryNames = useMemo(
    () => new Map(data.categories.map((category) => [category.id, category.name])),
    [data.categories]
  )

  const categoryName = useCallback(
    (categoryId: string) => categoryNames.get(categoryId) ?? 'Без категории',
    [categoryNames]
  )

  const monthEntries = useMemo(() => {
    return data.entries
      .filter((entry) => entry.date.startsWith(month))
      .sort(
        (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
      )
  }, [data.entries, month])

  const totals = useMemo(() => {
    let income = 0
    let expense = 0
    for (const entry of monthEntries) {
      if (entry.type === 'income') {
        income += entry.amount
      } else {
        expense += entry.amount
      }
    }
    return { income, expense, balance: income - expense }
  }, [monthEntries])

  const limit = data.budgets[month] ?? null

  const budget = useMemo(
    () => calculateBudget(limit, totals.expense),
    [limit, totals.expense]
  )

  const hasQuery = query.trim().length > 0

  const visibleEntries = useMemo(() => {
    if (!hasQuery) {
      return monthEntries
    }
    return searchEntries(data.entries, categoryName, query, scope, month)
  }, [hasQuery, monthEntries, data.entries, categoryName, query, scope, month])

  const monthExpenseByCategory = useMemo(() => {
    const sums = new Map<string, number>()
    for (const entry of monthEntries) {
      if (entry.type !== 'expense') {
        continue
      }
      sums.set(entry.categoryId, (sums.get(entry.categoryId) ?? 0) + entry.amount)
    }

    return [...sums.entries()]
      .map(([categoryId, value]) => ({ label: categoryName(categoryId), value }))
      .sort((a, b) => b.value - a.value)
  }, [monthEntries, categoryName])

  const defaultDate = month === currentMonth ? todayIso() : `${month}-01`

  function openNewEntry(): void {
    setEditingEntry(null)
    setFormOpen(true)
  }

  function openEditEntry(entry: Entry): void {
    setEditingEntry(entry)
    setFormOpen(true)
  }

  function closeForm(): void {
    setFormOpen(false)
    setEditingEntry(null)
  }

  function requestDelete(entry: Entry): void {
    setDeleteError('')
    setDeletingEntry(entry)
  }

  async function handleDelete(): Promise<void> {
    if (!deletingEntry) {
      return
    }

    setDeleteBusy(true)
    setDeleteError('')
    try {
      const result = await window.api.entries.delete(deletingEntry.id)
      if (!result.ok) {
        setDeleteError(result.error)
        return
      }
      onDataChange(result.data)
      setDeletingEntry(null)
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Не удалось удалить запись.')
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-brand">
          <div className="brand-mark small">₽</div>
          <div>
            <h1>Трекер расходов</h1>
            <p>Личный учёт доходов и расходов</p>
          </div>
        </div>
        <div className="header-actions">
          <button className="ghost-button" onClick={() => setCategoriesOpen(true)}>
            Категории
          </button>
          <button className="ghost-button" onClick={() => setExportOpen(true)}>
            Экспорт CSV
          </button>
          <button className="ghost-button" onClick={() => setBackupsOpen(true)}>
            Копии
          </button>
          <button className="ghost-button" onClick={() => setSettingsOpen(true)}>
            Настройки
          </button>
          {pinEnabled && (
            <button className="ghost-button" onClick={() => void onLock()}>
              Заблокировать
            </button>
          )}
        </div>
      </header>

      <section className="month-bar">
        <button
          className="icon-button"
          onClick={() => setMonth((value) => shiftMonth(value, -1))}
          aria-label="Предыдущий месяц"
        >
          ‹
        </button>
        <h2>{formatMonth(month)}</h2>
        <button
          className="icon-button"
          onClick={() => setMonth((value) => shiftMonth(value, 1))}
          aria-label="Следующий месяц"
        >
          ›
        </button>
        <button className="text-button" onClick={() => setMonth(currentMonth)}>
          Текущий месяц
        </button>
      </section>

      <section className="summary-grid">
        <SummaryCard label="Доходы" value={totals.income} tone="income" />
        <SummaryCard label="Расходы" value={totals.expense} tone="expense" />
        <SummaryCard
          label="Остаток"
          value={totals.balance}
          tone={totals.balance < 0 ? 'expense' : 'neutral'}
        />
      </section>

      <div className="workspace-grid">
        <section className="panel entries-panel">
          <div className="panel-header">
            <div className="panel-title">
              <h3>{hasQuery ? 'Результаты поиска' : 'Записи за месяц'}</h3>
              <span className="count">{visibleEntries.length}</span>
            </div>
            <button className="primary-button small" onClick={openNewEntry}>
              + Добавить
            </button>
          </div>

          <div className="search-bar">
            <input
              className="input search-input"
              type="search"
              placeholder="Поиск по сумме, категории или комментарию"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Поиск записей"
            />
            {hasQuery ? (
              <div className="segmented compact" role="group" aria-label="Где искать">
                <button
                  type="button"
                  className={scope === 'month' ? 'active' : ''}
                  onClick={() => setScope('month')}
                >
                  В месяце
                </button>
                <button
                  type="button"
                  className={scope === 'all' ? 'active' : ''}
                  onClick={() => setScope('all')}
                >
                  Везде
                </button>
              </div>
            ) : null}
          </div>

          {visibleEntries.length === 0 ? (
            hasQuery ? (
              <div className="empty-state">
                <div className="empty-mark">?</div>
                <h4>Ничего не найдено</h4>
                <p>Попробуйте другую сумму, категорию или слово из комментария.</p>
                <button className="ghost-button" onClick={() => setQuery('')}>
                  Сбросить поиск
                </button>
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-mark">＋</div>
                <h4>Пока нет записей</h4>
                <p>Добавьте первый расход или доход — итоги и список обновятся сразу.</p>
                <button className="primary-button small" onClick={openNewEntry}>
                  Добавить запись
                </button>
              </div>
            )
          ) : (
            <ul className="entry-list">
              {visibleEntries.map((entry) => (
                <li key={entry.id}>
                  <div
                    className="entry-row"
                    role="button"
                    tabIndex={0}
                    onClick={() => openEditEntry(entry)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        openEditEntry(entry)
                      }
                    }}
                  >
                    <span className={`entry-dot ${entry.type}`} />
                    <span className="entry-main">
                      <span className="entry-category">{categoryName(entry.categoryId)}</span>
                      {entry.comment && <span className="entry-comment">{entry.comment}</span>}
                    </span>
                    <span className="entry-date">{formatEntryDate(entry.date)}</span>
                    <span className={`entry-amount ${entry.type}`}>
                      {entry.type === 'income' ? '+' : '−'}
                      {formatKopecks(entry.amount)}
                    </span>
                    <button
                      type="button"
                      className="row-delete"
                      onClick={(event) => {
                        event.stopPropagation()
                        requestDelete(entry)
                      }}
                      aria-label="Удалить запись"
                      title="Удалить запись"
                    >
                      ×
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="side-column">
          <BudgetCard budget={budget} onEdit={() => setBudgetOpen(true)} />

          <section className="panel chart-card">
            <div className="panel-header">
              <h3>Расходы по категориям</h3>
              <span className="chart-total">{formatKopecks(totals.expense)}</span>
            </div>

            {monthExpenseByCategory.length === 0 ? (
              <p className="chart-empty">
                В этом месяце ещё нет расходов — график появится после первой записи.
              </p>
            ) : (
              <ExpenseChart slices={monthExpenseByCategory} />
            )}
          </section>
        </aside>
      </div>

      <footer className="app-footer">
        <span>Данные хранятся только на этом компьютере</span>
        <span>Версия 0.7.0</span>
      </footer>

      {formOpen && (
        <EntryForm
          data={data}
          entry={editingEntry}
          defaultDate={defaultDate}
          onClose={closeForm}
          onSaved={(nextData, entryMonth) => {
            onDataChange(nextData)
            if (entryMonth !== month) {
              setMonth(entryMonth)
            }
            closeForm()
          }}
        />
      )}

      {categoriesOpen && (
        <CategoryManager
          data={data}
          onClose={() => setCategoriesOpen(false)}
          onSaved={onDataChange}
        />
      )}

      {budgetOpen && (
        <BudgetDialog
          month={month}
          limit={limit}
          onClose={() => setBudgetOpen(false)}
          onSaved={onDataChange}
        />
      )}

      {exportOpen && (
        <ExportDialog
          month={month}
          totalCount={data.entries.length}
          monthCount={monthEntries.length}
          onClose={() => setExportOpen(false)}
        />
      )}

      {backupsOpen && (
        <BackupsDialog
          onClose={() => setBackupsOpen(false)}
          onRestored={onDataChange}
        />
      )}

      {settingsOpen && (
        <SettingsDialog
          pinEnabled={pinEnabled}
          theme={themeMode}
          onThemeChange={onThemeChange}
          onClose={() => setSettingsOpen(false)}
          onPinEnabledChange={onPinEnabledChange}
        />
      )}

      {deletingEntry && (
        <ConfirmDialog
          title="Удалить запись?"
          message={`Удалить ${
            deletingEntry.type === 'income' ? 'доход' : 'расход'
          } «${categoryName(deletingEntry.categoryId)}» на ${formatKopecks(
            deletingEntry.amount
          )}?`}
          confirmLabel="Удалить"
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => {
            if (!deleteBusy) {
              setDeletingEntry(null)
              setDeleteError('')
            }
          }}
          onConfirm={() => void handleDelete()}
        />
      )}
    </div>
  )
}

function SummaryCard({
  label,
  value,
  tone
}: {
  label: string
  value: number
  tone: 'income' | 'expense' | 'neutral'
}): ReactNode {
  return (
    <article className={`summary-card ${tone}`}>
      <span>{label}</span>
      <strong>{formatKopecks(value)}</strong>
    </article>
  )
}
