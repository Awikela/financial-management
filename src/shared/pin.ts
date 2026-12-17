/** PIN — 4–6 цифр, как в SPEC. */
export function isValidPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin)
}

/** Оставляет только цифры и ограничивает длину PIN. */
export function normalizePinInput(value: string): string {
  return value.replace(/\D/g, '').slice(0, 6)
}
