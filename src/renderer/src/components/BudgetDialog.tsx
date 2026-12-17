import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { DataFile } from '../../../shared/types'
import { formatMonth } from '../lib/month'
import { kopecksToInput, parseAmountToKopecks } from '../lib/money'
import { Modal } from './Modal'

export function BudgetDialog({
  month,
  limit,
  onClose,
  onSaved
}: {
  month: string
  limit: number | null
  onClose: () => void
  onSaved: (data: DataFile) => void
}): ReactNode {
  const [amount, setAmount] = useState(limit ? kopecksToInput(limit) : '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(value: number | null): Promise<void> {
    setBusy(true)
    setError('')
    try {
      const result = await window.api.budgets.set(month, value)
      if (!result.ok) {
        setError(result.error)
        return
      }
      onSaved(result.data)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить лимит.')
    } finally {
      setBusy(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const kopecks = parseAmountToKopecks(amount)
    if (kopecks === null) {
      setError('Введите сумму больше нуля, например 30 000.')
      return
    }
    void save(kopecks)
  }

  return (
    <Modal title="Лимит расходов на месяц" onClose={onClose}>
      <form className="form-grid" onSubmit={handleSubmit}>
        <p className="hint hint-left">
          Лимит действует только на выбранный месяц: {formatMonth(month).toLowerCase()}.
        </p>

        <label className="field">
          <span>Лимит, ₽</span>
          <input
            autoFocus
            className="input"
            type="text"
            inputMode="decimal"
            placeholder="30 000"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions spread">
          {limit ? (
            <button
              type="button"
              className="text-button-inline danger-text"
              onClick={() => void save(null)}
              disabled={busy}
            >
              Убрать лимит
            </button>
          ) : (
            <span />
          )}
          <div className="form-actions">
            <button type="button" className="ghost-button" onClick={onClose} disabled={busy}>
              Отмена
            </button>
            <button type="submit" className="primary-button" disabled={busy}>
              {busy ? 'Сохраняем…' : 'Сохранить'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
