import { useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { DataFile, EntryType } from '../../../shared/types'
import { Modal } from './Modal'

export function CategoryManager({
  data,
  onClose,
  onSaved
}: {
  data: DataFile
  onClose: () => void
  onSaved: (data: DataFile) => void
}): ReactNode {
  const [name, setName] = useState('')
  const [type, setType] = useState<EntryType>('expense')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const usage = useMemo(() => {
    const counts = new Map<string, number>()
    for (const entry of data.entries) {
      counts.set(entry.categoryId, (counts.get(entry.categoryId) ?? 0) + 1)
    }
    return counts
  }, [data.entries])

  async function handleAdd(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await window.api.categories.add({ name, type })
      if (!result.ok) {
        setError(result.error)
        return
      }
      setName('')
      onSaved(result.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось добавить категорию.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(id: string): Promise<void> {
    setError('')
    setBusy(true)
    try {
      const result = await window.api.categories.delete(id)
      if (!result.ok) {
        setError(result.error)
        return
      }
      onSaved(result.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось удалить категорию.')
    } finally {
      setBusy(false)
    }
  }

  const groups: Array<{ type: EntryType; title: string }> = [
    { type: 'expense', title: 'Расходы' },
    { type: 'income', title: 'Доходы' }
  ]

  return (
    <Modal title="Категории" onClose={onClose}>
      <form className="category-add" onSubmit={handleAdd}>
        <div className="segmented" role="group" aria-label="Тип категории">
          <button
            type="button"
            className={`expense ${type === 'expense' ? 'active' : ''}`}
            onClick={() => setType('expense')}
          >
            Расход
          </button>
          <button
            type="button"
            className={`income ${type === 'income' ? 'active' : ''}`}
            onClick={() => setType('income')}
          >
            Доход
          </button>
        </div>

        <div className="inline-form">
          <input
            className="input"
            type="text"
            maxLength={40}
            placeholder="Название новой категории"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <button type="submit" className="primary-button small" disabled={busy}>
            Добавить
          </button>
        </div>
      </form>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {groups.map((group) => (
        <section key={group.type} className="category-group">
          <h3>{group.title}</h3>
          <ul>
            {data.categories
              .filter((category) => category.type === group.type)
              .map((category) => {
                const count = usage.get(category.id) ?? 0
                return (
                  <li key={category.id} className="category-row">
                    <span className="category-name">{category.name}</span>
                    <span className="category-usage">
                      {count > 0 ? `${count} зап.` : 'не используется'}
                    </span>
                    <button
                      type="button"
                      className="row-delete"
                      onClick={() => void handleDelete(category.id)}
                      disabled={busy || count > 0}
                      title={
                        count > 0
                          ? 'Сначала удалите или перенесите записи этой категории'
                          : 'Удалить категорию'
                      }
                      aria-label={`Удалить категорию ${category.name}`}
                    >
                      ×
                    </button>
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
    </Modal>
  )
}
