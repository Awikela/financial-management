import type { ReactNode } from 'react'
import { Modal } from './Modal'

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  busy,
  error,
  onCancel,
  onConfirm
}: {
  title: string
  message: string
  confirmLabel: string
  busy: boolean
  error: string
  onCancel: () => void
  onConfirm: () => void
}): ReactNode {
  return (
    <Modal
      title={title}
      onClose={() => {
        if (!busy) {
          onCancel()
        }
      }}
      footer={
        <>
          <button type="button" className="ghost-button" onClick={onCancel} disabled={busy}>
            Отмена
          </button>
          <button type="button" className="danger-button" onClick={onConfirm} disabled={busy}>
            {busy ? 'Удаляем…' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="confirm-message">{message}</p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  )
}
