import { useEffect, useRef } from 'react'
import { ArcElement, Chart, DoughnutController, Tooltip } from 'chart.js'
import type { ReactNode } from 'react'
import { formatKopecks } from '../lib/money'

Chart.register(ArcElement, DoughnutController, Tooltip)

const PALETTE = [
  '#2f6fed',
  '#1f9d63',
  '#d64545',
  '#e8a33d',
  '#8b5cf6',
  '#0ea5b7',
  '#ec4899',
  '#64748b',
  '#84cc16',
  '#f97316'
]

export interface ChartSlice {
  label: string
  /** Сумма в копейках. */
  value: number
}

export function ExpenseChart({ slices }: { slices: ChartSlice[] }): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || slices.length === 0) {
      return
    }

    const chart = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: slices.map((slice) => slice.label),
        datasets: [
          {
            data: slices.map((slice) => slice.value / 100),
            backgroundColor: slices.map((_, index) => PALETTE[index % PALETTE.length]),
            borderWidth: 0,
            hoverOffset: 8
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => {
                const value = Math.round((context.parsed as number) * 100)
                return `${context.label}: ${formatKopecks(value)}`
              }
            }
          }
        }
      }
    })

    return () => {
      chart.destroy()
    }
  }, [slices])

  return (
    <div className="chart-wrap">
      <div className="chart-canvas">
        <canvas ref={canvasRef} aria-label="Расходы по категориям" role="img" />
      </div>
      <ul className="chart-legend">
        {slices.map((slice, index) => (
          <li key={slice.label}>
            <span
              className="legend-dot"
              style={{ background: PALETTE[index % PALETTE.length] }}
            />
            <span className="legend-label">{slice.label}</span>
            <span className="legend-value">{formatKopecks(slice.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
