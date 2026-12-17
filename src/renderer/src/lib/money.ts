export function formatKopecks(kopecks: number): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: 2
  }).format(kopecks / 100)
}

export function parseAmountToKopecks(raw: string): number | null {
  const cleaned = raw.replace(/\s+/g, '').replace(',', '.')

  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) {
    return null
  }

  const [rubles, fraction = ''] = cleaned.split('.')
  const kopecks = Number(rubles) * 100 + Number(fraction.padEnd(2, '0'))

  if (!Number.isSafeInteger(kopecks) || kopecks <= 0) {
    return null
  }

  return kopecks
}

export function kopecksToInput(kopecks: number): string {
  return (kopecks / 100).toFixed(2).replace('.', ',')
}
