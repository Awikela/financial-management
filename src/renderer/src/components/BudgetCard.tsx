import type { ReactNode } from 'react'
import type { BudgetInfo } from '../../../shared/budget'
import { formatKopecks } from '../lib/money'

export function BudgetCard({
  budget,
  onEdit
}: {
  budget: BudgetInfo | null
  onEdit: () => void
}): ReactNode {
  return (
    <section className={`panel budget-card ${budget && budget.over > 0 ? 'over' : ''}`}>
      <div className="panel-header">
        <h3>Лимит бюджета</h3>
        {budget ? (
          <button type="button" className="text-button-inline" onClick={onEdit}>
            Изменить
          </button>
        ) : null}
      </div>

      {budget ? (
        <div className="budget-body">
          <div className="budget-line">
            <strong>{formatKopecks(budget.spent)}</strong>
            <span>из {formatKopecks(budget.limit)}</span>
          </div>

          <div
            className="budget-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(budget.percent)}
            aria-label="Использование лимита"
          >
            <div
              className={`budget-fill ${budget.over > 0 ? 'over' : ''}`}
              style={{ width: `${budget.percent}%` }}
            />
          </div>

          {budget.over > 0 ? (
            <p className="budget-over">
              Лимит превышен на {formatKopecks(budget.over)}
            </p>
          ) : (
            <p className="budget-left">
              Осталось {formatKopecks(budget.remaining)} · потрачено{' '}
              {Math.round(budget.percent)}%
            </p>
          )}

          {budget.over > 0 ? (
            <p className="budget-note">Новые расходы в этом месяце выходят за лимит.</p>
          ) : null}
        </div>
      ) : (
        <div className="budget-empty">
          <p>Лимит не задан. Задайте сумму, чтобы видеть, сколько осталось до конца месяца.</p>
          <button type="button" className="primary-button small" onClick={onEdit}>
            Задать лимит
          </button>
        </div>
      )}
    </section>
  )
}
