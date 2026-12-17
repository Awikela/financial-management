import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { BackupInfo, BackupSummary, DataFile } from '../../../shared/types'
import { formatKopecks } from '../lib/money'
import { Modal } from './Modal'

type Preview =
  | { kind: 'restore'; fileName: string; summary: BackupSummary }
  | { kind: 'import'; path: string; summary: BackupSummary }

function formatStamp(iso: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    dateStyle: 'short',
    timeStyle: 'medium'
  }).format(new Date(iso))
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`
  }
  return `${Math.max(1, Math.round(bytes / 1024))} КБ`
}

function formatPeriod(from: string | null, to: string | null): string {
  if (!from || !to) {
    return 'нет записей'
  }

  const format = (isoDate: string) =>
    new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(new Date(`${isoDate}T00:00:00`))

  return from === to ? format(from) : `${format(from)} — ${format(to)}`
}

export function BackupsDialog({
  onClose,
  onRestored
}: {
  onClose: () => void
  onRestored: (data: DataFile) => void
}): ReactNode {
  const [dir, setDir] = useState('')
  const [items, setItems] = useState<BackupInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [preview, setPreview] = useState<Preview | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const result = await window.api.backups.list()
      if (!result.ok) {
        setError(result.error)
        return
      }
      setDir(result.dir)
      setItems(result.items)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось прочитать список копий.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function createNow(): Promise<void> {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await window.api.backups.create()
      if (!result.ok) {
        setError(result.error)
        return
      }
      setDir(result.dir)
      setNotice('Копия создана.')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать копию.')
    } finally {
      setBusy(false)
    }
  }

  async function openRestore(item: BackupInfo): Promise<void> {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await window.api.backups.preview(item.fileName)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setPreview({ kind: 'restore', fileName: item.fileName, summary: result.summary })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось прочитать копию.')
    } finally {
      setBusy(false)
    }
  }

  async function pickImport(): Promise<void> {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await window.api.backups.pickImport()
      if (!result.ok) {
        setError(result.error)
        return
      }
      if (result.canceled || !result.path || !result.summary) {
        return
      }
      setPreview({ kind: 'import', path: result.path, summary: result.summary })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось открыть файл.')
    } finally {
      setBusy(false)
    }
  }

  async function confirm(): Promise<void> {
    if (!preview) {
      return
    }

    setBusy(true)
    setError('')
    try {
      const result =
        preview.kind === 'restore'
          ? await window.api.backups.restore(preview.fileName)
          : await window.api.backups.applyImport(preview.path)

      if (!result.ok) {
        setError(result.error)
        return
      }

      onRestored(result.data)
      setPreview(null)
      setNotice('Данные восстановлены из копии.')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось восстановить данные.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Резервные копии" onClose={onClose} wide>
      {preview ? (
        <div className="backup-preview">
          <h3>
            {preview.kind === 'restore'
              ? 'Восстановить эту копию?'
              : 'Импортировать данные из файла?'}
          </h3>
          <p className="backup-file">{preview.summary.fileName}</p>

          <div className="preview-grid">
            <div>
              <span>Записей</span>
              <strong>{preview.summary.entries}</strong>
            </div>
            <div>
              <span>Категорий</span>
              <strong>{preview.summary.categories}</strong>
            </div>
            <div>
              <span>Доходы</span>
              <strong className="income">{formatKopecks(preview.summary.income)}</strong>
            </div>
            <div>
              <span>Расходы</span>
              <strong className="expense">{formatKopecks(preview.summary.expense)}</strong>
            </div>
            <div className="preview-wide">
              <span>Период записей</span>
              <strong>
                {formatPeriod(preview.summary.periodFrom, preview.summary.periodTo)}
              </strong>
            </div>
          </div>

          <p className="warning-box">
            Текущие записи, категории и лимиты будут заменены данными из копии. Перед заменой
            приложение автоматически создаст страховочную копию.
          </p>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="ghost-button"
              onClick={() => {
                setPreview(null)
                setError('')
              }}
              disabled={busy}
            >
              Отмена
            </button>
            <button
              type="button"
              className="danger-button"
              onClick={() => void confirm()}
              disabled={busy}
            >
              {busy ? 'Восстанавливаем…' : 'Восстановить'}
            </button>
          </div>
        </div>
      ) : (
        <div className="backups-body">
          <p className="backup-dir">
            Копии хранятся в <span>{dir || 'Документы\\Expense Tracker\\Backups'}</span>.
            Хранятся последние 10 копий, автокопия создаётся раз в день при входе.
          </p>

          <div className="backup-actions">
            <button
              type="button"
              className="primary-button small"
              onClick={() => void createNow()}
              disabled={busy}
            >
              {busy ? 'Создаём…' : 'Создать копию сейчас'}
            </button>
            <button
              type="button"
              className="ghost-button"
              onClick={() => void pickImport()}
              disabled={busy}
            >
              Импорт JSON…
            </button>
          </div>

          {notice && (
            <p className="export-success" role="status">
              {notice}
            </p>
          )}

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          {loading ? (
            <p className="hint">Загружаем список копий…</p>
          ) : items.length === 0 ? (
            <p className="hint hint-left">
              Копий пока нет. Нажмите «Создать копию сейчас» или дождитесь автокопии при
              следующем входе.
            </p>
          ) : (
            <ul className="backup-list">
              {items.map((item) => (
                <li key={item.fileName}>
                  <div className="backup-info">
                    <strong>{formatStamp(item.createdAt)}</strong>
                    <span>{formatSize(item.size)}</span>
                  </div>
                  <button
                    type="button"
                    className="ghost-button small"
                    onClick={() => void openRestore(item)}
                    disabled={busy}
                  >
                    Восстановить
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  )
}
