export function todayIso(): string {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60_000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

export function formatEntryDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  const currentYear = new Date().getFullYear()
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    ...(year === currentYear ? {} : { year: 'numeric' })
  }).format(new Date(year, month - 1, day))
}
