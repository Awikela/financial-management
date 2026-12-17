import { useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { DataFile, Entry, EntryInput, EntryType } from '../../../shared/types'
import { kopecksToInput, parseAmountToKopecks } from '../lib/money'
import { Modal } from './Modal'

export function EntryForm({
  data,
  entry,
  defaultDate,
  onClose,
  onSaved
}: {
  data: DataFile
  entry: Entry | null
  defaultDate: string
  onClose: () => void
  onSaved: (data: DataFile, month: string) => void
}): ReactNode {
  const [type, setType] = useState<EntryType>(entry?.type ?? 'expense')
  const [amount, setAmount] = useState(entry ? kopecksToInput(entry.amount) : '')
  const [date, setDate] = useState(entry?.date ?? defaultDate)
  const [categoryId, setCategoryId] = useState(entry?.categoryId ?? '')
  const [comment, setComment] = useState(entry?.comment ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const categories = useMemo(
    () => data.categories.filter((category) => category.type === type),
    [data.categories, type]
  )

  const selectedCategoryId =
    categoryId && categories.some((category) => category.id === categoryId)
      ? categoryId
      : (categories[0]?.id ?? '')

  function handleTypeChange(nextType: EntryType): void {
    setType(nextType)
    setCategoryId('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')

    const kopecks = parseAmountToKopecks(amount)
    if (kopecks === null) {
      setError('Введите сумму больше нуля, например 250,50.')
      return
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Укажите дату.')
      return
    }

    if (!selectedCategoryId) {
      setError('Сначала добавьте категорию для этого типа записи.')
      return
    }

    const input: EntryInput = {
      type,
      amount: kopecks,
      date,
      categoryId: selectedCategoryId,
      comment
    }

    setBusy(true)
    try {
      const result = entry
        ? await window.api.entries.update(entry.id, input)
        : await window.api.entries.add(input)

      if (!result.ok) {
        setError(result.error)
        return
      }

      onSaved(result.data, input.date.slice(0, 7))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить запись.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={entry ? 'Редактировать запись' : 'Новая запись'} onClose={onClose}>
      <form className="form-grid" onSubmit={handleSubmit}>
        <div className="segmented" role="group" aria-label="Тип записи">
          <button
            type="button"
            className={`expense ${type === 'expense' ? 'active' : ''}`}
            onClick={() => handleTypeChange('expense')}
          >
            Расход
          </button>
          <button
            type="button"
            className={`income ${type === 'income' ? 'active' : ''}`}
            onClick={() => handleTypeChange('income')}
          >
            Доход
          </button>
        </div>

        <div className="form-row">
          <label className="field">
            <span>Сумма, ₽</span>
            <input
              autoFocus
              className="input"
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>

          <label className="field">
            <span>Дата</span>
            <input
              className="input"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
        </div>

        <label className="field">
          <span>Категория</span>
          <select
            className="input"
            value={selectedCategoryId}
            onChange={(event) => setCategoryId(event.target.value)}
          >
            {categories.length === 0 ? (
              <option value="">Нет категорий для этого типа</option>
            ) : (
              categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))
            )}
          </select>
        </label>

        <label className="field">
          <span>Комментарий</span>
          <input
            className="input"
            type="text"
            maxLength={200}
            placeholder="Необязательно"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
          />
        </label>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button type="button" className="ghost-button" onClick={onClose} disabled={busy}>
            Отмена
          </button>
          <button type="submit" className="primary-button" disabled={busy}>
            {busy ? 'Сохраняем…' : entry ? 'Сохранить' : 'Добавить'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
