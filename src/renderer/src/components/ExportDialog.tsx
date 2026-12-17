import { useState } from 'react'
import type { ReactNode } from 'react'
import { formatMonth } from '../lib/month'
import { Modal } from './Modal'

type Scope = 'all' | 'month'

export function ExportDialog({
  month,
  totalCount,
  monthCount,
  onClose
}: {
  month: string
  totalCount: number
  monthCount: number
  onClose: () => void
}): ReactNode {
  const [busy, setBusy] = useState<Scope | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function run(scope: Scope): Promise<void> {
    setBusy(scope)
    setError('')
    setMessage('')

    try {
      const result = await window.api.files.exportCsv(scope === 'all' ? null : month)
      if (!result.ok) {
        setError(result.error)
        return
      }
      if (result.canceled) {
        return
      }
      setMessage(`Файл сохранён: ${result.path}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить файл.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal title="Экспорт в CSV" onClose={onClose}>
      <p className="hint hint-left">
        Файл откроется в Excel. Выберите, что выгрузить: все записи или только текущий месяц.
      </p>

      <div className="export-actions">
        <button
          type="button"
          className="primary-button"
          onClick={() => void run('all')}
          disabled={busy !== null || totalCount === 0}
        >
          {busy === 'all' ? 'Сохраняем…' : `Все записи · ${totalCount}`}
        </button>
        <button
          type="button"
          className="ghost-button"
          onClick={() => void run('month')}
          disabled={busy !== null || monthCount === 0}
        >
          {busy === 'month'
            ? 'Сохраняем…'
            : `${formatMonth(month)} · ${monthCount}`}
        </button>
      </div>

      {totalCount === 0 ? (
        <p className="hint hint-left">Пока нет записей — экспортировать нечего.</p>
      ) : null}

      {message && (
        <p className="export-success" role="status">
          {message}
        </p>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  )
}
