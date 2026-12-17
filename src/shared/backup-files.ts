const FILE_PATTERN =
  /^data-(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})(\d{2})-(\d{3})\.json$/

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function isBackupFileName(fileName: string): boolean {
  return FILE_PATTERN.test(fileName)
}

export function localDateStamp(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function backupFileName(date = new Date()): string {
  const time = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  const ms = String(date.getMilliseconds()).padStart(3, '0')
  return `data-${localDateStamp(date)}-${time}-${ms}.json`
}

export function parseBackupTime(fileName: string): string | null {
  const match = FILE_PATTERN.exec(fileName)
  if (!match) {
    return null
  }

  const [, year, month, day, hours, minutes, seconds, ms] = match
  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hours),
    Number(minutes),
    Number(seconds),
    Number(ms)
  )

  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

/** Возвращает имена копий, которые нужно удалить: всё, что старше последних keep. */
export function selectBackupsToDelete(fileNames: string[], keep = 10): string[] {
  const sorted = [...fileNames].sort((a, b) => b.localeCompare(a))
  return sorted.slice(keep)
}
